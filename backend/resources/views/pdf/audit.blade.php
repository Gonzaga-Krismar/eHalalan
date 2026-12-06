<!doctype html>
<html><head><meta charset="utf-8">@include('pdf._style')</head>
<body>
<div class="head">
    <div class="brand"><span>e</span>HALALAN · Audit log export</div>
    <div class="muted">Exported {{ now()->format('M j, Y g:i A') }} · {{ $logs->count() }} entries · Filters: {{ collect($filters)->filter()->map(fn($v,$k)=>"$k=$v")->implode(', ') ?: 'none' }}</div>
</div>
<table>
    <thead><tr><th>Time</th><th>Who</th><th>Module</th><th>Action</th><th>Outcome</th></tr></thead>
    <tbody>
    @foreach ($logs as $l)
        <tr><td class="mono">{{ $l->created_at->format('Y-m-d H:i:s') }}</td><td>{{ $l->actor_label }}</td><td>{{ ucfirst($l->module) }}</td><td>{{ $l->action }}</td><td>{{ $l->outcome }}</td></tr>
    @endforeach
    </tbody>
</table>
<div class="foot">Entries cannot be edited or deleted.</div>
</body></html>
