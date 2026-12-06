<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use League\Csv\Writer;

/** Read-only audit log (A.20, FR-38). Table 2.6 #13. */
class AuditController extends Controller
{
    public function index(Request $request)
    {
        $logs = $this->query($request)->paginate(50)->withQueryString();

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json($logs);
        }

        return Inertia::render('admin/records/AuditLog', [
            'logs' => $logs,
            'filters' => $request->only(['module', 'outcome', 'from', 'to', 'q', 'sort']),
        ]);
    }

    public function export(Request $request)
    {
        $logs = $this->query($request)->limit(20000)->get();
        Audit::log('Exported audit log ('.$logs->count().' entries)', 'records');
        $name = 'audit-log-'.now()->format('Ymd-His');

        if ($request->query('format') === 'pdf') {
            return Pdf::loadView('pdf.audit', ['logs' => $logs->take(2000), 'filters' => $request->only(['module', 'outcome', 'from', 'to', 'q'])])
                ->setPaper('a4', 'landscape')->download("$name.pdf");
        }
        $csv = Writer::createFromString();
        $csv->insertOne(['time', 'who', 'actor_type', 'module', 'action', 'outcome', 'entity_type', 'entity_id']);
        foreach ($logs as $l) {
            $csv->insertOne([$l->created_at->toIso8601String(), $l->actor_label, $l->actor_type, $l->module, $l->action, $l->outcome, $l->entity_type, $l->entity_id]);
        }

        return response($csv->toString(), 200, ['Content-Type' => 'text/csv', 'Content-Disposition' => "attachment; filename=\"$name.csv\""]);
    }

    private function query(Request $request)
    {
        $data = $request->validate([
            'module' => ['nullable', 'in:info,candidacy,registry,voting,tally,records,auth,system'],
            'outcome' => ['nullable', 'in:success,rejected,failed'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:asc,desc'],
        ]);

        return AuditLog::query()
            ->when($data['module'] ?? null, fn ($q, $m) => $q->where('module', $m))
            ->when($data['outcome'] ?? null, fn ($q, $o) => $q->where('outcome', $o))
            ->when($data['from'] ?? null, fn ($q, $d) => $q->where('created_at', '>=', $d))
            ->when($data['to'] ?? null, fn ($q, $d) => $q->where('created_at', '<=', Carbon::parse($d)->endOfDay()))
            ->when($data['q'] ?? null, fn ($q, $s) => $q->where(fn ($q) => $q->where('actor_label', 'like', "%$s%")->orWhere('action', 'like', "%$s%")))
            ->orderBy('created_at', ($data['sort'] ?? 'desc') === 'asc' ? 'asc' : 'desc')
            ->select(['id', 'created_at', 'actor_type', 'actor_label', 'module', 'action', 'outcome', 'entity_type', 'entity_id']);
    }
}
