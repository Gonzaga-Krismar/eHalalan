<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\CampaignMaterial;
use App\Models\CandidacyDocument;
use App\Models\Candidate;
use App\Models\VoterCorrection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/** Private files are served only through short-lived signed URLs (≤ 10 min) to authorized staff. */
class FileController extends Controller
{
    public const KINDS = [
        'document' => [CandidacyDocument::class, 'file_path', 'candidacy.screen'],
        'material' => [CampaignMaterial::class, 'file_path', 'candidacy.materials'],
        'photo' => [Candidate::class, 'photo_path', 'candidacy.materials'],
        'correction' => [VoterCorrection::class, 'evidence_path', 'registry.corrections'],
    ];

    public static function url(string $kind, string $id): string
    {
        return URL::temporarySignedRoute('admin.file', now()->addMinutes(10), ['kind' => $kind, 'id' => $id]);
    }

    public function show(Request $request, string $kind, string $id)
    {
        [$model, $column, $permission] = self::KINDS[$kind] ?? abort(404);
        abort_unless($request->user()->can($permission), 403);
        $record = $model::query()->findOrFail($id);
        $path = $record->{$column} ?? abort(404);
        Audit::log("Viewed {$kind} file", 'records', $record);

        return Storage::disk('local')->response($path, null, ['Content-Disposition' => 'inline', 'Cache-Control' => 'no-store']);
    }
}
