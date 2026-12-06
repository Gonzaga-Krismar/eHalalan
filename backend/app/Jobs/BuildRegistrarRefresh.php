<?php

namespace App\Jobs;

use App\Domain\Registry\Services\CorrectionService;
use App\Domain\Registry\Services\MasterlistImporter;
use App\Domain\Shared\Services\Audit;
use App\Models\Voter;
use App\Models\VoterImport;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Registrar refresh: diff the new file against the list; each difference becomes a correction to review. */
class BuildRegistrarRefresh implements ShouldQueue
{
    use Queueable;

    public function __construct(public string $importId) {}

    public function handle(MasterlistImporter $importer, CorrectionService $corrections): void
    {
        $import = VoterImport::query()->findOrFail($this->importId);
        $rows = collect($importer->analyze($import, true)['rows'])->keyBy('student_id');
        $current = Voter::query()->whereNull('removed_at')->get()->keyBy('student_id');
        $added = $removed = $changed = 0;

        foreach ($rows as $id => $row) {
            $row['year_level'] = (int) $row['year_level'];
            $voter = $current[$id] ?? null;
            if (! $voter) {
                $corrections->create(['student_id' => $id, 'change_type' => 'add', 'changes' => $row, 'source' => 'registrar_refresh', 'import_id' => $import->id, 'note' => 'Missing from list']);
                $added++;

                continue;
            }
            $diff = [];
            foreach (CorrectionService::FIELDS as $f) {
                if ((string) $voter->{$f} !== (string) $row[$f]) {
                    $diff[$f] = ['from' => $voter->{$f}, 'to' => $row[$f]];
                }
            }
            if ($diff) {
                $corrections->create(['student_id' => $id, 'change_type' => 'update', 'changes' => $diff, 'source' => 'registrar_refresh', 'import_id' => $import->id]);
                $changed++;
            }
        }
        foreach ($current->keys()->diff($rows->keys()) as $id) {
            $corrections->create(['student_id' => $id, 'change_type' => 'remove', 'changes' => [], 'source' => 'registrar_refresh', 'import_id' => $import->id, 'note' => 'Not on the registrar\'s new list (dropped)']);
            $removed++;
        }

        $import->update(['status' => 'completed', 'imported' => 0, 'processed_rows' => $rows->count()]);
        Audit::log("Registrar refresh compared: {$added} added, {$removed} removed, {$changed} changed", 'registry', $import, 'success', compact('added', 'removed', 'changed'));
    }
}
