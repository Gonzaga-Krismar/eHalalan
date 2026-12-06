<?php

use App\Models\AuditLog;
use App\Models\Voter;
use App\Models\VoterCorrection;
use App\Models\VoterImport;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function csvFile(string $content, string $name = 'masterlist.csv'): UploadedFile
{
    return UploadedFile::fake()->createWithContent($name, $content);
}

// TC-03: valid CSV with approved headers and unique IDs is imported; source and action logged.
it('imports a valid masterlist through mapping, DPO confirmation and queued chunks', function () {
    $admin = staff('system_admin');
    $csv = "STUD_ID,LNAME,FNAME,COLLEGE,PROGRAM,YR,STATUS\n2024-00001,Santos,Ana,CISC,BSIT,2,Enrolled\n2024-00002,Reyes,Jose,CAS,AB English,3,Enrolled\n";

    $res = actingAsStaff($admin)->postJson('/admin/voters/import', ['file' => csvFile($csv), 'source' => 'University Registrar'])->assertCreated();
    expect($res->json('ready'))->toBe(2)->and($res->json('unresolved'))->toBe(0);
    $import = VoterImport::first();
    expect($import->column_mapping['student_id'])->toBe('STUD_ID')->and($import->column_mapping['last_name'])->toBe('LNAME')->and($import->column_mapping['year_level'])->toBe('YR');

    // The original is stored encrypted.
    expect(Storage::disk('local')->get($import->stored_path))->not->toContain('Santos');

    actingAsStaff($admin)->post("/admin/registry/import/{$import->id}/start", [])->assertSessionHasErrors('dpo_confirmed');
    actingAsStaff($admin)->post("/admin/registry/import/{$import->id}/start", ['dpo_confirmed' => '1'])->assertSessionHas('success');

    expect(Voter::count())->toBe(2)
        ->and(Voter::find('2024-00001')->full_name)->toBe('Ana Santos')
        ->and(Voter::find('2024-00002')->enrollment_status)->toBe('enrolled')
        ->and($import->fresh()->status)->toBe('completed')
        ->and($import->fresh()->imported)->toBe(2)
        ->and(AuditLog::where('module', 'registry')->where('action', 'like', 'Imported 2 voters%')->exists())->toBeTrue();
});

// TC-04: invalid CSV is rejected or flagged; no silent corrupt import.
it('rejects a file with missing required columns with 422', function () {
    $admin = staff('system_admin');
    actingAsStaff($admin)->postJson('/admin/voters/import', ['file' => csvFile("ID,NAME\n1,A\n"), 'source' => 'Registrar'])
        ->assertStatus(422)->assertJson(['error' => 'missing_columns'])->assertJsonFragment(['missing' => ['college', 'program', 'year_level', 'enrollment_status']]);
    expect(Voter::count())->toBe(0);
});

it('flags duplicates, missing colleges and bad values, and blocks import until each is fixed or skipped', function () {
    $admin = staff('system_admin');
    $csv = "STUD_ID,LNAME,FNAME,COLLEGE,PROGRAM,YR,STATUS\n"
        ."2024-00001,Santos,Ana,CISC,BSIT,2,Enrolled\n"
        ."2024-00001,Santos,Anna,CISC,BSIT,2,Enrolled\n"   // duplicate
        ."2024-00003,Cruz,Ben,,BSIT,2,Enrolled\n"          // missing college
        ."2024-00004,Lim,Cy,XYZ,BSIT,9,Enrolled\n";        // unknown college + bad year
    $res = actingAsStaff($admin)->postJson('/admin/voters/import', ['file' => csvFile($csv), 'source' => 'Registrar'])->assertCreated();
    expect($res->json('ready'))->toBe(1)->and($res->json('unresolved'))->toBe(3)
        ->and($res->json('counts'))->toMatchArray(['duplicate_id' => 1, 'missing_college' => 1, 'unknown_college' => 1, 'invalid_year' => 1]);
    $import = VoterImport::first();

    actingAsStaff($admin)->post("/admin/registry/import/{$import->id}/start", ['dpo_confirmed' => '1'])->assertSessionHas('error');
    expect(Voter::count())->toBe(0);

    // Row numbers match the spreadsheet: line 1 is the header.
    actingAsStaff($admin)->put("/admin/registry/import/{$import->id}/resolutions", ['row' => 3, 'action' => 'skip']);
    actingAsStaff($admin)->put("/admin/registry/import/{$import->id}/resolutions", ['row' => 4, 'action' => 'fix', 'values' => ['college' => 'CISC']]);
    actingAsStaff($admin)->put("/admin/registry/import/{$import->id}/resolutions", ['row' => 5, 'action' => 'fix', 'values' => ['college' => 'CAS', 'year_level' => '3']]);
    actingAsStaff($admin)->post("/admin/registry/import/{$import->id}/start", ['dpo_confirmed' => '1'])->assertSessionHas('success');

    expect(Voter::count())->toBe(3)->and(Voter::find('2024-00003')->college)->toBe('CISC')->and(Voter::find('2024-00001')->full_name)->toBe('Ana Santos')
        ->and($import->fresh()->rejected)->toBe(1);
    $report = Storage::disk('local')->get($import->fresh()->error_report_path);
    expect($report)->toContain('Duplicate student ID');
});

it('refuses imports from roles without registry.import (403) and oversized files (422)', function () {
    actingAsStaff(staff('elecom_officer'))->postJson('/admin/voters/import', ['file' => csvFile("a,b\n"), 'source' => 'x'])->assertStatus(403);
    actingAsStaff(staff('system_admin'))->postJson('/admin/voters/import', ['file' => UploadedFile::fake()->create('big.csv', 20000, 'text/csv'), 'source' => 'x'])->assertStatus(422);
});

it('turns a registrar refresh into reviewable corrections instead of changing the list', function () {
    $admin = staff('system_admin');
    voter(['student_id' => '2024-00001', 'full_name' => 'Ana Santos', 'college' => 'CISC', 'program' => 'BSIT', 'year_level' => 2]);
    voter(['student_id' => '2024-00002', 'full_name' => 'Jose Reyes', 'college' => 'CAS', 'program' => 'AB English', 'year_level' => 3]);
    $csv = "STUD_ID,LNAME,FNAME,COLLEGE,PROGRAM,YR,STATUS\n2024-00001,Santos,Ana,CISC,BSIT,3,Enrolled\n2024-00009,Uy,Kim,CAS,AB English,1,Enrolled\n";
    actingAsStaff($admin)->postJson('/admin/voters/import', ['file' => csvFile($csv), 'source' => 'Registrar', 'kind' => 'refresh'])->assertCreated();
    actingAsStaff($admin)->post('/admin/registry/import/'.VoterImport::first()->id.'/start', ['dpo_confirmed' => '1']);

    expect(VoterCorrection::where('source', 'registrar_refresh')->pluck('change_type')->sort()->values()->all())->toBe(['add', 'remove', 'update'])
        ->and(Voter::find('2024-00001')->year_level)->toBe(2);
});
