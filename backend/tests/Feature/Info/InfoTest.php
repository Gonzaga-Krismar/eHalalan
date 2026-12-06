<?php

use App\Domain\Info\Services\CalendarRules;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\ElectionPhase;
use Illuminate\Support\Carbon;

// TC-01: published information is public; unauthorized edits are blocked (FR-01..05).
it('publishes announcements for guests and blocks unauthorized editors', function () {
    openElection();
    $officer = staff('elecom_officer');
    actingAsStaff($officer)->post('/admin/announcements', ['type' => 'announcement', 'title' => 'Approved campaign posting areas', 'body' => '<p>Areas</p>', 'status' => 'published'])->assertRedirect();
    actingAsStaff($officer)->post('/admin/announcements', ['type' => 'resolution', 'title' => 'Resolution 4 draft', 'status' => 'draft']);
    $published = Announcement::where('status', 'published')->first();
    $draft = Announcement::where('status', 'draft')->first();
    expect($published->facebook_caption)->toContain('Read the full post on eHALALAN');
    $this->app['auth']->forgetGuards();

    $this->get('/announcements/'.$published->slug)->assertOk();
    $this->get('/announcements/'.$draft->slug)->assertNotFound();

    // Guests, students and other roles cannot edit.
    $this->post('/admin/announcements', ['type' => 'announcement', 'title' => 'Hack', 'status' => 'published'])->assertRedirect('/admin/login');
    $this->actingAs(voter(), 'voter')->post('/admin/announcements', ['type' => 'announcement', 'title' => 'Hack', 'status' => 'published'])->assertForbidden();
    $this->app['auth']->forgetGuards();
    actingAsStaff(staff('polling_officer'))->post('/admin/announcements', ['type' => 'announcement', 'title' => 'Hack', 'status' => 'published'])->assertForbidden();
    expect(Announcement::where('title', 'Hack')->exists())->toBeFalse();
});

it('shows scheduled posts only after their publish time and checks the 3-day meeting notice', function () {
    openElection();
    $officer = staff('elecom_officer');
    actingAsStaff($officer)->post('/admin/announcements', ['type' => 'meeting_notice', 'title' => "Candidates' meeting", 'status' => 'scheduled', 'publish_at' => now()->addDay()->toDateTimeString(), 'meeting_at' => now()->addDays(5)->toDateTimeString()]);
    actingAsStaff($officer)->post('/admin/announcements', ['type' => 'meeting_notice', 'title' => 'Short notice', 'status' => 'scheduled', 'publish_at' => now()->addDay()->toDateTimeString(), 'meeting_at' => now()->addDays(2)->toDateTimeString()]);
    $ok = Announcement::where('title', "Candidates' meeting")->first();
    expect($ok->noticeDaysMet())->toBeTrue()->and(Announcement::where('title', 'Short notice')->first()->noticeDaysMet())->toBeFalse();
    $this->app['auth']->forgetGuards();

    $this->get('/announcements/'.$ok->slug)->assertNotFound();
    $this->travel(2)->days();
    $this->artisan('ehalalan:tick');
    $this->get('/announcements/'.$ok->slug)->assertOk();
});

it('checks the calendar against the Election Code', function () {
    $r = app(CalendarRules::class);
    $p = fn ($s, $e = null) => ['starts_at' => Carbon::parse($s), 'ends_at' => $e ? Carbon::parse($e) : null];
    $good = [
        'election_period' => $p('2027-04-01', '2027-05-05'), 'filing' => $p('2027-04-01', '2027-04-07'), 'screening' => $p('2027-04-08', '2027-04-09'),
        'campaign' => $p('2027-04-10', '2027-04-28'), 'voter_list_freeze' => $p('2027-04-22'), 'miting_de_avance' => $p('2027-04-26'),
        'voting' => $p('2027-04-29 08:00', '2027-04-29 17:00'), 'proclamation' => $p('2027-04-29 18:00', '2027-05-03'), 'complaints' => $p('2027-04-29 18:00'),
    ];
    $res = $r->check($good);
    expect($r->failures($res))->toBe([])->and($res['campaign']['days'])->toBe(19);

    $bad = array_merge($good, ['campaign' => $p('2027-04-10', '2027-05-01'), 'voter_list_freeze' => $p('2027-04-25'), 'miting_de_avance' => $p('2027-04-27'), 'election_period' => $p('2027-03-25')]);
    expect($r->failures($r->check($bad)))->toEqualCanonicalizing(['campaign', 'voter_list_freeze', 'miting_de_avance', 'election_period']);
});

it('blocks saving a failing calendar unless the Chief Commissioner overrides with a reason', function () {
    $e = openElection();
    $phases = ['campaign' => ['starts_at' => '2027-04-10 00:00', 'ends_at' => '2027-05-10 00:00'], 'voting' => ['starts_at' => '2027-04-29 08:00', 'ends_at' => '2027-04-29 17:00']];
    actingAsStaff(staff('elecom_officer'))->put('/admin/calendar', ['phases' => $phases])->assertSessionHas('error');
    expect(ElectionPhase::count())->toBe(0);
    $chief = staff('chief_commissioner');
    actingAsStaff($chief)->put('/admin/calendar', ['phases' => $phases])->assertSessionHas('error');
    actingAsStaff($chief)->put('/admin/calendar', ['phases' => $phases, 'override_reason' => 'Extended by Resolution 7 after the typhoon'])->assertSessionHas('success');
    expect(ElectionPhase::count())->toBe(2)->and(AuditLog::where('action', 'like', '%override%Resolution 7%')->exists())->toBeTrue();
});

it('serves public pages without login', function (string $url) {
    openElection();
    $this->get($url)->assertOk();
})->with(['/', '/announcements', '/calendar', '/candidates', '/parties', '/election-code', '/privacy', '/documents', '/receipt']);
