<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('announcements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 20)->index(); // announcement|resolution|meeting_notice|guideline|document
            $table->string('title');
            $table->string('slug')->unique();
            $table->longText('body')->nullable();
            $table->string('attachment_path')->nullable();
            $table->string('attachment_name')->nullable();
            $table->string('status', 20)->default('draft')->index(); // draft|scheduled|published|archived
            $table->dateTime('publish_at')->nullable();
            $table->dateTime('published_at')->nullable()->index();
            $table->dateTime('meeting_at')->nullable();
            $table->text('facebook_caption')->nullable();
            $table->foreignUuid('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('canvass_reports', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->dateTime('generated_at');
            $table->json('totals');
            $table->unsignedInteger('eligible_count')->default(0);
            $table->unsignedInteger('receipts_count')->default(0);
            $table->unsignedInteger('ballots_count')->default(0);
            $table->unsignedInteger('participation_count')->default(0);
            $table->boolean('reconciled')->default(false);
            $table->string('status', 20)->default('draft'); // draft|for_proclamation|certified|superseded
            $table->foreignUuid('prepared_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('certified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('certified_at')->nullable();
            $table->string('pdf_path')->nullable();
            $table->timestamps();
            $table->index(['election_id', 'status']);
        });

        Schema::create('paper_tallies', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('polling_place', 20);
            $table->foreignUuid('position_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('candidate_id')->nullable()->constrained()->cascadeOnDelete(); // null = blank
            $table->unsignedInteger('votes');
            $table->foreignUuid('encoded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('verified_at')->nullable();
            $table->timestamps();
            $table->foreign('polling_place')->references('code')->on('colleges')->cascadeOnUpdate();
        });

        Schema::create('tie_resolutions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('position_id')->constrained()->cascadeOnDelete();
            $table->json('candidate_ids');
            $table->json('winner_ids');
            $table->string('method', 60);
            $table->text('notes')->nullable();
            $table->foreignUuid('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tie_resolutions');
        Schema::dropIfExists('paper_tallies');
        Schema::dropIfExists('canvass_reports');
        Schema::dropIfExists('announcements');
    }
};
