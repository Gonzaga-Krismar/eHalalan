<?php

use App\Http\Controllers\Admin\FileController;
use App\Models\AuditLog;
use App\Models\CampaignMaterial;
use App\Models\Candidate;
use App\Models\ElectionPhase;
use App\Models\Party;
use App\Models\ScreeningCheck;
use App\Notifications\PlainNotice;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

function filingElection(): array
{
    $e = openElection(['status' => 'draft', 'start_at' => now()->addDays(10), 'end_at' => now()->addDays(10)->addHours(9)]);
    ElectionPhase::query()->create(['election_id' => $e['election']->id, 'phase' => 'filing', 'starts_at' => now()->subDay(), 'ends_at' => now()->addDays(3)]);

    return $e;
}

function documents(): array
{
    return collect(config('ehalalan.required_documents'))->mapWithKeys(fn ($d) => [$d => UploadedFile::fake()->create("$d.pdf", 120, 'application/pdf')])->all();
}

// TC-02: candidacy submission, screening, and public visibility only when qualified (FR-06..FR-12).
it('files a candidacy, screens it with the 7 checks, and shows it publicly only once qualified', function () {
    Storage::fake('local');
    Notification::fake();
    $e = filingElection();
    $v = voter(['full_name' => 'Lia Candidate']);
    $party = Party::factory()->create();

    $this->actingAs($v, 'voter')->post('/candidacy', ['position_id' => $e['cisc']->id, 'party_id' => $party->id, 'platform' => 'Faster internet in the CISC labs and open council budgets.', 'documents' => documents()])
        ->assertRedirect('/candidacy');
    $c = Candidate::where('student_id', $v->student_id)->first();
    expect($c->status->value)->toBe('pending')->and($c->documents()->count())->toBe(6);
    Storage::disk('local')->assertExists($c->documents()->first()->file_path);

    // One application per student per election.
    $this->actingAs($v, 'voter')->post('/candidacy', ['position_id' => $e['president']->id, 'party_id' => null, 'platform' => str_repeat('x', 30), 'documents' => documents()])->assertSessionHas('error');
    $this->app['auth']->forgetGuards();

    $this->get('/candidates/'.$c->id)->assertNotFound();

    $officer = staff('elecom_officer');
    actingAsStaff($officer)->post("/admin/candidacy/{$c->id}/qualify")->assertSessionHas('error'); // 0 of 7
    foreach (array_keys(ScreeningCheck::RULES) as $rule) {
        actingAsStaff($officer)->post("/admin/candidacy/{$c->id}/checks", ['rule' => $rule, 'passed' => true]);
    }
    actingAsStaff($officer)->post("/admin/candidacy/{$c->id}/qualify")->assertSessionHas('success');
    expect($c->fresh()->status->value)->toBe('qualified');
    Notification::assertSentTo($v, PlainNotice::class);
    $this->app['auth']->forgetGuards();

    $this->get('/candidates/'.$c->id)->assertOk();
});

it('sends a deficiency notice with a deadline and lets the candidate resubmit', function () {
    Storage::fake('local');
    Notification::fake();
    $e = filingElection();
    $c = Candidate::factory()->create(['election_id' => $e['election']->id, 'position_id' => $e['president']->id, 'status' => 'pending']);
    $officer = staff('elecom_officer');
    actingAsStaff($officer)->patchJson("/admin/candidacy/{$c->id}/review", ['decision' => 'deficiency', 'remarks' => 'Upload a clearer grades copy.', 'deadline' => now()->addDays(2)->toDateTimeString()])->assertOk()->assertJson(['status' => 'needs_correction']);
    $this->app['auth']->forgetGuards();

    $this->actingAs($c->voter, 'voter')->post("/candidacy/{$c->id}/corrections", ['documents' => ['grades' => UploadedFile::fake()->create('grades.pdf', 50, 'application/pdf')]])->assertSessionHas('success');
    expect($c->fresh()->status->value)->toBe('pending');

    actingAsStaff($officer)->patchJson("/admin/candidacy/{$c->id}/review", ['decision' => 'deny'])->assertStatus(422); // remarks required
    actingAsStaff($officer)->patchJson("/admin/candidacy/{$c->id}/review", ['decision' => 'deny', 'remarks' => 'Not enrolled for a full year.'])->assertOk()->assertJson(['status' => 'rejected']);
    actingAsStaff(staff('polling_officer'))->patchJson("/admin/candidacy/{$c->id}/review", ['decision' => 'qualify'])->assertStatus(403);
});

it('refuses filing outside the filing window and college positions of another college', function () {
    Storage::fake('local');
    $e = filingElection();
    $cas = voter(['college' => 'CAS']);
    $this->actingAs($cas, 'voter')->postJson('/candidacy', ['position_id' => $e['cisc']->id, 'platform' => str_repeat('plan ', 10), 'documents' => documents()])->assertStatus(422);
    ElectionPhase::query()->update(['ends_at' => now()->subMinute()]);
    $this->actingAs(voter(), 'voter')->postJson('/candidacy', ['position_id' => $e['president']->id, 'platform' => str_repeat('plan ', 10), 'documents' => documents()])->assertStatus(403);
});

// TC-17: storage outage handled; voting still works.
it('returns 503 when file storage fails and keeps voting available', function () {
    $e = filingElection();
    Storage::shouldReceive('disk')->andThrow(new RuntimeException('storage down'));
    $this->actingAs(voter(), 'voter')->postJson('/candidacy', ['position_id' => $e['president']->id, 'platform' => str_repeat('plan ', 10), 'documents' => documents()])
        ->assertStatus(503)->assertJson(['error' => 'storage_unavailable']);
    expect(Candidate::where('status', 'pending')->count())->toBe(0);
    $this->app['auth']->forgetGuards();

    $e['election']->update(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $this->actingAs(voter(), 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();
});

// FR-08, FR-12: materials stay private until ELECOM approves them; viewing private files is audited (NFR-36).
it('publishes campaign materials only after approval', function () {
    Storage::fake('local');
    Storage::fake('public');
    $e = filingElection();
    $c = Candidate::factory()->create(['election_id' => $e['election']->id, 'position_id' => $e['president']->id, 'status' => 'qualified']);
    $this->actingAs($c->voter, 'voter')->post("/candidacy/{$c->id}/materials", ['title' => 'Poster A', 'file' => UploadedFile::fake()->create('poster.pdf', 80, 'application/pdf')])->assertSessionHas('success');
    $m = CampaignMaterial::first();
    expect($m->status)->toBe('pending')->and($m->url)->toBeNull();
    Storage::disk('public')->assertMissing($m->file_path);
    $this->app['auth']->forgetGuards();

    $this->getJson("/candidates/{$c->id}")->assertOk();
    actingAsStaff(staff('elecom_officer'))->get(FileController::url('material', $m->id))->assertOk();
    expect(AuditLog::where('action', 'Viewed material file')->exists())->toBeTrue();
    actingAsStaff(staff('elecom_officer'))->post("/admin/candidacy/materials/{$m->id}", ['approve' => true])->assertSessionHas('success');
    expect($m->fresh()->status)->toBe('approved')->and($m->fresh()->url)->not->toBeNull();
    Storage::disk('public')->assertExists($m->file_path);
});
