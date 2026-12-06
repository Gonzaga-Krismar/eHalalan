<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Tally\Services\CanvassService;
use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\CanvassReport;
use App\Models\Election;
use App\Models\HandoverItem;
use App\Models\Incident;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use League\Csv\Writer;
use ZipArchive;

/** Archive and handover (A.22, FR-41, FR-43). */
class ArchiveController extends Controller
{
    public function index()
    {
        $election = Context::adminElection();

        return Inertia::render('admin/records/Archive', [
            'elections' => Election::query()->orderByDesc('start_at')->withCount(['canvassReports', 'participations'])->get()
                ->map(fn ($e) => [
                    'id' => $e->id, 'name' => $e->name, 'status' => $e->status->value, 'status_label' => $e->status->label(), 'is_mock' => $e->is_mock,
                    'start_at' => $e->start_at->toIso8601String(), 'certified_at' => $e->certified_at?->toIso8601String(),
                    'reports' => $e->canvass_reports_count, 'voted' => $e->participations_count,
                    'resolutions' => Announcement::query()->where('election_id', $e->id)->where('type', 'resolution')->count(),
                ]),
            'handover' => $election ? $election->handoverItems()->with('doer:id,full_name,title')->get()
                ->map(fn ($h) => ['id' => $h->id, 'item' => $h->item, 'done_at' => $h->done_at?->toIso8601String(), 'by' => $h->doer?->auditLabel()]) : [],
        ]);
    }

    public function archive(Election $election)
    {
        if ($election->status !== ElectionStatus::Certified) {
            throw new DomainError('invalid_state', 'Only certified elections can be archived.', 409);
        }
        $election->update(['status' => ElectionStatus::Archived, 'archived_at' => now()]);
        Audit::log("Archived election {$election->name}", 'records', $election);

        return back()->with('success', 'Election archived. It stays browsable read-only.');
    }

    public function toggle(Request $request, HandoverItem $item)
    {
        $item->update($item->done_at ? ['done_at' => null, 'done_by' => null] : ['done_at' => now(), 'done_by' => $request->user()->id]);
        Audit::log(($item->done_at ? 'Completed' : 'Reopened')." handover item: {$item->item}", 'records', $item);

        return back();
    }

    /** ZIP of canvass PDFs, results/turnout CSV, resolutions, cases, and the audit log export. */
    public function export(Election $election, CanvassService $canvass)
    {
        $dir = storage_path('app/private/exports');
        @mkdir($dir, 0775, true);
        $path = "$dir/handover-{$election->id}-".now()->format('YmdHis').'.zip';
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);

        foreach (CanvassReport::query()->where('election_id', $election->id)->whereIn('status', ['certified', 'for_proclamation', 'draft'])->get() as $r) {
            $zip->addFromString("canvass/canvass-v{$r->version}-{$r->status}.pdf", $canvass->pdf($r)->output());
            $csv = Writer::createFromString();
            $csv->insertOne(['position', 'candidate', 'party', 'electronic', 'paper', 'votes', 'status']);
            foreach ($r->totals['positions'] as $p) {
                foreach ($p['candidates'] as $c) {
                    $csv->insertOne([$p['title'], $c['full_name'], $c['party'], $c['electronic'], $c['paper'], $c['votes'], $c['status']]);
                }
                $csv->insertOne([$p['title'], 'Blank', '', '', '', $p['blank'], '']);
            }
            $zip->addFromString("canvass/results-v{$r->version}.csv", $csv->toString());
        }

        $csv = Writer::createFromString();
        $csv->insertOne(['type', 'title', 'status', 'published_at', 'url']);
        foreach (Announcement::query()->where('election_id', $election->id)->get() as $a) {
            $csv->insertOne([$a->type, $a->title, $a->status, $a->published_at, url('/announcements/'.$a->slug)]);
            if ($a->attachment_path && Storage::disk('local')->exists($a->attachment_path)) {
                $zip->addFromString('documents/'.basename($a->attachment_name ?? $a->attachment_path), Storage::disk('local')->get($a->attachment_path));
            }
        }
        $zip->addFromString('announcements.csv', $csv->toString());

        $csv = Writer::createFromString();
        $csv->insertOne(['filed_at', 'type', 'subject', 'status', 'resolution']);
        foreach (Incident::query()->where('election_id', $election->id)->get() as $i) {
            $csv->insertOne([$i->filed_at, $i->type, $i->subject, $i->status, $i->resolution]);
        }
        $zip->addFromString('cases-and-incidents.csv', $csv->toString());

        $csv = Writer::createFromString();
        $csv->insertOne(['time', 'who', 'module', 'action', 'outcome']);
        AuditLog::query()->orderBy('created_at')->chunk(2000, function ($rows) use ($csv) {
            foreach ($rows as $l) {
                $csv->insertOne([$l->created_at, $l->actor_label, $l->module, $l->action, $l->outcome]);
            }
        });
        $zip->addFromString('audit-log.csv', $csv->toString());
        $zip->addFromString('README.txt', "CMU eHalalan handover package\nElection: {$election->name}\nExported: ".now()->toDateTimeString()."\nContains no ballots and no voter personal data.\n");
        $zip->close();
        Audit::log("Exported handover package for {$election->name}", 'records', $election);

        return response()->download($path)->deleteFileAfterSend();
    }
}
