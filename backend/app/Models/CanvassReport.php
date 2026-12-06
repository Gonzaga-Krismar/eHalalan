<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CanvassReport extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['pdf_path'];

    protected $casts = ['totals' => 'array', 'generated_at' => 'datetime', 'certified_at' => 'datetime', 'reconciled' => 'boolean'];

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function preparer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'prepared_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function certifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'certified_by');
    }
}
