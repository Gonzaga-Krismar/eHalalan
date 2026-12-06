<?php

namespace App\Http\Controllers\Staff;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class AccountController extends Controller
{
    public function show()
    {
        return Inertia::render('admin/Account');
    }

    public function password(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password:web'],
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()],
        ]);
        $request->user()->update(['password' => $data['password']]);
        Audit::log('Changed own password', 'auth', $request->user());

        return back()->with('success', 'Password updated.');
    }
}
