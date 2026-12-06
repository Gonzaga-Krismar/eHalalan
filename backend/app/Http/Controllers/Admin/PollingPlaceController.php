<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Enums\StaffRole;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\KioskDevice;
use App\Models\User;
use App\Models\Voter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class PollingPlaceController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $colleges = College::query()->when(
            $user->hasRole(StaffRole::CollegeRep->value),
            fn ($query) => $query->where('code', $user->college),
        )->orderBy('sort_order')->get();

        $officers = User::query()
            ->role(StaffRole::PollingOfficer->value)
            ->where('is_active', true)
            ->orderBy('full_name')
            ->get(['id', 'full_name', 'title', 'college']);
        $kiosks = KioskDevice::query()->whereNull('revoked_at')->get(['name', 'college'])->groupBy('college');

        $places = $colleges->map(function (College $college) use ($officers, $kiosks) {
            $assigned = $officers->where('college', $college->code)->map(fn (User $officer) => [
                'id' => $officer->id,
                'name' => $officer->full_name,
                'title' => $officer->title ?: StaffRole::PollingOfficer->label(),
            ])->values();
            $eligibleStatuses = array_map('strtolower', config('ehalalan.eligible_statuses'));

            return [
                'code' => $college->code,
                'college_name' => $college->name,
                'place' => $college->polling_place ?: $college->name,
                'officers' => $assigned,
                'kiosks' => collect($kiosks->get($college->code, []))->pluck('name')->values(),
                'voters' => Voter::query()
                    ->where('college', $college->code)
                    ->whereNull('removed_at')
                    ->whereIn(DB::raw('LOWER(enrollment_status)'), $eligibleStatuses)
                    ->count(),
            ];
        });

        return Inertia::render('admin/voting/PollingPlaces', [
            'places' => $places,
            'assigned' => $places->filter(fn ($place) => count($place['officers']) > 0)->count(),
            'candidates' => $officers->map(fn (User $officer) => [
                'id' => $officer->id,
                'name' => $officer->full_name,
                'title' => $officer->title ?: StaffRole::PollingOfficer->label(),
                'college' => $officer->college,
            ])->values(),
        ]);
    }

    public function assign(Request $request, College $college)
    {
        $this->authorizeCollege($request->user(), $college);
        $data = $request->validate(['user_id' => ['required', 'uuid', 'exists:users,id']]);
        $officer = User::query()->findOrFail($data['user_id']);

        abort_unless($officer->is_active && $officer->hasRole(StaffRole::PollingOfficer->value), 422, 'Choose an active polling officer.');
        abort_if($officer->college && $officer->college !== $college->code, 422, 'Remove the officer from their current college before assigning another polling place.');
        abort_if($officer->college === $college->code, 409, 'This officer is already assigned to this polling place.');

        $officer->update(['college' => $college->code, 'polling_place' => $college->polling_place]);
        Audit::log("Assigned polling officer {$officer->full_name} to {$college->code}", 'voting', $officer);

        return back()->with('success', 'Polling officer assigned.');
    }

    public function remove(Request $request, College $college, User $officer)
    {
        $this->authorizeCollege($request->user(), $college);
        abort_unless(
            $officer->hasRole(StaffRole::PollingOfficer->value) && $officer->college === $college->code,
            404,
        );

        $officer->update(['college' => null, 'polling_place' => null]);
        Audit::log("Removed polling officer {$officer->full_name} from {$college->code}", 'voting', $officer);

        return back()->with('success', 'Polling officer removed.');
    }

    private function authorizeCollege(User $user, College $college): void
    {
        abort_unless($user->can('polling.manage'), 403);
        if ($user->hasRole(StaffRole::CollegeRep->value)) {
            abort_unless($user->college === $college->code, 403);
        }
    }
}
