<?php

namespace App\Domain\Registry\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Jobs\BuildRegistrarRefresh;
use App\Jobs\ImportVoterChunk;
use App\Models\College;
use App\Models\Election;
use App\Models\User;
use App\Models\Voter;
use App\Models\VoterImport;
use Illuminate\Bus\Batch;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;
use League\Csv\Reader;
use League\Csv\Writer;
use Throwable;

/**
 * Masterlist CSV import (FR-13, FR-14, FR-19, A.7). The original file is kept encrypted on the private disk.
 * Rows with issues must be fixed or skipped before import; nothing is imported silently.
 */
class MasterlistImporter
{
    public const FIELDS = ['student_id', 'last_name', 'first_name', 'full_name', 'college', 'program', 'year_level', 'enrollment_status'];

    public const REQUIRED = ['student_id', 'full_name', 'college', 'program', 'year_level', 'enrollment_status'];

    public const ALIASES = [
        'student_id' => ['student_id', 'stud_id', 'studentid', 'id_number', 'id_no', 'student_no', 'student_number', 'id'],
        'last_name' => ['lname', 'last_name', 'lastname', 'surname'],
        'first_name' => ['fname', 'first_name', 'firstname', 'given_name'],
        'full_name' => ['full_name', 'fullname', 'name', 'student_name'],
        'college' => ['college', 'college_code', 'coll'],
        'program' => ['program', 'course', 'prog', 'degree'],
        'year_level' => ['yr', 'year', 'year_level', 'yearlevel', 'yr_level'],
        'enrollment_status' => ['status', 'enrollment_status', 'enrolment_status', 'enroll_status'],
    ];

    public function store(UploadedFile $file, User $by, string $source, string $kind = 'initial'): VoterImport
    {
        $election = Election::current();
        $election?->assertBallotUnlocked();
        if ($election?->isFrozen()) {
            throw new DomainError('list_frozen', 'The voter list is frozen. Use voter corrections, which need the Chief Commissioner\'s approval.', 409);
        }
        $raw = (string) file_get_contents($file->getRealPath());
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw); // strip BOM
        [$headers] = $this->parse($raw);
        if (count($headers) < 2) {
            throw new DomainError('invalid_file', 'This file does not look like a CSV with a header row.', 422);
        }

        $import = VoterImport::query()->create([
            'file_name' => $file->getClientOriginalName(),
            'source' => $source,
            'kind' => $kind,
            'uploaded_by' => $by->id,
            'column_mapping' => $this->autoMap($headers),
            'resolutions' => [],
            'purge_after' => $election?->complaintWindowEndsAt(),
        ]);
        Storage::disk('local')->put("imports/{$import->id}.csv.enc", Crypt::encryptString($raw));
        $import->update(['stored_path' => "imports/{$import->id}.csv.enc"]);

        $missing = $this->missing($import->column_mapping);
        Audit::log("Uploaded masterlist {$import->file_name} ({$kind})", 'registry', $import, $missing ? 'rejected' : 'success', ['missing' => $missing]);

