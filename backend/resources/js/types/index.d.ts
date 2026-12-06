export interface ElectionSummary {
    id: string;
    name: string;
    scope: 'university' | 'college';
    college: string | null;
    status: 'draft' | 'open' | 'paused' | 'closed' | 'certified' | 'archived';
    status_label: string;
    recovery_mode: boolean;
    live_tally_status: 'off' | 'pending' | 'on' | 'paused' | 'frozen';
    is_mock: boolean;
    start_at: string;
    end_at: string;
    onsite_end_at: string | null;
    online_open: boolean;
    onsite_open: boolean;
    online_enabled: boolean;
    onsite_enabled: boolean;
    certified_at: string | null;
    results_published_at: string | null;
    frozen_at: string | null;
    phase: { key: string; label: string } | null;
    next_phase: { key: string; label: string; starts_at: string } | null;
}

export interface StaffUser {
    id: string;
    full_name: string;
    email: string;
    title: string;
    college: string | null;
    roles: string[];
    permissions: string[];
}

export interface VoterUser {
    student_id: string;
    full_name: string;
    college: string;
    activation: 'none' | 'verify_email' | 'awaiting_approval' | 'active' | 'rejected';
    kiosk: boolean;
}

export interface SharedProps {
    appName: string;
    auth: { staff: StaffUser | null; voter: VoterUser | null };
    flash: { success: string | null; error: string | null; dev_code: string | null };
    election: ElectionSummary | null;
    adminElection: ElectionSummary | null;
    elections: { id: string; name: string; status: string; is_mock: boolean }[];
    readOnly: boolean;
    errors: Record<string, string>;
    [key: string]: unknown;
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
    prev_page_url: string | null;
    next_page_url: string | null;
}
