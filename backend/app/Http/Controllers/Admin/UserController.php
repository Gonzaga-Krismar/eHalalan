<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Enums\StaffRole;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\Party;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

/** Staff accounts and roles (system administrator). */
class UserController extends Controller
{
    public function index()
    {
        return Inertia::render('admin/system/Users', [
            'users' => User::query()->with('roles:id,name')->orderBy('full_name')->get()
                ->map(fn ($u) => $u->only(['id', 'full_name', 'email', 'title', 'college', 'polling_place', 'party_id', 'is_active']) + ['role' => $u->roles->first()?->name, 'last_login_at' => $u->last_login_at?->toIso8601String()]),
            'roles' => collect(StaffRole::cases())->map(fn ($r) => ['value' => $r->value, 'label' => $r->label(), 'scoped' => $r->isCollegeScoped()]),
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name']),
            'parties' => Party::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request, null);
        $user = User::query()->create(collect($data)->except('role')->all());
        $user->syncRoles([$data['role']]);
        Audit::log("Created staff account {$user->email} as ".StaffRole::from($data['role'])->label(), 'system', $user);

        return back()->with('success', 'Staff account created.');
    }

    public function update(Request $request, User $user)
    {
        $data = $this->validated($request, $user);
        if (empty($data['password'])) {
            unset($data['password']);
        }
        abort_if($user->is($request->user()) && ! $data['is_active'], 422, 'You cannot disable your own account.');
        $user->update(collect($data)->except('role')->all());
        $user->syncRoles([$data['role']]);
        Audit::log("Updated staff account {$user->email} (role ".StaffRole::from($data['role'])->label().', '.($user->is_active ? 'active' : 'disabled').')', 'system', $user);

        return back()->with('success', 'Staff account updated.');
    }

    private function validated(Request $request, ?User $user): array
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:190'],
            'email' => ['required', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user?->id)],
            'title' => ['nullable', 'string', 'max:120'],
            'role' => ['required', Rule::enum(StaffRole::class)],
            'college' => ['nullable', 'exists:colleges,code'],
            'polling_place' => ['nullable', 'string', 'max:190'],
            'party_id' => ['nullable', 'uuid', 'exists:parties,id'],
            'is_active' => ['boolean'],
            'password' => [$user ? 'nullable' : 'required', Password::min(12)->mixedCase()->numbers()],
        ]);
        if (StaffRole::from($data['role'])->isCollegeScoped() && empty($data['college'])) {
            abort(422, 'College representatives and polling officers need a college.');
        }
        $data['email'] = strtolower($data['email']);
        $data['is_active'] = $data['is_active'] ?? true;

        return $data;
    }
}
