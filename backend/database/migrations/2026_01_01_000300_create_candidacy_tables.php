<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('parties', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name')->unique();
            $table->string('acronym', 20)->nullable();
            $table->string('logo_path')->nullable();
            $table->text('platform')->nullable();
            $table->string('status', 20)->default('active');
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreign('party_id')->references('id')->on('parties')->nullOnDelete();
        });

        Schema::create('candidates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('position_id')->constrained();
            $table->foreignUuid('party_id')->nullable()->constrained()->nullOnDelete();
            $table->string('student_id', 20);
            $table->string('full_name');
            $table->string('photo_path')->nullable();
            $table->string('photo_status', 20)->nullable(); // pending|approved|rejected
            $table->text('platform')->nullable(); // plan of action
            $table->string('status', 20)->default('draft')->index();
            $table->dateTime('submitted_at')->nullable();
            $table->dateTime('correction_deadline')->nullable();
            $table->text('reviewer_remarks')->nullable();
            $table->uuid('reviewed_by')->nullable();
            $table->dateTime('reviewed_at')->nullable();
            $table->timestamps();

            $table->foreign('student_id')->references('student_id')->on('voters')->cascadeOnUpdate();
            $table->foreign('reviewed_by')->references('id')->on('users')->nullOnDelete();
            $table->unique(['election_id', 'student_id']); // one application per student per election
            $table->index(['election_id', 'position_id', 'status']);
        });

        Schema::create('candidacy_documents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('candidate_id')->constrained()->cascadeOnDelete();
            $table->string('doc_type', 40);
            $table->string('file_path');
            $table->string('original_name');
            $table->string('mime', 100);
            $table->unsignedInteger('size');
            $table->string('status', 20)->default('submitted');
            $table->timestamps();
            $table->unique(['candidate_id', 'doc_type']);
        });

        Schema::create('screening_checks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('candidate_id')->constrained()->cascadeOnDelete();
            $table->string('rule_key', 40);
            $table->boolean('passed')->default(false);
            $table->foreignUuid('checked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('checked_at')->nullable();
            $table->unique(['candidate_id', 'rule_key']);
        });

        Schema::create('campaign_materials', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('candidate_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignUuid('party_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('file_path');
            $table->string('mime', 100)->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('reviewed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_materials');
        Schema::dropIfExists('screening_checks');
        Schema::dropIfExists('candidacy_documents');
        Schema::dropIfExists('candidates');
        Schema::table('users', fn (Blueprint $t) => $t->dropForeign(['party_id']));
        Schema::dropIfExists('parties');
    }
};
