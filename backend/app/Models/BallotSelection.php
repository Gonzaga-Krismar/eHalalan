<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasVersion4Uuids;
use Illuminate\Database\Eloquent\Model;

class BallotSelection extends Model
{
    use HasVersion4Uuids;

    public $timestamps = false;

    protected $guarded = [];
}
