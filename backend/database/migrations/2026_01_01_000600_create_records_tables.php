<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('incidents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 30)->index(); // complaint|recount_motion|minor_offense|grave_offense|technical_incident|breach
            $table->string('subject');
            $table->string('respondent_type', 20)->nullable(); // candidate|party
            $table->uuid('respondent_id')->nullable();
            $table->foreignUuid('position_id')->nullable()->constrained()->nullOnDelete();
            $table->text('description')->nullable();
            $table->string('evidence_path')->nullable();
            $table->string('reported_by_type', 10)->nullable(); // voter|staff|system
            $table->string('reported_by_id', 36)->nullable();
            $table->dateTime('filed_at');
            $table->boolean('within_deadline')->nullable();
            $table->string('status', 20)->default('open')->index(); // open|due_process|resolved|sanctioned|dismissed
            $table->text('resolution')->nullable();
            $table->string('component')->nullable();   // technical incidents
            $table->text('cause')->nullable();
            $table->text('recovery_steps')->nullable();
            $table->dateTime('occurred_at')->nullable();
            $table->dateTime('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['respondent_type', 'respondent_id']);
        });

        Schema::create('due_process_steps', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('incident_id')->constrained()->cascadeOnDelete();
            $table->string('step', 30); // written_notice|explanation_received|hearing_held
            $table->dateTime('completed_at');
            $table->foreignUuid('completed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('note')->nullable();
            $table->unique(['incident_id', 'step']);
        });

        Schema::create('sanctions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('incident_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('party_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignUuid('candidate_id')->nullable()->constrained()->nullOnDelete();
            $table->string('offense_level', 10); // minor|grave
            $table->unsignedTinyInteger('offense_number')->default(1);
            $table->text('decision');
            $table->boolean('disqualified')->default(false);
            $table->foreignUuid('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('created_at');
        });

        Schema::create('handover_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('election_id')->constrained()->cascadeOnDelete();
            $table->string('item');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->dateTime('done_at')->nullable();
            $table->foreignUuid('done_by')->nullable()->constrained('users')->nullOnDelete();
        });

        // Append-only. The model and database refuse update/delete.
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('actor_type', 10); // staff|voter|system
            $table->string('actor_id', 36)->nullable();
            $table->string('actor_label')->nullable(); // role title at the time of the action
            $table->string('action');
            $table->string('module', 20); // info|candidacy|registry|voting|tally|records|auth|system
            $table->string('entity_type', 60)->nullable();
            $table->string('entity_id', 36)->nullable();
            $table->string('outcome', 10)->default('success'); // success|rejected|failed
            $table->json('metadata')->nullable();
            $table->string('ip_hash', 64)->nullable();
            $table->dateTime('created_at', 3);
            $table->index('created_at');
            $table->index(['module', 'created_at']);
            $table->index(['actor_type', 'actor_id']);
            $table->index('outcome');
        });

        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'])) {
            DB::unprepared("CREATE TRIGGER audit_logs_no_update BEFORE UPDATE ON audit_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'");
            DB::unprepared("CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'");
        } elseif (DB::getDriverName() === 'sqlite') {
            DB::unprepared("CREATE TRIGGER audit_logs_no_update BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END");
            DB::unprepared("CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END");
        }
    }

    public function down(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'])) {
            DB::unprepared('DROP TRIGGER IF EXISTS audit_logs_no_update');
            DB::unprepared('DROP TRIGGER IF EXISTS audit_logs_no_delete');
        } elseif (DB::getDriverName() === 'sqlite') {
            DB::unprepared('DROP TRIGGER IF EXISTS audit_logs_no_update');
            DB::unprepared('DROP TRIGGER IF EXISTS audit_logs_no_delete');
        }
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('handover_items');
        Schema::dropIfExists('sanctions');
        Schema::dropIfExists('due_process_steps');
        Schema::dropIfExists('incidents');
    }
};
