<?php

namespace Database\Seeders;

use App\Domain\Info\Services\CalendarRules;
use App\Models\Announcement;
use App\Models\CandidacyDocument;
use App\Models\Candidate;
use App\Models\CanvassReport;
use App\Models\Election;
use App\Models\ElectionPhase;
use App\Models\HandoverItem;
use App\Models\Party;
use App\Models\ScreeningCheck;
use App\Models\Setting;
use App\Models\User;
use App\Models\Voter;
use Database\Seeders\Support\Synthetic;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** HALALAN 2027 (mock) with the A.3 calendar, ~2,000 synthetic voters, parties, candidates and posts. */
class DemoElectionSeeder extends Seeder
{
    public function run(): void
    {
        $chief = User::query()->where('email', 'chief@ehalalan.test')->first();
        $elecom = User::query()->where('email', 'elecom@ehalalan.test')->first();
        $rep = User::query()->where('email', 'rep.cisc@ehalalan.test')->first();

        // Voters: the valid rows of the sample masterlist.
        $now = now();
        $voters = array_map(fn ($r) => [
            'student_id' => $r[0], 'full_name' => "{$r[2]} {$r[1]}", 'college' => $r[3], 'program' => $r[4],
            'year_level' => (int) $r[5], 'enrollment_status' => strtolower($r[6]), 'created_at' => $now, 'updated_at' => $now,
        ], Synthetic::masterlist(1982));
        foreach (array_chunk($voters, 500) as $chunk) {
            Voter::query()->upsert($chunk, ['student_id'], ['full_name', 'college', 'program', 'year_level', 'enrollment_status', 'updated_at']);
        }
        // About 60% activated (verified email + in-person approval); a few waiting for approval.
        foreach (Voter::query()->orderBy('student_id')->get() as $i => $v) {
            if ($i % 5 < 3 && $v->enrollment_status === 'enrolled') {
                $v->update(['email' => strtolower($v->student_id).'@student.cmu.test', 'email_verified_at' => $now, 'consent_at' => $now, 'activated_at' => $now, 'approved_by' => $rep->id]);
            } elseif ($i % 23 === 4) {
                $v->update(['email' => strtolower($v->student_id).'@student.cmu.test', 'email_verified_at' => $now, 'consent_at' => $now]);
            }
        }

        $election = Election::query()->create([
            'name' => 'HALALAN 2027',
            'scope' => 'university',
            'start_at' => '2027-04-29 08:00:00',
            'end_at' => '2027-04-29 17:00:00',
            'onsite_end_at' => '2027-04-29 17:30:00',
            'status' => 'draft',
            'is_mock' => true,
            'voter_list_frozen_at' => '2027-04-22 00:00:00',
        ]);
        Setting::put('current_election_id', $election->id);

        $phases = [
            'election_period' => ['2027-04-01 00:00', '2027-05-05 23:59'],
            'filing' => ['2027-04-01 08:00', '2027-04-07 23:59'],
            'screening' => ['2027-04-08 08:00', '2027-04-09 17:00'],
            'campaign' => ['2027-04-10 00:00', '2027-04-28 23:59'],
            'voter_list_freeze' => ['2027-04-22 00:00', null],
            'miting_de_avance' => ['2027-04-26 15:00', '2027-04-26 21:00'],
            'voting' => ['2027-04-29 08:00', '2027-04-29 17:00'],
            'proclamation' => ['2027-04-29 18:00', '2027-05-03 17:00'],
            'complaints' => ['2027-04-29 18:00', '2027-05-04 17:00'],
        ];
        $i = 0;
        foreach ($phases as $key => [$s, $e]) {
            ElectionPhase::query()->create(['election_id' => $election->id, 'phase' => $key, 'starts_at' => $s, 'ends_at' => $e, 'rule_ref' => CalendarRules::REFS[$key], 'sort_order' => $i++]);
        }
        foreach (HandoverItem::DEFAULT_ITEMS as $n => $item) {
            $election->handoverItems()->create(['item' => $item, 'sort_order' => $n]);
        }

        $exec = [['President', 1], ['Vice-President', 1], ['General Secretary', 1], ['Treasurer', 1], ['Auditor', 1], ['Public Relations Officer', 1], ['Councilor-at-Large', 3]];
        $positions = [];
        foreach ($exec as $n => [$title, $seats]) {
            $positions[$title] = $election->positions()->create(['title' => $title, 'seats' => $seats, 'sort_order' => $n]);
        }
        foreach (Synthetic::COLLEGES as $n => [$code]) {
            $positions["College Councilor $code"] = $election->positions()->create(['title' => 'College Councilor', 'seats' => 2, 'college' => $code, 'sort_order' => 100 + $n]);
        }

        $parties = [
            Party::query()->create(['name' => 'Lakas Estudyante', 'acronym' => 'LEST', 'platform' => 'Student welfare first: transparent fees, better study spaces, and a student help desk in every college.']),
            Party::query()->create(['name' => 'Bukas Kampus Alliance', 'acronym' => 'BUKAS', 'platform' => 'An open campus: published council budgets, open meetings, and a faster grievance process.']),
            Party::query()->create(['name' => 'Sulong CMU', 'acronym' => 'SULONG', 'platform' => 'Forward together: internet access in dorms, safer night transport, and wellness programs.']),
        ];
        User::query()->where('email', 'party@ehalalan.test')->update(['party_id' => $parties[0]->id]);

        // Candidates: [position key, party index or null, status]
        $plan = [
            ['President', 0, 'qualified'], ['President', 1, 'qualified'], ['President', null, 'rejected'],
            ['Vice-President', 0, 'qualified'], ['Vice-President', 2, 'qualified'],
            ['General Secretary', 1, 'qualified'], ['General Secretary', 2, 'qualified'],
            ['Treasurer', 0, 'qualified'], ['Treasurer', 1, 'qualified'],
            ['Auditor', 2, 'qualified'], ['Auditor', null, 'qualified'],
            ['Public Relations Officer', 0, 'qualified'], ['Public Relations Officer', 1, 'needs_correction'],
            ['Councilor-at-Large', 0, 'qualified'], ['Councilor-at-Large', 1, 'qualified'], ['Councilor-at-Large', 2, 'qualified'], ['Councilor-at-Large', null, 'qualified'], ['Councilor-at-Large', 0, 'in_review'],
            ['College Councilor CISC', 0, 'qualified'], ['College Councilor CISC', 1, 'qualified'], ['College Councilor CISC', 2, 'qualified'],
            ['College Councilor CAS', 0, 'qualified'], ['College Councilor CAS', 1, 'qualified'],
            ['College Councilor CBM', 2, 'pending'], ['College Councilor COE', 1, 'qualified'], ['College Councilor COE', 0, 'qualified'],
        ];
        $qualifiedByPosition = collect($plan)
            ->filter(fn (array $candidate) => $candidate[2] === 'qualified')
            ->countBy(fn (array $candidate) => $candidate[0]);
        foreach ($positions as $positionName => $position) {
            if (! $position->college) {
                continue;
            }
            while (($qualifiedByPosition->get($positionName, 0)) < 2) {
                $plan[] = [$positionName, $qualifiedByPosition->get($positionName, 0) % count($parties), 'qualified'];
                $qualifiedByPosition->put($positionName, $qualifiedByPosition->get($positionName, 0) + 1);
            }
        }
        $used = [];
        $pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
        foreach ($plan as $n => [$posKey, $partyIdx, $status]) {
            $position = $positions[$posKey];
            $voter = Voter::query()->whereNotIn('student_id', $used)->where('year_level', '>=', 2)->where('enrollment_status', 'enrolled')
                ->when($position->college, fn ($q) => $q->where('college', $position->college))->orderBy('student_id')->skip($n * 7)->first()
                ?? Voter::query()->whereNotIn('student_id', $used)->when($position->college, fn ($q) => $q->where('college', $position->college))->first();
            $used[] = $voter->student_id;
            $c = Candidate::query()->create([
                'election_id' => $election->id, 'position_id' => $position->id, 'party_id' => $partyIdx === null ? null : $parties[$partyIdx]->id,
                'student_id' => $voter->student_id, 'full_name' => $voter->full_name, 'status' => $status,
                'platform' => "I will work for {$voter->collegeRecord->name} students: clear communication from the council, regular open forums, and follow-through on every promise. My three priorities are student services, transparency, and campus safety.",
                'submitted_at' => Carbon::parse('2027-04-0'.(($n % 6) + 1).' 10:00'),
                'reviewed_by' => in_array($status, ['qualified', 'rejected', 'needs_correction']) ? $elecom->id : null,
                'reviewed_at' => in_array($status, ['qualified', 'rejected', 'needs_correction']) ? '2027-04-08 15:00' : null,
                'reviewer_remarks' => match ($status) {
                    'rejected' => 'Not qualified: GWA below the 2.00 rule (Art. IV §3).',
                    'needs_correction' => 'Upload a clearer copy of your certified grades and the Good Moral certificate.',
                    default => null,
                },
                'correction_deadline' => $status === 'needs_correction' ? '2027-04-09 17:00' : null,
            ]);
            foreach (config('ehalalan.required_documents') as $doc) {
                $path = "candidacy/{$c->id}/".Str::random(20).'.pdf';
                Storage::disk('local')->put($path, $pdf);
                CandidacyDocument::query()->create(['candidate_id' => $c->id, 'doc_type' => $doc, 'file_path' => $path, 'original_name' => "$doc.pdf", 'mime' => 'application/pdf', 'size' => strlen($pdf)]);
            }
            foreach (array_keys(ScreeningCheck::RULES) as $k => $rule) {
                if ($status === 'qualified' || ($status === 'in_review' && $k < 4)) {
                    ScreeningCheck::query()->create(['candidate_id' => $c->id, 'rule_key' => $rule, 'passed' => true, 'checked_by' => $elecom->id, 'checked_at' => '2027-04-08 14:00']);
                }
            }
        }

        $posts = [
            ['announcement', 'Official list of qualified candidates', 'published', '2027-04-09 18:00', null],
            ['announcement', 'Approved campaign posting areas', 'published', '2027-04-10 09:00', null],
            ['resolution', 'Resolution 4: online voting guidelines', 'draft', null, null],
            ['meeting_notice', "Candidates' meeting, Apr 14", 'scheduled', '2027-04-10 08:00', '2027-04-14 16:00'],
            ['guideline', 'How to vote online and on-site', 'published', '2027-04-02 09:00', null],
        ];
        foreach ($posts as [$type, $title, $status, $at, $meeting]) {
            Announcement::query()->create([
                'election_id' => $election->id, 'type' => $type, 'title' => $title, 'slug' => Str::slug($title).'-'.Str::lower(Str::random(4)),
                'body' => "<p>{$title}. This is a synthetic post for the HALALAN 2027 mock election.</p><p>For questions, visit the ELECOM office or message the official page.</p>",
                'status' => $status, 'published_at' => $status === 'published' ? $at : null, 'publish_at' => $status === 'scheduled' ? $at : null,
                'meeting_at' => $meeting, 'author_id' => $elecom->id,
                'facebook_caption' => "{$title}. Read the full post on eHALALAN, the official source for HALALAN 2027.",
            ]);
        }

        // A past election kept read-only in the archive (FR-41, FR-43). Totals were imported from the 2026 canvass.
        $past = Election::query()->create([
            'name' => 'HALALAN 2026', 'scope' => 'university', 'start_at' => '2026-04-28 08:00', 'end_at' => '2026-04-28 17:00',
            'status' => 'archived', 'certified_at' => '2026-04-29 10:00', 'results_published_at' => '2026-04-29 10:00', 'archived_at' => '2026-06-01 09:00', 'certified_by' => $chief->id,
        ]);
        CanvassReport::query()->create([
            'election_id' => $past->id, 'version' => 1, 'generated_at' => '2026-04-28 18:00', 'status' => 'certified', 'reconciled' => true,
            'eligible_count' => 14650, 'receipts_count' => 9917, 'ballots_count' => 9917, 'participation_count' => 9917,
            'certified_by' => $chief->id, 'certified_at' => '2026-04-29 10:00', 'prepared_by' => $elecom->id,
            'totals' => ['turnout' => ['eligible' => 14650, 'voted' => 9917, 'pct' => 67.7, 'online' => 7120, 'onsite' => 2797, 'by_college' => []], 'positions' => []],
        ]);
        foreach (HandoverItem::DEFAULT_ITEMS as $n => $item) {
            $past->handoverItems()->create(['item' => $item, 'sort_order' => $n, 'done_at' => '2026-06-01 09:00', 'done_by' => $chief->id]);
        }
    }
}
