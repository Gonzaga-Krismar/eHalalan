<?php

namespace App\Jobs;

use App\Domain\Registry\Services\MasterlistImporter;
use App\Models\VoterImport;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Payload holds only the import id and offsets; never personal data. */
class ImportVoterChunk implements ShouldQueue
{
    use Batchable, Queueable;

    public int $tries = 3;

    public function __construct(public string $importId, public int $offset, public int $limit) {}

    public function handle(MasterlistImporter $importer): void
    {
        if ($this->batch()?->cancelled() || $this->limit === 0) {
            return;
        }
        $importer->importChunk(VoterImport::query()->findOrFail($this->importId), $this->offset, $this->limit);
    }
}
