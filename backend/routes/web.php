<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\Public;
use App\Http\Controllers\Staff;
use App\Http\Controllers\Voter;
use Illuminate\Support\Facades\Route;

/*
| Public (guest) — FR-03, FR-04, NFR-25
*/
Route::middleware('throttle:public')->group(function () {
    Route::get('/', [Public\HomeController::class, 'index'])->name('home');
    Route::get('/announcements', [Public\InfoController::class, 'announcements']);
    Route::get('/announcements/{slug}', [Public\InfoController::class, 'announcement']);
    Route::get('/announcements/{slug}/attachment', [Public\InfoController::class, 'attachment']);
    Route::get('/documents', [Public\InfoController::class, 'documents']);
    Route::get('/calendar', [Public\InfoController::class, 'calendar']);
    Route::get('/election-code', [Public\InfoController::class, 'electionCode']);
    Route::get('/privacy', [Public\InfoController::class, 'privacy']);
    Route::get('/candidates', [Public\CandidateController::class, 'index']);
    Route::get('/candidates/{candidate}', [Public\CandidateController::class, 'show']);
    Route::get('/parties', [Public\CandidateController::class, 'parties']);
    Route::get('/parties/{party}', [Public\CandidateController::class, 'party']);
    Route::get('/results', [Public\ResultsController::class, 'index']);
    Route::get('/live-tally', Public\LiveTallyController::class);
    Route::get('/receipt', [Public\ResultsController::class, 'receiptForm']);
    Route::post('/receipt', [Public\ResultsController::class, 'receiptCheck'])->middleware('throttle:codes');
});
Route::get('/health', Public\HealthController::class);

// The service worker lives in /build but must control the whole site, so it is served from the root.
Route::get('/sw.js', function () {
    $path = public_path('build/sw.js');
    abort_unless(is_file($path), 404);

    return response()->file($path, ['Content-Type' => 'application/javascript', 'Service-Worker-Allowed' => '/', 'Cache-Control' => 'no-cache']);
});

/*
| Voter activation (FR-15) and sign-in (FR-20) — Table 2.6 #1–#3
*/
Route::get('/activate', [Voter\ActivationController::class, 'show']);
Route::post('/voter/activate', [Voter\ActivationController::class, 'request'])->middleware('throttle:codes');
Route::post('/voter/activate/verify', [Voter\ActivationController::class, 'verify'])->middleware('throttle:verify');

Route::get('/vote', [Voter\LoginController::class, 'show'])->name('vote');
Route::post('/login/code', [Voter\LoginController::class, 'sendCode'])->middleware('throttle:codes');
Route::get('/vote/code', [Voter\LoginController::class, 'codeForm']);
Route::post('/login/verify', [Voter\LoginController::class, 'verify'])->middleware('throttle:verify');
Route::post('/vote/logout', [Voter\LoginController::class, 'logout']);
// Outside the voter middleware so a retry after a lost response can still fetch its receipt by idempotency key.
Route::post('/ballot/submit', [Voter\BallotController::class, 'submit'])->middleware('throttle:submit'); // #8
Route::get('/ballot/status', [Voter\BallotController::class, 'submissionStatus'])->middleware('throttle:submit');

Route::middleware('voter')->group(function () {
    Route::get('/me', [Voter\AccountController::class, 'show']);
    Route::post('/me/corrections', [Voter\AccountController::class, 'requestCorrection']);
    Route::post('/complaints', [Voter\AccountController::class, 'fileComplaint']);

    Route::get('/ballot', [Voter\BallotController::class, 'show']);                 // #7
    Route::post('/ballot/open', [Voter\BallotController::class, 'open']);

    Route::get('/candidacy', [Voter\CandidacyController::class, 'show']);
    Route::post('/candidacy', [Voter\CandidacyController::class, 'store']);         // #9
    Route::post('/candidacy/{candidate}/corrections', [Voter\CandidacyController::class, 'resubmit']);
    Route::post('/candidacy/{candidate}/photo', [Voter\CandidacyController::class, 'photo']);
    Route::post('/candidacy/{candidate}/materials', [Voter\CandidacyController::class, 'material']);
    Route::post('/candidacy/{candidate}/withdraw', [Voter\CandidacyController::class, 'withdraw']);
    Route::get('/candidacy/{candidate}/receipt', [Voter\CandidacyController::class, 'receipt']);
});

/*
| On-site kiosk (FR-22, A.14, A.15)
*/
Route::get('/onsite/pair/{token}', [Voter\KioskController::class, 'pair']);
Route::middleware('kiosk')->prefix('onsite')->group(function () {
    Route::get('/', [Voter\KioskController::class, 'start']);
    Route::post('/start', [Voter\KioskController::class, 'redeem'])->middleware('throttle:verify');
    Route::get('/ballot', [Voter\KioskController::class, 'ballot']);
    Route::post('/ballot/open', [Voter\KioskController::class, 'open']);
    Route::post('/ballot/submit', [Voter\KioskController::class, 'submit']);
    Route::post('/reset', [Voter\KioskController::class, 'reset']);
});

