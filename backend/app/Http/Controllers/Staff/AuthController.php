<?php

namespace App\Http\Controllers\Staff;

use App\Domain\Registry\Services\ActivationService;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Shared\Services\CodeService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

/** Staff sign-in: email + password, then an emailed 6-digit code (second factor). */
class AuthController extends Controller
{
    public function __construct(private CodeService $codes, private ActivationService $mailer) {}

    public function show()
    {
        if (Auth::guard('web')->check() && session('staff_2fa_passed')) {
            return redirect('/admin');
        }

        return Inertia::render('admin/auth/Login');
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $user = User::query()->where('email', strtolower($data['email']))->first();

        if (! $user || ! $user->is_active || ! Hash::check($data['password'], $user->password)) {
            Audit::log('Staff sign-in failed', 'auth', null, 'rejected', ['email' => strtolower($data['email'])]);
            throw new DomainError('invalid_credentials', 'Email or password is not right.', 401);
        }

        [, $code] = $this->codes->issue('staff', $user->id, 'staff_2fa');
        $this->mailer->send($user, $code, 'staff_2fa');

        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $request->session()->put('staff_2fa_passed', false);
        $request->session()->forget(['polling_pin_unlocked', 'polling_pin_attempts']);

        return redirect('/admin/login/code')->with('dev_code', $code);
    }

    public function codeForm()
    {
        $user = Auth::guard('web')->user();
        if (! $user) {
            return redirect('/admin/login');
        }
        if (session('staff_2fa_passed')) {
            return redirect('/admin');
        }
        [$name, $domain] = explode('@', $user->email) + [1 => ''];

        return Inertia::render('admin/auth/Code', ['email' => mb_substr($name, 0, 1).'•••••@'.$domain]);
    }

    public function verify(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12']]);
        $user = Auth::guard('web')->user() ?? throw new DomainError('unauthenticated', 'Please sign in again.', 401);
        $result = $this->codes->verify('staff', $user->id, 'staff_2fa', $data['code']);
        if ($result !== 'ok') {
            Audit::log('Staff second factor rejected', 'auth', $user, 'rejected', ['reason' => $result], $user);
            throw new DomainError('invalid_code', $result === 'invalid' ? 'That code is not right.' : 'That code has expired. Sign in again.', 401);
        }
        $request->session()->regenerate();
        $request->session()->put(['staff_2fa_passed' => true, 'staff_last_seen' => time()]);
        $request->session()->forget(['polling_pin_unlocked', 'polling_pin_attempts']);
        $user->forceFill(['last_login_at' => now()])->save();
        Audit::log('Staff signed in', 'auth', $user, 'success', [], $user);

        return redirect()->intended('/admin');
    }

    public function logout(Request $request)
    {
        if ($user = Auth::guard('web')->user()) {
            Audit::log('Staff signed out', 'auth', $user, 'success', [], $user);
        }
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/admin/login');
    }
}
