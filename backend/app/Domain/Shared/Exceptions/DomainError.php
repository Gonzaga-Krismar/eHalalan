<?php

namespace App\Domain\Shared\Exceptions;

use RuntimeException;

/**
 * A business-rule refusal with an HTTP status and a stable error key, e.g. 409 already_voted.
 * Rendered as JSON for API calls and as a flash error for Inertia pages (see bootstrap/app.php).
 */
class DomainError extends RuntimeException
{
    public function __construct(public string $error, string $message, public int $status = 422, public array $extra = [])
    {
        parent::__construct($message);
    }
}