/*
| Staff sign-in: password + emailed 6-digit code
*/
Route::get('/admin/login', [Staff\AuthController::class, 'show'])->name('login');
Route::post('/admin/login', [Staff\AuthController::class, 'login'])->middleware('throttle:staff-login');
Route::get('/admin/login/code', [Staff\AuthController::class, 'codeForm']);
Route::post('/admin/login/code', [Staff\AuthController::class, 'verify'])->middleware('throttle:verify');
Route::post('/admin/logout', [Staff\AuthController::class, 'logout']);

/*
| Contract routes outside /admin (Table 2.6 #6)
*/
Route::post('/polling/codes', [Admin\PollingController::class, 'issue'])->middleware(['staff', 'permission:polling.checkin', 'polling.pin']);

/*
| Staff console
*/
Route::middleware('staff')->prefix('admin')->group(function () {
    Route::get('/', [Admin\DashboardController::class, 'index']);
    Route::post('/election/switch', [Admin\DashboardController::class, 'switchElection']);
    Route::get('/files/{kind}/{id}', [Admin\FileController::class, 'show'])->name('admin.file')->middleware('signed');
    Route::get('/account', [Staff\AccountController::class, 'show']);
    Route::put('/account/password', [Staff\AccountController::class, 'password']);

    // Info (FR-01..05)
    Route::middleware('permission:info.manage')->group(function () {
        Route::get('/announcements', [Admin\AnnouncementController::class, 'index']);
        Route::get('/announcements/create', [Admin\AnnouncementController::class, 'create']);
        Route::post('/announcements', [Admin\AnnouncementController::class, 'store']);
        Route::get('/announcements/{announcement}/edit', [Admin\AnnouncementController::class, 'edit']);
        Route::post('/announcements/{announcement}', [Admin\AnnouncementController::class, 'update']);
        Route::get('/calendar', [Admin\CalendarController::class, 'edit']);
        Route::put('/calendar', [Admin\CalendarController::class, 'update']);
    });

    Route::middleware('permission:elections.manage')->group(function () {
        Route::get('/elections', [Admin\ElectionController::class, 'index']);
        Route::post('/elections', [Admin\ElectionController::class, 'store']);
        Route::get('/elections/{election}', [Admin\ElectionController::class, 'edit']);
        Route::put('/elections/{election}', [Admin\ElectionController::class, 'update']);
        Route::post('/elections/{election}/positions', [Admin\ElectionController::class, 'storePosition']);
        Route::put('/positions/{position}', [Admin\ElectionController::class, 'updatePosition']);
        Route::delete('/positions/{position}', [Admin\ElectionController::class, 'destroyPosition']);
        Route::post('/colleges', [Admin\ElectionController::class, 'storeCollege']);
        Route::put('/colleges/{college}', [Admin\ElectionController::class, 'updateCollege']);
    });
    Route::get('/elections/{election}/preview', [Admin\ElectionController::class, 'preview'])->middleware('permission:voting.view');

    // Candidacy (FR-06..12)
    Route::middleware('permission:candidacy.screen')->group(function () {
        Route::get('/candidacy/screening', [Admin\ScreeningController::class, 'index']);
        Route::post('/candidacy/{candidate}/checks', [Admin\ScreeningController::class, 'check']);
        Route::post('/candidacy/{candidate}/qualify', [Admin\ScreeningController::class, 'qualify']);
        Route::post('/candidacy/{candidate}/deficiency', [Admin\ScreeningController::class, 'deficiency']);
        Route::post('/candidacy/{candidate}/deny', [Admin\ScreeningController::class, 'deny']);
        Route::patch('/candidacy/{candidate}/review', [Admin\ScreeningController::class, 'review']); // #10
    });
    Route::post('/candidacy/publish-list', [Admin\ScreeningController::class, 'publishList'])->middleware('permission:candidacy.publish');
    Route::middleware('permission:candidacy.materials')->group(function () {
        Route::get('/candidacy/materials', [Admin\MaterialController::class, 'index']);
        Route::post('/candidacy/materials/{material}', [Admin\MaterialController::class, 'review']);
        Route::post('/candidacy/{candidate}/photo', [Admin\MaterialController::class, 'reviewPhoto']);
        Route::get('/parties', [Admin\PartyController::class, 'index']);
        Route::post('/parties', [Admin\PartyController::class, 'store']);
        Route::post('/parties/{party}', [Admin\PartyController::class, 'update']);
    });
    Route::middleware('permission:party.manage')->group(function () {
        Route::get('/party', [Admin\PartyController::class, 'portal']);
        Route::post('/party', [Admin\PartyController::class, 'updateOwn']);
        Route::post('/party/materials', [Admin\PartyController::class, 'material']);
    });

    // Voter registry (FR-13..19)
    Route::middleware('permission:registry.import')->group(function () {
        Route::get('/registry/import', [Admin\ImportController::class, 'index']);
        Route::post('/voters/import', [Admin\ImportController::class, 'upload']); // #4
        Route::get('/registry/import/{import}', [Admin\ImportController::class, 'show']);
        Route::put('/registry/import/{import}/mapping', [Admin\ImportController::class, 'mapping']);
        Route::put('/registry/import/{import}/resolutions', [Admin\ImportController::class, 'resolve']);
        Route::post('/registry/import/{import}/start', [Admin\ImportController::class, 'start']);
        Route::get('/registry/import/{import}/progress', [Admin\ImportController::class, 'progress']);
        Route::get('/registry/import/{import}/errors', [Admin\ImportController::class, 'errors']);
    });
    Route::middleware('permission:registry.activate')->group(function () {
        Route::get('/registry/activations', [Admin\ActivationController::class, 'index']);
        Route::post('/voters/{voter}/approve', [Admin\ActivationController::class, 'approve']); // #5
        Route::post('/voters/{voter}/reject', [Admin\ActivationController::class, 'reject']);
    });
    Route::middleware('permission:registry.corrections')->group(function () {
        Route::get('/registry/corrections', [Admin\CorrectionController::class, 'index']);
        Route::post('/registry/corrections/{correction}/approve', [Admin\CorrectionController::class, 'approve']);
        Route::post('/registry/corrections/{correction}/reject', [Admin\CorrectionController::class, 'reject']);
    });
    Route::get('/registry/voters', [Admin\VoterController::class, 'index'])->middleware('permission:registry.view');

    // Voting (FR-20..30)
    Route::middleware('permission:polling.checkin')->group(function () {
        Route::get('/polling/pin', [Admin\PollingPinController::class, 'show']);
        Route::post('/polling/pin/set', [Admin\PollingPinController::class, 'set']);
        Route::post('/polling/pin/verify', [Admin\PollingPinController::class, 'verify'])->middleware('throttle:verify');
        Route::post('/polling/pin/lock', [Admin\PollingPinController::class, 'lock']);
        Route::middleware('polling.pin')->group(function () {
            Route::get('/polling', [Admin\PollingController::class, 'index']);
            Route::post('/polling/codes/{code}/cancel', [Admin\PollingController::class, 'cancel']);
            Route::post('/polling/mismatch', [Admin\PollingController::class, 'mismatch']);
        });
    });
    Route::middleware('permission:polling.manage')->group(function () {
        Route::get('/voting/polling-places', [Admin\PollingPlaceController::class, 'index']);
        Route::post('/voting/polling-places/{college:code}/officers', [Admin\PollingPlaceController::class, 'assign']);
        Route::delete('/voting/polling-places/{college:code}/officers/{officer}', [Admin\PollingPlaceController::class, 'remove']);
    });
    Route::get('/voting/control', [Admin\VotingControlController::class, 'index'])->middleware('permission:voting.view');
    Route::post('/voting/control', [Admin\VotingControlController::class, 'act'])->middleware('permission:voting.control');
    Route::post('/voting/control/place', [Admin\VotingControlController::class, 'actForPlace'])->middleware('permission:polling.manage');
    Route::post('/voting/control/recovery', [Admin\VotingControlController::class, 'startRecovery'])->middleware('permission:voting.control.critical');
    Route::middleware(['permission:voting.approve', 'permission:voting.control'])->group(function () {
        Route::post('/voting/control/reopen', [Admin\VotingControlController::class, 'requestReopen']);
        Route::post('/voting/control/reopen/approve', [Admin\VotingControlController::class, 'approveReopen']);
        Route::post('/voting/control/reopen/cancel', [Admin\VotingControlController::class, 'cancelReopen']);
    });
    Route::middleware('permission:tally.publish')->group(function () {
        Route::post('/voting/control/live-tally', [Admin\VotingControlController::class, 'requestLiveTally']);
        Route::post('/voting/control/live-tally/approve', [Admin\VotingControlController::class, 'approveLiveTally']);
        Route::post('/voting/control/live-tally/cancel', [Admin\VotingControlController::class, 'cancelLiveTally']);
        Route::post('/voting/control/live-tally/state', [Admin\VotingControlController::class, 'changeLiveTally']);
    });
    Route::get('/voting/readiness', [Admin\BallotReadinessController::class, 'index'])->middleware('permission:voting.view');
    Route::middleware('permission:voting.manage')->group(function () {
        Route::post('/voting/readiness/lock', [Admin\BallotReadinessController::class, 'lock']);
        Route::post('/voting/readiness/test-ballot', [Admin\BallotReadinessController::class, 'runTestBallot']);
        Route::post('/voting/readiness/email-check', [Admin\BallotReadinessController::class, 'runEmailCheck']);
    });
    Route::middleware(['permission:voting.approve', 'permission:voting.control'])->group(function () {
        Route::post('/voting/readiness/unlock', [Admin\BallotReadinessController::class, 'requestUnlock']);
        Route::post('/voting/readiness/approve-unlock', [Admin\BallotReadinessController::class, 'approveUnlock']);
        Route::post('/voting/readiness/cancel-unlock', [Admin\BallotReadinessController::class, 'cancelUnlock']);
    });
    Route::middleware('permission:admin.kiosks')->group(function () {
        Route::get('/kiosks', [Admin\KioskController::class, 'index']);
        Route::post('/kiosks', [Admin\KioskController::class, 'store']);
        Route::post('/kiosks/{kiosk}/revoke', [Admin\KioskController::class, 'revoke']);
    });

    // Tally (FR-31..37)
    Route::middleware('permission:tally.view')->group(function () {
        Route::get('/tally/turnout', [Admin\TallyController::class, 'turnout']);
        Route::get('/tally/turnout.json', [Admin\TallyController::class, 'turnoutJson']);
    });
    Route::middleware('permission:tally.canvass')->group(function () {
        Route::get('/tally/canvass', [Admin\TallyController::class, 'canvass']);
        Route::post('/tally/canvass', [Admin\TallyController::class, 'generate']);
        Route::post('/tally/canvass/{report}/send', [Admin\TallyController::class, 'send']);
        Route::post('/tally/ties', [Admin\TallyController::class, 'resolveTie']);
        Route::get('/tally/canvass/{report}/pdf', [Admin\TallyController::class, 'pdf']);
    });
    Route::post('/results/certify', [Admin\TallyController::class, 'certify'])->middleware('permission:tally.certify'); // #11
    Route::middleware('permission:tally.paper')->group(function () {
        Route::get('/tally/paper', [Admin\PaperTallyController::class, 'index']);
        Route::post('/tally/paper', [Admin\PaperTallyController::class, 'store']);
        Route::post('/tally/paper/verify', [Admin\PaperTallyController::class, 'verify']);
    });

    // Records (FR-38..43)
    Route::middleware('permission:records.audit')->group(function () {
        Route::get('/audit-logs', [Admin\AuditController::class, 'index']); // #13
        Route::get('/audit-logs/export', [Admin\AuditController::class, 'export']);
    });
    Route::middleware('permission:records.cases')->group(function () {
        Route::get('/records/cases', [Admin\CaseController::class, 'index']);
        Route::post('/records/cases', [Admin\CaseController::class, 'store']);
        Route::post('/records/cases/{incident}/steps', [Admin\CaseController::class, 'step']);
        Route::post('/records/cases/{incident}/decision', [Admin\CaseController::class, 'decide']);
        Route::post('/records/cases/{incident}/recount', [Admin\CaseController::class, 'recount']);
        Route::get('/records/incidents', [Admin\CaseController::class, 'incidents']);
    });
    Route::middleware('permission:records.archive')->group(function () {
        Route::get('/records/archive', [Admin\ArchiveController::class, 'index']);
        Route::post('/records/archive/{election}', [Admin\ArchiveController::class, 'archive']);
        Route::post('/records/handover/{item}', [Admin\ArchiveController::class, 'toggle']);
        Route::get('/records/archive/{election}/export', [Admin\ArchiveController::class, 'export']);
    });

    // System administration
    Route::middleware('permission:admin.users')->group(function () {
        Route::get('/users', [Admin\UserController::class, 'index']);
        Route::post('/users', [Admin\UserController::class, 'store']);
        Route::put('/users/{user}', [Admin\UserController::class, 'update']);
    });
    Route::middleware('permission:admin.settings')->group(function () {
        Route::get('/settings', [Admin\SettingsController::class, 'index']);
        Route::put('/settings', [Admin\SettingsController::class, 'update']);
        Route::post('/maintenance', [Admin\SettingsController::class, 'maintenance']);
    });
    Route::middleware('permission:admin.backups')->group(function () {
        Route::get('/backups', [Admin\BackupController::class, 'index']);
        Route::post('/backups', [Admin\BackupController::class, 'run']);
        Route::get('/backups/download', [Admin\BackupController::class, 'download']);
    });
});
