<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Enums\StaffRole;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class PollingPinController extends Controller
{
    public function show(Request $request)
    {
        $user = $this->officer($request);

        if ($user->polling_pin_hash && (bool) $request->session()->get('polling_pin_unlocked', false)) {
            return redirect('/admin/polling');
        }

        return Inertia::render('admin/voting/PollingPin', [
            'officer' => [
                'name' => $user->full_name,
                'place' => $user->collegeRecord?->polling_place ?: ($user->college ?? 'Polling place'),
            ],
            'hasPin' => (bool) $user->polling_pin_hash,
            'triesLeft' => max(0, 5 - (int) $request->session()->get('polling_pin_attempts', 0)),
        ]);
    }

    public function set(Request $request)
    {
        $user = $this->officer($request);
        abort_if($user->polling_pin_hash, 409, 'A polling PIN has already been set.');

        $data = $request->validate([
            'pin' => ['required', 'regex:/^\d{6}$/'],
            'pin_confirmation' => ['required', 'same:pin'],
        ]);
        if ($this->isWeak($data['pin'])) {
            return back()->withErrors(['pin' => 'Choose a less predictable six-digit PIN.']);
        }

        $user->update(['polling_pin_hash' => Hash::make($data['pin'])]);
        $request->session()->put(['polling_pin_unlocked' => true, 'polling_pin_attempts' => 0]);
        Audit::log('Set polling screen PIN', 'voting', $user);

        return redirect('/admin/polling')->with('success', 'PIN saved. The check-in screen is unlocked.');
    }

    public function verify(Request $request)
    {
        $user = $this->officer($request);
        abort_unless($user->polling_pin_hash, 409, 'Set a polling PIN before continuing.');
        $data = $request->validate(['pin' => ['required', 'regex:/^\d{6}$/']]);

        if (! Hash::check($data['pin'], $user->polling_pin_hash)) {
            $attempts = (int) $request->session()->get('polling_pin_attempts', 0) + 1;
            Audit::log('Polling screen PIN rejected', 'auth', $user, 'rejected', ['attempt' => $attempts]);

            if ($attempts >= 5) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return redirect('/admin/login')->with('error', 'Too many incorrect PIN attempts. Sign in again with your staff account.');
            }

            $request->session()->put('polling_pin_attempts', $attempts);

            return back()->withErrors(['pin' => 'That PIN is not right.']);
        }

        $request->session()->put(['polling_pin_unlocked' => true, 'polling_pin_attempts' => 0]);
        Audit::log('Unlocked polling screen', 'voting', $user);

        return redirect('/admin/polling');
    }

    public function lock(Request $request)
    {
        $user = $this->officer($request);
        $request->session()->put('polling_pin_unlocked', false);
        Audit::log('Locked polling screen', 'voting', $user);

        return redirect('/admin/polling/pin');
    }

    private function officer(Request $request): User
    {
        $user = $request->user();
        abort_unless(
            $user instanceof User
                && $user->is_active
                && $user->hasRole(StaffRole::PollingOfficer->value)
                && $user->college,
            403,
        );

        return $user;
    }

    private function isWeak(string $pin): bool
    {
        return preg_match('/^(\d)\1{5}$/', $pin) === 1
            || in_array($pin, ['123456', '654321'], true);
    }
}
