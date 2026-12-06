<?php

namespace App\Domain\Candidacy\Services;

use App\Domain\Shared\Enums\CandidateStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\CampaignMaterial;
use App\Models\CandidacyDocument;
use App\Models\Candidate;
use App\Models\Election;
use App\Models\Party;
use App\Models\User;
use App\Models\Voter;
use App\Notifications\PlainNotice;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/** Filing of candidacy (FR-06..FR-08). Documents live on the private disk; photos and materials go public only after approval. */
class CandidacyService
{
    public function filingOpen(Election $election): bool
    {
        return (bool) $election->phases()->where('phase', 'filing')->first()?->isActive();
    }

    public function eligiblePositions(Election $election, Voter $voter): Collection
    {
        return $election->positions()->where(fn ($q) => $q->whereNull('college')->orWhere('college', $voter->college))->get();
    }

    /** @param array<string, UploadedFile> $documents doc_type => file */
    public function file(Voter $voter, Election $election, array $data, array $documents): Candidate
    {
        $election->assertBallotUnlocked();
        if (! $this->filingOpen($election)) {
            throw new DomainError('filing_closed', 'Filing of candidacy is closed.', 403);
        }
        if (! $voter->isEligible()) {
            throw new DomainError('not_eligible', 'Only students on the approved voter list can file.', 403);
        }
        $existing = Candidate::query()->where(['election_id' => $election->id, 'student_id' => $voter->student_id])->first();
        if ($existing && $existing->status !== CandidateStatus::Withdrawn) {
            throw new DomainError('already_filed', 'You already have an application for this election.', 409);
        }
        $position = $this->eligiblePositions($election, $voter)->firstWhere('id', $data['position_id']);
        if (! $position) {
            throw new DomainError('invalid_position', 'You can only run for university positions or positions in your own college.', 422);
        }
        $data['party_id'] ??= null;
        $party = $data['party_id'] ? Party::query()->where('status', 'active')->find($data['party_id']) : null;
        if ($data['party_id'] && ! $party) {
            throw new DomainError('invalid_party', 'Choose an accredited party, or run as Independent.', 422);
        }

        $stored = [];
        try {
            return DB::transaction(function () use ($voter, $election, $position, $party, $data, $documents, $existing, &$stored) {
                $candidate = $existing ?? new Candidate(['election_id' => $election->id, 'student_id' => $voter->student_id]);
                $candidate->fill([
                    'position_id' => $position->id,
                    'party_id' => $party?->id,
                    'full_name' => $voter->full_name,
                    'platform' => $data['platform'] ?? null,
                    'status' => CandidateStatus::Pending,
                    'submitted_at' => now(),
                    'reviewer_remarks' => null,
                    'correction_deadline' => null,
                ])->save();
                $candidate->documents()->delete();
                foreach ($documents as $type => $file) {
                    $stored[] = $this->storeDocument($candidate, $type, $file);
                }
                Audit::log("Filed candidacy for {$position->title}", 'candidacy', $candidate, 'success', [], $voter);

                return $candidate;
            });
        } catch (DomainError $e) {
            $this->cleanup($stored);
            throw $e;
        } catch (Throwable $e) {
            $this->cleanup($stored);
            report($e);
            throw new DomainError('storage_unavailable', 'We could not save your files right now. Nothing was submitted. Please try again later.', 503);
        }
    }

    /** Corrections after a deficiency notice: replace the listed documents and send back for review. */
    public function resubmit(Candidate $candidate, array $documents, ?string $platform): Candidate
    {
        $candidate->election->assertBallotUnlocked();
        if ($candidate->status !== CandidateStatus::NeedsCorrection) {
            throw new DomainError('invalid_state', 'This application is not waiting for corrections.', 409);
        }
        if ($candidate->correction_deadline?->isPast()) {
            throw new DomainError('deadline_passed', 'The correction deadline has passed.', 403);
        }
        $stored = [];
        try {
            DB::transaction(function () use ($candidate, $documents, $platform, &$stored) {
                foreach ($documents as $type => $file) {
                    $candidate->documents()->where('doc_type', $type)->delete();
                    $stored[] = $this->storeDocument($candidate, $type, $file);
                }
                $candidate->update(['status' => CandidateStatus::Pending, 'platform' => $platform ?? $candidate->platform, 'submitted_at' => now()]);
                Audit::log('Resubmitted candidacy corrections', 'candidacy', $candidate);
            });
        } catch (Throwable $e) {
            $this->cleanup($stored);
            report($e);
            throw new DomainError('storage_unavailable', 'We could not save your files right now. Please try again later.', 503);
        }

        return $candidate->fresh();
    }

