<?php

namespace Database\Seeders;

use App\Models\College;
use App\Models\User;
use Database\Seeders\Support\Synthetic;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /** Dev-only password for every seeded staff account (printed in README). */
    public const DEV_PASSWORD = 'Ehalalan#2027';

    public function run(): void
    {
        $this->call(RolesSeeder::class);

        foreach (Synthetic::COLLEGES as $i => [$code, $name, $place]) {
            College::query()->updateOrCreate(['code' => $code], ['name' => $name, 'polling_place' => $place, 'sort_order' => $i]);
        }

        $staff = [
            ['admin@ehalalan.test', 'Sam Admin', 'system_admin', null, null],
            ['chief@ehalalan.test', 'Carla Chief', 'chief_commissioner', 'Chief Commissioner', null],
            ['canvass@ehalalan.test', 'Nico Canvass', 'canvassing_head', 'Canvassing Head', null],
            ['elecom@ehalalan.test', 'Elle Officer', 'elecom_officer', 'ELECOM officer', null],
            ['rep.cisc@ehalalan.test', 'Rico Representative', 'college_rep', null, 'CISC'],
            ['polling.cisc@ehalalan.test', 'Pia Polling', 'polling_officer', null, 'CISC'],
            ['party@ehalalan.test', 'Paolo Party', 'party_rep', null, null],
        ];
        foreach ($staff as [$email, $name, $role, $title, $college]) {
            $u = User::query()->updateOrCreate(['email' => $email], [
                'full_name' => $name, 'password' => self::DEV_PASSWORD, 'title' => $title, 'college' => $college, 'is_active' => true, 'email_verified_at' => now(),
            ]);
            $u->syncRoles([$role]);
        }

        foreach (Synthetic::COLLEGES as [$code]) {
            if ($code === 'CISC') {
                continue;
            }

            $officer = User::query()->updateOrCreate(['email' => 'polling.'.strtolower($code).'@ehalalan.test'], [
                'full_name' => "Polling Officer {$code}",
                'password' => self::DEV_PASSWORD,
                'college' => $code,
                'is_active' => true,
                'email_verified_at' => now(),
            ]);
            $officer->syncRoles(['polling_officer']);
        }

        $this->call(DemoElectionSeeder::class);
    }
}
