<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Who voted (never what). UNIQUE(election_id, student_id) is the database-level one-vote guarantee.
        Schema::create('voter_participations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained();
            $table->string('student_id', 20);
            $table->string('channel', 10); // online|onsite
            $table->dateTime('voted_at');
            $table->unique(['election_id', 'student_id']);
            $table->index(['election_id', 'channel']);
            $table->foreign('student_id')->references('student_id')->on('voters')->cascadeOnUpdate();
        });

        Schema::create('vote_receipts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('participation_id')->unique()->constrained('voter_participations');
            $table->string('receipt_code', 16)->unique();
            $table->dateTime('created_at');
        });

        // Anonymous ballots. SECRECY: never add a column that identifies the voter, the participation,
        // the device, the IP, or an exact timestamp. tests/Feature/Voting/BallotSecrecyTest guards this.
        Schema::create('ballots', function (Blueprint $table) {
            $table->uuid('id')->primary(); // random v4, never time-ordered
            $table->foreignUuid('election_id')->constrained();
            $table->string('college', 20)->nullable(); // ballot style
            $table->dateTime('submitted_at');          // rounded down to the day (DECISIONS D-12)
            $table->index(['election_id', 'college']);
        });

        Schema::create('ballot_selections', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('ballot_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('position_id')->constrained();
            $table->foreignUuid('candidate_id')->nullable()->constrained(); // null = left blank
            $table->index(['position_id', 'candidate_id']);
        });

        Schema::create('submission_tokens', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained();
            $table->string('student_id', 20);
            $table->string('key_hash', 64)->unique();
            $table->foreignUuid('receipt_id')->nullable()->constrained('vote_receipts');
            $table->dateTime('created_at');
        });

        Schema::create('login_codes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('owner_type', 10); // voter|staff
            $table->string('owner_id', 36);
            $table->string('purpose', 20);    // activation|login|onsite_voting|staff_2fa
            $table->string('code_hash', 64);
            $table->string('code_hint', 3)->nullable(); // last 3 digits, on-site codes only ("••• 116")
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->dateTime('expires_at');
            $table->dateTime('used_at')->nullable();
            $table->foreignUuid('election_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignUuid('issued_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 12)->default('waiting'); // waiting|used|expired|cancelled
            $table->timestamps();
            $table->index(['owner_type', 'owner_id', 'purpose', 'status']);
            $table->index(['issued_by', 'created_at']);
        });

        Schema::create('voting_control_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('action', 20);
            $table->text('reason');
            $table->foreignUuid('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_label')->nullable();
            $table->json('meta')->nullable();
            $table->dateTime('created_at');
            $table->index(['election_id', 'created_at']);
        });

        Schema::create('kiosk_devices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('college', 20);
            $table->string('token_hash', 64)->unique();
            $table->foreignUuid('registered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('paired_at')->nullable();
            $table->dateTime('last_seen_at')->nullable();
            $table->dateTime('revoked_at')->nullable();
            $table->timestamps();
            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kiosk_devices');
        Schema::dropIfExists('voting_control_events');
        Schema::dropIfExists('login_codes');
        Schema::dropIfExists('submission_tokens');
        Schema::dropIfExists('ballot_selections');
        Schema::dropIfExists('ballots');
        Schema::dropIfExists('vote_receipts');
        Schema::dropIfExists('voter_participations');
    }
};
