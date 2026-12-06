<?php

namespace Database\Seeders;

use Database\Seeders\Support\Synthetic;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** php artisan db:seed --class=LoadTestVotersSeeder — adds synthetic voters up to 15,000 (NFR-01, NFR-31). */
class LoadTestVotersSeeder extends Seeder
{
    public function run(): void
    {
        $target = (int) env('LOAD_TEST_VOTERS', 15000);
        $have = DB::table('voters')->count();
        $codes = array_column(Synthetic::COLLEGES, 0);
        $now = now();
        $rows = [];
        for ($i = $have + 1; $i <= $target; $i++) {
            $college = $codes[$i % count($codes)];
            $rows[] = [
                'student_id' => sprintf('LT-%06d', $i), 'full_name' => Synthetic::FIRST[$i % 40].' '.Synthetic::LAST[$i % 30],
                'college' => $college, 'program' => Synthetic::PROGRAMS[$college][0], 'year_level' => ($i % 4) + 1,
                'enrollment_status' => 'enrolled', 'email' => "lt{$i}@student.cmu.test", 'email_verified_at' => $now,
                'activated_at' => $now, 'consent_at' => $now, 'created_at' => $now, 'updated_at' => $now,
            ];
            if (count($rows) === 1000) {
                DB::table('voters')->insertOrIgnore($rows);
                $rows = [];
            }
        }
        $rows && DB::table('voters')->insertOrIgnore($rows);
    }
}
