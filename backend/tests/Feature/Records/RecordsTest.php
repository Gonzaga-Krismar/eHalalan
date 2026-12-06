<?php

use App\Domain\Records\Services\IncidentService;
use App\Domain\Shared\Services\Audit;
use App\Models\AuditLog;
use App\Models\Incident;
use App\Models\Party;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

// Audit immutability: the model refuses and the database refuses.
it('never allows audit entries to be edited or deleted', function () {
    $log = Audit::log('Something happened', 'system');
    expect(fn () => $log->update(['action' => 'changed']))->toThrow(LogicException::class)
        ->and(fn () => $log->delete())->toThrow(LogicException::class)
        ->and(fn () => DB::table('audit_logs')->where('id', $log->id)->update(['action' => 'x']))->toThrow(QueryException::class)
        ->and(fn () => DB::table('audit_logs')->where('id', $log->id)->delete())->toThrow(QueryException::class);
    expect(AuditLog::find($log->id)->action)->toBe('Something happened');
});

// TC-12: role denials are refused and recorded.
it('denies admin actions to students and wrong roles, and records the denial', function () {
    $this->actingAs(voter(), 'voter')->getJson('/admin/audit-logs')->assertForbidden();
    $this->app['auth']->forgetGuards();
    actingAsStaff(staff('polling_officer'))->getJson('/admin/audit-logs')->assertForbidden();
    actingAsStaff(staff('party_rep'))->post('/admin/voting/control', ['action' => 'close', 'reason' => 'nope'])->assertForbidden();

    expect(AuditLog::where('module', 'auth')->where('outcome', 'rejected')->count())->toBeGreaterThanOrEqual(3);
    actingAsStaff(staff('elecom_officer'))->getJson('/admin/audit-logs?module=auth&outcome=rejected')->assertOk()->assertJsonPath('total', fn ($t) => $t >= 3);
});

it('requires a second factor and signs staff out after 15 idle minutes', function () {
    $u = staff('elecom_officer');
    $this->actingAs($u, 'web')->get('/admin')->assertRedirect('/admin/login/code');
    $this->actingAs($u, 'web')->withSession(['staff_2fa_passed' => true, 'staff_last_seen' => time() - 16 * 60])->get('/admin')->assertRedirect('/admin/login');
});

it('enforces due process before a decision and disqualifies on the 3rd minor offense', function () {
    openElection();
    $officer = staff('elecom_officer');
    $party = Party::factory()->create();
    $svc = app(IncidentService::class);
    $decide = function () use ($officer, $party) {
        $i = Incident::factory()->create(['respondent_type' => 'party', 'respondent_id' => $party->id]);
        actingAsStaff($officer)->post("/admin/records/cases/{$i->id}/decision", ['outcome' => 'sanction', 'decision' => 'Warning'])->assertSessionHas('error');
        foreach (array_keys(Incident::DUE_PROCESS) as $step) {
            actingAsStaff($officer)->post("/admin/records/cases/{$i->id}/steps", ['step' => $step])->assertSessionHas('success');
        }
        actingAsStaff($officer)->post("/admin/records/cases/{$i->id}/decision", ['outcome' => 'sanction', 'decision' => 'Posters removed; warning issued'])->assertSessionHas('success');

        return $i->fresh('sanctions')->sanctions->first();
    };
    $first = $decide();
    $second = $decide();
    $third = $decide();
    expect($first->offense_number)->toBe(1)->and($first->disqualified)->toBeFalse()
        ->and($second->offense_number)->toBe(2)
        ->and($third->offense_number)->toBe(3)->and($third->disqualified)->toBeTrue();

    // Steps must follow order.
    $i = Incident::factory()->create(['respondent_type' => 'party', 'respondent_id' => $party->id]);
    actingAsStaff($officer)->post("/admin/records/cases/{$i->id}/steps", ['step' => 'hearing_held'])->assertSessionHas('error');
});

it('accepts student complaints only within 24 hours after results', function () {
    $e = openElection(['status' => 'certified', 'certified_at' => now(), 'results_published_at' => now()]);
    $v = voter();
    $payload = ['type' => 'recount_motion', 'subject' => 'Recount CISC councilor', 'description' => 'Close margin; request recount.'];
    $this->actingAs($v, 'voter')->post('/complaints', $payload)->assertSessionHas('success');
    expect(Incident::first()->within_deadline)->toBeTrue();
    $this->travel(25)->hours();
    $this->actingAs($v, 'voter')->post('/complaints', $payload)->assertSessionHas('error');
    expect(Incident::count())->toBe(1);
});

it('keeps certified elections browsable after archiving', function () {
    $e = openElection(['status' => 'certified', 'certified_at' => now()]);
    actingAsStaff(staff('elecom_officer'))->post("/admin/records/archive/{$e['election']->id}")->assertSessionHas('success');
    expect($e['election']->fresh()->status->value)->toBe('archived');
    actingAsStaff(staff('elecom_officer'))->get('/admin/records/archive')->assertOk();
});