        return $import;
    }

    /** @return array{0: array<int,string>, 1: array<int,array<string,string>>} */
    public function parse(string $raw): array
    {
        $csv = Reader::createFromString($raw);
        $csv->setHeaderOffset(0);
        $headers = array_map('trim', $csv->getHeader());
        $records = [];
        foreach ($csv->getRecords($headers) as $offset => $record) {
            $records[$offset + 1] = array_map(fn ($v) => trim((string) $v), $record); // row number as in a spreadsheet
        }

        return [$headers, $records];
    }

    public function read(VoterImport $import): array
    {
        return $this->parse(Crypt::decryptString(Storage::disk('local')->get($import->stored_path)));
    }

    public function autoMap(array $headers): array
    {
        $mapping = array_fill_keys(self::FIELDS, null);
        foreach ($headers as $h) {
            $norm = strtolower(preg_replace('/[^a-z0-9]+/i', '_', $h));
            foreach (self::ALIASES as $field => $aliases) {
                if (! $mapping[$field] && in_array($norm, $aliases, true)) {
                    $mapping[$field] = $h;
                    break;
                }
            }
        }

        return $mapping;
    }

    public function missing(array $mapping): array
    {
        $missing = [];
        foreach (self::REQUIRED as $field) {
            $ok = $field === 'full_name'
                ? ($mapping['full_name'] ?? null) || (($mapping['first_name'] ?? null) && ($mapping['last_name'] ?? null))
                : (bool) ($mapping[$field] ?? null);
            if (! $ok) {
                $missing[] = $field;
            }
        }

        return $missing;
    }

    public function normalize(array $record, array $mapping, array $fix = []): array
    {
        $get = fn ($f) => isset($mapping[$f]) && $mapping[$f] !== null ? ($record[$mapping[$f]] ?? '') : '';
        $name = $get('full_name') ?: trim($get('first_name').' '.$get('last_name'));

        return array_merge([
            'student_id' => strtoupper($get('student_id')),
            'full_name' => preg_replace('/\s+/', ' ', $name),
            'college' => strtoupper($get('college')),
            'program' => $get('program'),
            'year_level' => $get('year_level'),
            'enrollment_status' => strtolower($get('enrollment_status')),
        ], array_map(fn ($v) => trim((string) $v), array_intersect_key($fix, array_flip(self::REQUIRED))));
    }

    /** @return string[] issue keys for one normalized row */
    public function rowIssues(array $row, array $colleges): array
    {
        $issues = [];
        if ($row['student_id'] === '') {
            $issues[] = 'missing_id';
        } elseif (! preg_match('/^[A-Z0-9-]{4,20}$/', $row['student_id'])) {
            $issues[] = 'invalid_id';
        }
        if ($row['full_name'] === '') {
            $issues[] = 'missing_name';
        }
        if ($row['college'] === '') {
            $issues[] = 'missing_college';
        } elseif (! isset($colleges[$row['college']])) {
            $issues[] = 'unknown_college';
        }
        if ($row['program'] === '') {
            $issues[] = 'missing_program';
        }
        if (! ctype_digit((string) $row['year_level']) || (int) $row['year_level'] < 1 || (int) $row['year_level'] > 6) {
            $issues[] = 'invalid_year';
        }
        if ($row['enrollment_status'] === '') {
            $issues[] = 'missing_status';
        }

        return $issues;
    }

    public const ISSUE_LABELS = [
        'missing_id' => 'Missing student ID',
        'invalid_id' => 'Student ID format is not valid',
        'missing_name' => 'Missing name',
        'missing_college' => 'Missing college',
        'unknown_college' => 'College code not recognized',
        'missing_program' => 'Missing program',
        'invalid_year' => 'Year level must be 1 to 6',
        'missing_status' => 'Missing enrollment status',
        'duplicate_id' => 'Duplicate student ID',
    ];

    /** Full analysis for the A.7 screen. */
    public function analyze(VoterImport $import, bool $withRows = false): array
    {
        [$headers, $records] = $this->read($import);
        $mapping = $import->column_mapping;
        $missing = $this->missing($mapping);
        $result = ['headers' => $headers, 'mapping' => $mapping, 'missing' => $missing, 'total' => count($records), 'sample' => array_slice($records, 0, 3, true)];
        if ($missing) {
            return $result + ['ready' => 0, 'issues' => [], 'counts' => [], 'unresolved' => 0, 'rows' => []];
        }

        $colleges = College::query()->pluck('code', 'code')->all();
        $resolutions = $import->resolutions ?? [];
        $seen = [];
        $issues = [];
        $rows = [];
        $counts = array_fill_keys(array_keys(self::ISSUE_LABELS), 0);
        $ready = 0;

        foreach ($records as $line => $record) {
            $res = $resolutions[$line] ?? null;
            $row = $this->normalize($record, $mapping, ($res['action'] ?? null) === 'fix' ? ($res['values'] ?? []) : []);
            $skipped = ($res['action'] ?? null) === 'skip';
            $keys = $skipped ? [] : $this->rowIssues($row, $colleges);
            $dup = $row['student_id'] !== '' && isset($seen[$row['student_id']]);
            if ($dup && ! $skipped) {
                $keys[] = 'duplicate_id';
            }
            // What was wrong with the row as uploaded, kept for the drawer and the error report.
            $original = array_merge($this->rowIssues($this->normalize($record, $mapping), $colleges), $dup ? ['duplicate_id'] : []);
            foreach ($original as $k) {
                $counts[$k]++;
            }
            if ($keys || $original || $res) {
                $issues[] = [
                    'row' => $line,
                    'values' => $row,
                    'issues' => $skipped ? [] : $keys,
                    'labels' => array_map(fn ($k) => self::ISSUE_LABELS[$k], $keys ?: $original),
                    'resolution' => $res['action'] ?? null,
                    'resolved' => $skipped || ! $keys,
                ];
            }
            if (! $skipped && ! $keys) {
                $seen[$row['student_id']] = $line;
                $ready++;
                if ($withRows) {
                    $rows[$line] = $row;
                }
            }
        }

        return $result + [
            'ready' => $ready,
            'issues' => $issues,
            'counts' => array_filter($counts),
            'unresolved' => count(array_filter($issues, fn ($i) => ! $i['resolved'])),
            'rows' => $rows,
        ];
    }

    public function start(VoterImport $import, User $by): VoterImport
    {
        if ($import->status !== 'uploaded') {
            throw new DomainError('invalid_state', 'This import has already started.', 409);
        }
        $election = Election::current();
        $election?->assertBallotUnlocked();
        if ($election?->isFrozen()) {
            throw new DomainError('list_frozen', 'The voter list is frozen.', 409);
        }
        $analysis = $this->analyze($import);
        if ($analysis['missing']) {
            throw new DomainError('missing_columns', 'Map the required columns first: '.implode(', ', $analysis['missing']), 422);
        }
        if ($analysis['unresolved'] > 0) {
            throw new DomainError('unresolved_issues', "Fix or skip all {$analysis['unresolved']} issues before importing.", 422);
        }

        $import->update([
            'status' => 'processing',
            'dpo_confirmed_at' => now(),
            'total_rows' => $analysis['total'],
            'rejected' => count(array_filter($analysis['issues'], fn ($i) => $i['resolution'] === 'skip')),
            'duplicates' => $analysis['counts']['duplicate_id'] ?? 0,
        ]);
        Audit::log("Started masterlist import {$import->file_name}: {$analysis['ready']} rows, DPO approval confirmed", 'registry', $import, 'success', [], $by);

        if ($import->kind === 'refresh') {
            BuildRegistrarRefresh::dispatch($import->id);

            return $import;
        }

        $size = (int) config('ehalalan.import_chunk_size', 500);
        $jobs = [];
        for ($offset = 0; $offset < $analysis['ready']; $offset += $size) {
            $jobs[] = new ImportVoterChunk($import->id, $offset, $size);
        }
        $id = $import->id;
        Bus::batch($jobs ?: [new ImportVoterChunk($id, 0, 0)])
            ->name("voter-import-{$id}")
            ->then(fn (Batch $b) => app(self::class)->finish(VoterImport::query()->findOrFail($id)))
            ->catch(function (Batch $b, Throwable $e) use ($id) {
                VoterImport::query()->whereKey($id)->update(['status' => 'failed']);
                Audit::log('Masterlist import failed', 'registry', VoterImport::query()->find($id), 'failed', ['error' => $e->getMessage()]);
            })
            ->dispatch();

        return $import->fresh();
    }

    public function importChunk(VoterImport $import, int $offset, int $limit): void
    {
        $election = Election::current();
        $election?->assertBallotUnlocked();
        if ($election?->isFrozen()) {
            throw new DomainError('list_frozen', 'The voter list is frozen.', 409);
        }
        $rows = array_slice($this->analyze($import, true)['rows'], $offset, $limit);
        if (! $rows) {
            return;
        }
        $now = now();
        $data = array_map(fn ($r) => $r + ['year_level' => (int) $r['year_level'], 'import_id' => $import->id, 'removed_at' => null, 'created_at' => $now, 'updated_at' => $now], array_values($rows));
        foreach (array_chunk($data, 250) as $chunk) {
            Voter::query()->upsert($chunk, ['student_id'], ['full_name', 'college', 'program', 'year_level', 'enrollment_status', 'import_id', 'removed_at', 'updated_at']);
        }
        VoterImport::query()->whereKey($import->id)->increment('processed_rows', count($rows));
        VoterImport::query()->whereKey($import->id)->increment('imported', count($rows));
    }

    public function finish(VoterImport $import): void
    {
        $analysis = $this->analyze($import);
        $path = "imports/{$import->id}-errors.csv";
        $csv = Writer::createFromString();
        $csv->insertOne(['row', 'student_id', 'issues', 'resolution']);
        foreach ($analysis['issues'] as $i) {
            if ($i['resolution'] === 'skip') {
                $csv->insertOne([$i['row'], $i['values']['student_id'], implode('; ', $i['labels']), 'skipped']);
            }
        }
        Storage::disk('local')->put($path, $csv->toString());
        $import->update(['status' => 'completed', 'error_report_path' => $path]);
        Audit::log("Imported {$import->fresh()->imported} voters from {$import->file_name}", 'registry', $import, 'success', [
            'rejected' => $import->rejected, 'duplicates' => $import->duplicates,
        ]);
    }
}
