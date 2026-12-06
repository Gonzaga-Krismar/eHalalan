<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScreeningCheck extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $casts = ['passed' => 'boolean', 'checked_at' => 'datetime'];

    /** Art. IV §3 qualifications. */
    public const RULES = [
        'gwa' => 'GWA meets the 2.00 rule, no INC or failing grade',
        'regular_load' => 'Regular load, or within 3 units',
        'not_on_probation' => 'Not on probation',
        'one_year_cmu' => 'At least 1 year at CMU',
        'one_year_leadership' => 'At least 1 year of leadership',
        'no_ojt' => 'No OJT in any semester of the term',
        'good_moral' => 'Good Moral certificate',
    ];

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class);
    }
}