    public function withdraw(Candidate $candidate): void
    {
        $candidate->election->assertBallotUnlocked();
        if (in_array($candidate->status, [CandidateStatus::Withdrawn, CandidateStatus::Rejected], true)) {
            throw new DomainError('invalid_state', 'This application cannot be withdrawn.', 409);
        }
        $candidate->update(['status' => CandidateStatus::Withdrawn]);
        Audit::log('Withdrew candidacy', 'candidacy', $candidate);
        Cache::increment('public_cache_version');
    }

    public function uploadPhoto(Candidate $candidate, UploadedFile $file): void
    {
        $candidate->election->assertBallotUnlocked();
        $path = $this->put("photos/{$candidate->id}", $file);
        $candidate->update(['photo_path' => $path, 'photo_status' => 'pending']);
        Audit::log('Uploaded candidate photo for approval', 'candidacy', $candidate);
    }

    public function uploadMaterial(?Candidate $candidate, ?Party $party, string $title, UploadedFile $file): CampaignMaterial
    {
        $candidate?->election->assertBallotUnlocked();
        $owner = $candidate ? "candidate-{$candidate->id}" : "party-{$party->id}";
        $material = CampaignMaterial::query()->create([
            'candidate_id' => $candidate?->id,
            'party_id' => $party?->id,
            'title' => $title,
            'file_path' => $this->put("materials/{$owner}", $file),
            'mime' => $file->getMimeType(),
            'status' => 'pending',
        ]);
        Audit::log("Uploaded campaign material \"{$title}\" for approval", 'candidacy', $material);

        return $material;
    }

    /** Approving copies the file from the private disk to the public disk (FR-12). */
    public function reviewMaterial(CampaignMaterial $material, bool $approve, User $by): void
    {
        if ($approve) {
            Storage::disk('public')->put($material->file_path, Storage::disk('local')->get($material->file_path));
        }
        $material->update(['status' => $approve ? 'approved' : 'rejected', 'reviewed_by' => $by->id, 'reviewed_at' => now()]);
        Audit::log(($approve ? 'Approved' : 'Rejected')." campaign material \"{$material->title}\"", 'candidacy', $material);
        Cache::increment('public_cache_version');
    }

    public function reviewPhoto(Candidate $candidate, bool $approve, User $by): void
    {
        $candidate->election->assertBallotUnlocked();
        if ($approve && $candidate->photo_path) {
            Storage::disk('public')->put($candidate->photo_path, Storage::disk('local')->get($candidate->photo_path));
        }
        $candidate->update(['photo_status' => $approve ? 'approved' : 'rejected']);
        Audit::log(($approve ? 'Approved' : 'Rejected').' candidate photo', 'candidacy', $candidate);
        Cache::increment('public_cache_version');
    }

    private function storeDocument(Candidate $candidate, string $type, UploadedFile $file): string
    {
        $path = $this->put("candidacy/{$candidate->id}", $file);
        CandidacyDocument::query()->create([
            'candidate_id' => $candidate->id,
            'doc_type' => $type,
            'file_path' => $path,
            'original_name' => mb_substr($file->getClientOriginalName(), 0, 200),
            'mime' => (string) $file->getMimeType(),
            'size' => (int) $file->getSize(),
        ]);

        return $path;
    }

    private function put(string $dir, UploadedFile $file): string
    {
        $path = Storage::disk('local')->putFile($dir, $file);
        if (! $path) {
            throw new \RuntimeException('Storage write failed');
        }

        return $path;
    }

    private function cleanup(array $paths): void
    {
        try {
            Storage::disk('local')->delete($paths);
        } catch (Throwable) {
            // storage is down; orphaned files are harmless and private
        }
    }

    public function notify(Candidate $candidate, string $subject, array $lines): void
    {
        $candidate->voter?->email && $candidate->voter->notify(new PlainNotice($subject, $lines, 'View my application', url('/candidacy')));
    }
}
