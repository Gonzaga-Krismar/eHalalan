<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Registry\Services\MasterlistImporter;
use App\Domain\Shared\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Models\Election;
use App\Models\Voter;
use App\Models\VoterImport;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/** Import masterlist (A.7). Table 2.6 #4: 422 missing columns/invalid rows · 403 · 413. */
class ImportController extends Controller
{
    public function __construct(private MasterlistImporter $importer) {}

    public function index()
    {
        return Inertia::render('admin/registry/Import', [
            'import' => null,
            'history' => VoterImport::query()->with('uploader:id,full_name')->latest()->limit(10)->get(['id', 'file_name', 'kind', 'status', 'imported', 'rejected', 'duplicates', 'total_rows', 'uploaded_by', 'created_at']),
            'voterCount' => Voter::query()->whereNull('removed_at')->count(),
            'frozenAt' => Election::current()?->voter_list_frozen_at?->toIso8601String(),
            'dpo' => config('ehalalan.dpo_name'),
        ]);
    }

    public function upload(Request $request)
    {
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:'.config('ehalalan.import_max_kb')],
            'source' => ['required', 'string', 'max:120'],
            'kind' => ['nullable', 'in:initial,refresh'],
        ]);
        $import = $this->importer->store($request->file('file'), $request->user(), $data['source'], $data['kind'] ?? 'initial');
        $missing = $this->importer->missing($import->column_mapping);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            if ($missing) {
                return response()->json(['error' => 'missing_columns', 'message' => 'Required columns are missing.', 'missing' => $missing, 'import_id' => $import->id], 422);
            }
            $a = $this->importer->analyze($import);

            return response()->json(['import_id' => $import->id, 'total' => $a['total'], 'ready' => $a['ready'], 'counts' => $a['counts'], 'unresolved' => $a['unresolved']], 201);
        }

        return redirect("/admin/registry/import/{$import->id}");
    }

    public function show(VoterImport $import)
    {
        $analysis = $import->status === 'uploaded' ? $this->importer->analyze($import) : null;

        return Inertia::render('admin/registry/Import', [
            'import' => $import->only(['id', 'file_name', 'source', 'kind', 'status', 'total_rows', 'imported', 'rejected', 'duplicates', 'processed_rows', 'created_at', 'error_report_path']) + ['dpo_confirmed_at' => $import->dpo_confirmed_at?->toIso8601String()],
            'analysis' => $analysis ? collect($analysis)->except('rows')->all() : null,
            'fields' => MasterlistImporter::FIELDS,
            'required' => MasterlistImporter::REQUIRED,
            'history' => [],
            'voterCount' => Voter::query()->whereNull('removed_at')->count(),
            'frozenAt' => Election::current()?->voter_list_frozen_at?->toIso8601String(),
            'dpo' => config('ehalalan.dpo_name'),
        ]);
    }

    public function mapping(Request $request, VoterImport $import)
    {
        $this->editable($import);
        $data = $request->validate(['mapping' => ['required', 'array'], 'mapping.*' => ['nullable', 'string', 'max:120']]);
        $import->update(['column_mapping' => array_intersect_key($data['mapping'], array_flip(MasterlistImporter::FIELDS)) + array_fill_keys(MasterlistImporter::FIELDS, null)]);

        return back();
    }

    public function resolve(Request $request, VoterImport $import)
    {
        $this->editable($import);
        $data = $request->validate([
            'row' => ['required', 'integer', 'min:1'],
            'action' => ['required', 'in:fix,skip,reset'],
            'values' => ['nullable', 'array'],
            'values.*' => ['nullable', 'string', 'max:190'],
        ]);
        $res = $import->resolutions ?? [];
        if ($data['action'] === 'reset') {
            unset($res[$data['row']]);
        } else {
            $res[$data['row']] = ['action' => $data['action'], 'values' => $data['values'] ?? []];
        }
        $import->update(['resolutions' => $res]);

        return back();
    }

    public function start(Request $request, VoterImport $import)
    {
        $request->validate(['dpo_confirmed' => ['accepted']], ['dpo_confirmed.accepted' => 'Confirm that the DPO approved releasing this masterlist.']);
        $this->importer->start($import, $request->user());

        return back()->with('success', $import->kind === 'refresh' ? 'Comparing with the current list. Differences will appear in Voter list corrections.' : 'Import started.');
    }

    public function progress(VoterImport $import)
    {
        return response()->json($import->fresh()->only(['status', 'total_rows', 'processed_rows', 'imported', 'rejected', 'duplicates']));
    }

    public function errors(VoterImport $import)
    {
        abort_unless($import->error_report_path && Storage::disk('local')->exists($import->error_report_path), 404);

        return Storage::disk('local')->download($import->error_report_path, "import-errors-{$import->id}.csv");
    }

    private function editable(VoterImport $import): void
    {
        if ($import->status !== 'uploaded') {
            throw new DomainError('invalid_state', 'This import has already started.', 409);
        }
    }
}
