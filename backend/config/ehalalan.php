<?php

// Defaults. ELECOM can override most of these on the Settings page (stored in the settings table).
return [
    'dev_show_codes' => env('EHALALAN_DEV_SHOW_CODES', false) && env('APP_ENV') === 'local',
    'dpo_name' => env('EHALALAN_DPO_NAME', 'CMU Data Protection Officer'),

    // Masterlist enrollment_status values that make a student eligible to vote.
    'eligible_statuses' => ['enrolled', 'regular', 'irregular'],

    // Codes (minutes) and limits.
    'code_ttl_minutes' => 10,
    'onsite_code_ttl_minutes' => 5,
    'code_max_attempts' => 5,
    'code_requests_per_window' => 3,
    'code_request_window_minutes' => 10,
    'staff_idle_minutes' => 15,

    'complaint_window_hours' => 24,
    'meeting_notice_days' => 3,
    'kiosk_reset_seconds' => 9,
    'kiosk_session_minutes' => 10, // a redeemed on-site code gives this long to finish the ballot
    'upload_max_kb' => 5120,
    'import_max_kb' => 10240,
    'import_chunk_size' => 500,

    // Required candidacy documents (keys of CandidacyDocument::TYPES).
    'required_documents' => ['coc', 'cor', 'grades', 'good_moral', 'leadership', 'party_endorsement'],

    // Election Code rules used by the calendar "Code check" (A.3).
    'calendar_rules' => [
        'election_months' => [4, 5],     // Art. II §1: April–May
        'campaign_max_days' => 20,       // Art. IV §2C
        'freeze_days_before_voting' => 7, // Art. II §6
        'miting_min_days_before' => 3,   // Art. II §10
        'proclamation_max_days' => 4,    // Art. III §2K
        'complaint_hours' => 24,         // Art. III §2L
    ],
];
