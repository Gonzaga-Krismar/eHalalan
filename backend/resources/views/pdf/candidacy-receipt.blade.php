<!doctype html>
<html><head><meta charset="utf-8">@include('pdf._style')</head>
<body>
<div class="head">
    <div class="brand"><span>e</span>HALALAN · Candidacy application receipt</div>
    <h1>{{ $c->full_name }}</h1>
    <div class="muted">{{ $c->election->name }} · Reference <span class="mono">{{ strtoupper(substr($c->id, 0, 8)) }}</span></div>
</div>
<table>
    <tr><th>Student ID</th><td class="mono">{{ $c->student_id }}</td></tr>
    <tr><th>Position</th><td>{{ $c->position->title }}</td></tr>
    <tr><th>Running as</th><td>{{ $c->party?->name ?? 'Independent' }}</td></tr>
    <tr><th>Submitted</th><td>{{ $c->submitted_at?->format('M j, Y g:i A') }}</td></tr>
    <tr><th>Status</th><td>{{ $c->status->label() }}</td></tr>
</table>
<h2>Documents received</h2>
<table>
    <thead><tr><th>Document</th><th>File</th><th class="num">Size</th></tr></thead>
    @foreach ($c->documents as $d)
        <tr><td>{{ $types[$d->doc_type] ?? $d->doc_type }}</td><td>{{ $d->original_name }}</td><td class="num">{{ number_format($d->size / 1024) }} KB</td></tr>
    @endforeach
</table>
<p class="muted">This receipt confirms ELECOM received your application. It does not mean you are qualified.</p>
</body></html>
