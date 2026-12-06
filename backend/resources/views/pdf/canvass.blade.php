<!doctype html>
<html><head><meta charset="utf-8">@include('pdf._style')</head>
<body>
@php($t = $report->totals)
<div class="head">
    <div class="brand"><span>e</span>HALALAN · ELECOM, CMU Supreme Student Council</div>
    <h1>Canvass report · {{ $report->election->name }}</h1>
    <div class="muted">Version {{ $report->version }} · Status: {{ str_replace('_', ' ', ucfirst($report->status)) }} · Generated {{ $report->generated_at->format('M j, Y g:i A') }}</div>
</div>

<table>
    <tr>
        <td>Receipts <b class="mono">{{ number_format($report->receipts_count) }}</b></td>
        <td>Ballots <b class="mono">{{ number_format($report->ballots_count) }}</b></td>
        <td>Participations <b class="mono">{{ number_format($report->participation_count) }}</b></td>
        <td>Turnout <b class="mono">{{ number_format($t['turnout']['voted']) }} of {{ number_format($t['turnout']['eligible']) }} ({{ $t['turnout']['pct'] }}%)</b></td>
        <td><span class="pill {{ $report->reconciled ? 'ok' : 'bad' }}">{{ $report->reconciled ? 'Reconciled' : 'MISMATCH — results held' }}</span></td>
    </tr>
</table>

@foreach ($t['positions'] as $p)
    <h2>{{ $p['title'] }} @if($p['college']) ({{ $p['college'] }}) @endif <span class="muted">· {{ $p['seats'] }} {{ $p['seats'] > 1 ? 'seats' : 'seat' }}</span></h2>
    <table>
        <thead><tr><th>Candidate</th><th>Party</th><th class="num">Electronic</th><th class="num">Paper</th><th class="num">Votes</th><th>Result</th></tr></thead>
        <tbody>
        @foreach ($p['candidates'] as $c)
            <tr>
                <td>{{ $c['full_name'] }}</td>
                <td>{{ $c['party'] }}</td>
                <td class="num">{{ number_format($c['electronic']) }}</td>
                <td class="num">{{ number_format($c['paper']) }}</td>
                <td class="num"><b>{{ number_format($c['votes']) }}</b></td>
                <td>
                    @if($c['status'] === 'winner')<span class="pill ok">Highest</span>@endif
                    @if($c['status'] === 'tie')<span class="pill warn">Tie · ELECOM decides</span>@endif
                </td>
            </tr>
        @endforeach
        <tr><td class="muted">Blank</td><td></td><td></td><td></td><td class="num muted">{{ number_format($p['blank']) }}</td><td></td></tr>
        </tbody>
    </table>
    @if($p['tie'] && $p['tie']['resolved'])
        <div class="muted">Tie resolved by {{ $p['tie']['method'] }}. {{ $p['tie']['notes'] }}</div>
    @endif
@endforeach

<table class="sign">
    <tr>
        <td><div class="line">Prepared by: {{ $report->preparer?->full_name }}<br><span class="muted">{{ $report->preparer?->auditLabel() }}</span></div></td>
        <td><div class="line">Reviewed by: {{ $report->reviewer?->full_name ?? '—' }}<br><span class="muted">{{ $report->reviewer?->auditLabel() }}</span></div></td>
        <td><div class="line">Certified by: {{ $report->certifier?->full_name ?? '—' }}<br><span class="muted">{{ $report->certified_at?->format('M j, Y g:i A') }}</span></div></td>
    </tr>
</table>
<div class="foot">Watcher copy. Computed from anonymous ballots; contains no voter identities. Generated {{ now()->format('M j, Y g:i A') }}.</div>
</body></html>
