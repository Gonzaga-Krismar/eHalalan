<?php

namespace Database\Seeders\Support;

/** Synthetic people and programs. Never real student data. */
class Synthetic
{
    public const COLLEGES = [
        ['CA', 'College of Agriculture', 'CA Lobby'],
        ['CAS', 'College of Arts and Sciences', 'CAS Audio-Visual Room'],
        ['CBM', 'College of Business and Management', 'CBM Lobby'],
        ['CED', 'College of Education', 'CED Function Hall'],
        ['COE', 'College of Engineering', 'COE Lobby'],
        ['CFES', 'College of Forestry and Environmental Science', 'CFES Hall'],
        ['CHE', 'College of Human Ecology', 'CHE Lobby'],
        ['CISC', 'College of Information Sciences and Computing', 'CISC Computer Lab 1'],
        ['CON', 'College of Nursing', 'CON Skills Lab'],
        ['CVM', 'College of Veterinary Medicine', 'CVM Lobby'],
    ];

    public const PROGRAMS = [
        'CA' => ['BS Agriculture', 'BS Agribusiness'], 'CAS' => ['BS Biology', 'AB English', 'BS Mathematics'],
        'CBM' => ['BS Accountancy', 'BS Business Administration'], 'CED' => ['BS Elementary Education', 'BS Secondary Education'],
        'COE' => ['BS Civil Engineering', 'BS Agricultural Engineering'], 'CFES' => ['BS Forestry', 'BS Environmental Science'],
        'CHE' => ['BS Food Technology', 'BS Nutrition and Dietetics'], 'CISC' => ['BS Information Technology', 'BS Computer Science', 'BS Information Systems'],
        'CON' => ['BS Nursing'], 'CVM' => ['Doctor of Veterinary Medicine'],
    ];

    public const FIRST = ['Juan', 'Maria', 'Jose', 'Ana', 'Mark', 'Kristine', 'John Paul', 'Angelica', 'Christian', 'Jasmine', 'Carlo', 'Patricia', 'Miguel', 'Camille', 'Rafael', 'Nicole', 'Paolo', 'Bea', 'Joshua', 'Trisha', 'Gabriel', 'Erika', 'Daniel', 'Mae', 'Kenneth', 'Lovely', 'Renz', 'Shaina', 'Vincent', 'Joy', 'Adrian', 'Princess', 'Jerome', 'Ivy', 'Ramon', 'Rhea', 'Nathaniel', 'Charmaine', 'Lester', 'Hazel'];

    public const LAST = ['Dela Cruz', 'Santos', 'Reyes', 'Garcia', 'Mendoza', 'Bautista', 'Villanueva', 'Ramos', 'Aquino', 'Castillo', 'Flores', 'Navarro', 'Torres', 'Gonzales', 'Lopez', 'Rivera', 'Domingo', 'Salazar', 'Mercado', 'Pascual', 'Sumagaysay', 'Lumanog', 'Pabelic', 'Daguplo', 'Cabahug', 'Maglangit', 'Ompad', 'Tagalog', 'Balili', 'Sabanal'];

    /** Deterministic synthetic masterlist rows: [STUD_ID, LNAME, FNAME, COLLEGE, PROGRAM, YR, STATUS]. */
    public static function masterlist(int $n = 2000): array
    {
        mt_srand(2027);
        $codes = array_column(self::COLLEGES, 0);
        $rows = [];
        for ($i = 1; $i <= $n; $i++) {
            $college = $codes[mt_rand(0, count($codes) - 1)];
            $programs = self::PROGRAMS[$college];
            $year = mt_rand(1, 4);
            $rows[] = [
                sprintf('%d-%05d', 2027 - $year, $i),
                self::LAST[mt_rand(0, count(self::LAST) - 1)],
                self::FIRST[mt_rand(0, count(self::FIRST) - 1)],
                $college,
                $programs[mt_rand(0, count($programs) - 1)],
                (string) $year,
                mt_rand(1, 100) <= 97 ? 'Enrolled' : 'LOA',
            ];
        }
        mt_srand();

        return $rows;
    }

    /** The demo CSV adds deliberate problems for the A.7 issue drawer: 11 duplicate IDs and 7 missing colleges. */
    public static function writeSampleCsv(string $path): void
    {
        $rows = self::masterlist(1982);
        for ($i = 0; $i < 11; $i++) {
            $dup = $rows[$i * 37];
            $dup[2] = self::FIRST[($i + 5) % count(self::FIRST)];
            $rows[] = $dup;
        }
        for ($i = 0; $i < 7; $i++) {
            $r = self::masterlist(1982 + 7)[1982 + $i];
            $r[3] = '';
            $rows[] = $r;
        }
        $fh = fopen($path, 'w');
        fputcsv($fh, ['STUD_ID', 'LNAME', 'FNAME', 'COLLEGE', 'PROGRAM', 'YR', 'STATUS'], ',', '"', '');
        foreach ($rows as $r) {
            fputcsv($fh, $r, ',', '"', '');
        }
        fclose($fh);
    }
}
