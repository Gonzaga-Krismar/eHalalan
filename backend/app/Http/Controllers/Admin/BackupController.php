<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/** Backups page (NFR-18, NFR-20): list, run now, download. */
class BackupController extends Controller
{
    private function disk()
    {
        return Storage::disk(config('backup.backup.destination.disks')[0] ?? 'local');
    }

    public function index()
    {
        $name = config('backup.backup.name');
        $files = collect($this->disk()->allFiles($name))->filter(fn ($f) => str_ends_with($f, '.zip'))
            ->map(fn ($f) => ['path' => $f, 'name' => basename($f), 'size' => $this->disk()->size($f), 'time' => date(DATE_ATOM, $this->disk()->lastModified($f))])
            ->sortByDesc('time')->values();

        return Inertia::render('admin/system/Backups', ['backups' => $files, 'dumpPath' => config('database.connections.mysql.dump.dump_binary_path')]);
    }

    public function run()
    {
        Artisan::queue('backup:run', ['--only-db' => true]);
        Audit::log('Queued a manual backup', 'system');

        return back()->with('success', 'Backup queued. It appears here when the queue worker finishes it.');
    }

    public function download(Request $request)
    {
        $path = (string) $request->query('path');
        abort_unless(str_starts_with($path, config('backup.backup.name').'/') && str_ends_with($path, '.zip') && ! str_contains($path, '..') && $this->disk()->exists($path), 404);
        Audit::log('Downloaded backup '.basename($path), 'system');

        return $this->disk()->download($path);
    }
}
