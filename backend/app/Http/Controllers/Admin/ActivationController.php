<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Registry\Services\ActivationService;
use App\Http\Controllers\Controller;
use App\Models\Voter;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Activation approval queue for college representatives (FR-15). Table 2.6 #5: 403 wrong college · 404 · 409. */
class ActivationController extends Controller
{
    public function __construct(private ActivationService $service) {}

    public function index(Request $request)
    {
        $user = $request->user();
        $q = strtoupper(trim((string) $request->query('q')));
        $college = $user->hasRole('college_rep') ? $user->college : $request->query('college');

        $base = Voter::query()->whereNull('removed_at')->when($college, fn ($x) => $x->where('college', $college));
        $items = (clone $base)
            ->when($q, fn ($x) => $x->where(fn ($x) => $x->where('student_id', 'like', "$q%")->orWhere('full_name', 'like', "%$q%")))
            ->when(! $q, fn ($x) => $x->whereNotNull('email_verified_at')->whereNull('activated_at'))
            ->orderBy('email_verified_at')->limit(50)
            ->get(['student_id', 'full_name', 'college', 'program', 'year_level', 'enrollment_status', 'email', 'email_verified_at', 'activated_at', 'activation_rejected_at'])
            ->map(fn (Voter $v) => $v->only(['student_id', 'full_name', 'college', 'program', 'year_level', 'enrollment_status']) + [
                'email' => $v->maskedEmail(),
                'status' => $v->activationStatus(),
                'eligible' => $v->isEligible(),
                'verified_at' => $v->email_verified_at?->toIso8601String(),
            ]);

        return Inertia::render('admin/registry/Activations', [
            'items' => $items,
            'q' => $q,
            'college' => $college,
            'waiting' => (clone $base)->whereNotNull('email_verified_at')->whereNull('activated_at')->count(),
            'activated' => (clone $base)->whereNotNull('activated_at')->count(),
        ]);
    }

    public function approve(Request $request, Voter $voter)
    {
        $request->validate(['id_checked' => ['accepted']], ['id_checked.accepted' => 'Tick "CMU ID checked in person" first.']);
        $this->service->approve($voter, $request->user());

        return $request->expectsJson() && ! $request->header('X-Inertia')
            ? response()->json(['status' => 'approved', 'student_id' => $voter->student_id])
            : back()->with('success', "{$voter->full_name} can now vote online.");
    }

    public function reject(Request $request, Voter $voter)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $this->service->reject($voter, $request->user(), $data['reason']);

        return back()->with('success', 'Activation rejected. The student can try again.');
    }
}
