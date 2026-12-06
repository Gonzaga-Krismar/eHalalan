<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('voter_imports', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('file_name');
            $table->string('stored_path')->nullable();     // encrypted original on the private disk
            $table->string('source')->nullable();          // e.g. University Registrar
            $table->string('kind', 20)->default('initial'); // initial|refresh
            $table->uuid('uploaded_by')->nullable();
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('imported')->default(0);
            $table->unsignedInteger('rejected')->default(0);
            $table->unsignedInteger('duplicates')->default(0);
            $table->unsignedInteger('processed_rows')->default(0);
            $table->json('column_mapping')->nullable();
            $table->json('resolutions')->nullable(); // row number => fix|skip
            $table->string('status', 20)->default('uploaded'); // uploaded|processing|completed|failed
            $table->string('error_report_path')->nullable();
            $table->dateTime('dpo_confirmed_at')->nullable();
            $table->dateTime('purge_after')->nullable();
            $table->timestamps();
            $table->foreign('uploaded_by')->references('id')->on('users')->nullOnDelete();
        });

        Schema::create('voters', function (Blueprint $table) {
            $table->string('student_id', 20)->primary();
            $table->string('full_name');
            $table->string('college', 20)->index();
            $table->string('program')->nullable();
            $table->unsignedTinyInteger('year_level')->nullable();
            $table->string('enrollment_status', 30)->default('enrolled');
            $table->string('email')->nullable()->unique();
            $table->dateTime('email_verified_at')->nullable();
            $table->dateTime('activated_at')->nullable()->index();
            $table->uuid('approved_by')->nullable();
            $table->dateTime('activation_rejected_at')->nullable();
            $table->dateTime('consent_at')->nullable();
            $table->uuid('import_id')->nullable()->index();
            $table->dateTime('removed_at')->nullable();
            $table->rememberToken();
            $table->timestamps();

            $table->foreign('college')->references('code')->on('colleges')->cascadeOnUpdate();
            $table->foreign('approved_by')->references('id')->on('users')->nullOnDelete();
            $table->foreign('import_id')->references('id')->on('voter_imports')->nullOnDelete();
        });

        Schema::create('voter_corrections', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('student_id', 20)->index(); // not a FK: "add" requests name a student missing from the list
            $table->string('change_type', 20); // add|remove|update
            $table->json('changes');           // {field: {from, to}} or the full new record for add
            $table->string('source', 30);      // student_request|registrar_refresh
            $table->text('note')->nullable();
            $table->string('evidence_path')->nullable(); // e.g. COR scan, private disk
            $table->string('status', 20)->default('pending')->index(); // pending|needs_approval|approved|rejected|applied
            $table->boolean('requires_chief_approval')->default(false);
            $table->uuid('import_id')->nullable();
            $table->uuid('reviewed_by')->nullable();
            $table->dateTime('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->dateTime('applied_at')->nullable();
            $table->timestamps();

            $table->foreign('reviewed_by')->references('id')->on('users')->nullOnDelete();
            $table->foreign('import_id')->references('id')->on('voter_imports')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('voter_corrections');
        Schema::dropIfExists('voters');
        Schema::dropIfExists('voter_imports');
    }
};
