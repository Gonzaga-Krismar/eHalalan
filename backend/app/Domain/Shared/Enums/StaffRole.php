<?php

namespace App\Domain\Shared\Enums;

enum StaffRole: string
{
    case SystemAdmin = 'system_admin';
    case ChiefCommissioner = 'chief_commissioner';
    case CanvassingHead = 'canvassing_head';
    case ElecomOfficer = 'elecom_officer';
    case CollegeRep = 'college_rep';
    case PollingOfficer = 'polling_officer';
    case PartyRep = 'party_rep';

    public function label(): string
    {
        return match ($this) {
            self::SystemAdmin => 'System administrator',
            self::ChiefCommissioner => 'Chief Commissioner',
            self::CanvassingHead => 'Canvassing Head',
            self::ElecomOfficer => 'ELECOM officer',
            self::CollegeRep => 'College electoral representative',
            self::PollingOfficer => 'Polling place officer',
            self::PartyRep => 'Party representative',
        };
    }

    /** Permissions per role. The system administrator holds no electoral permissions. */
    public function permissions(): array
    {
        $elecom = [
            'info.manage', 'candidacy.screen', 'candidacy.publish', 'candidacy.materials',
            'registry.view', 'registry.corrections', 'voting.view', 'voting.manage', 'polling.manage', 'voting.control', 'tally.view', 'tally.canvass',
            'tally.paper', 'records.audit', 'records.cases', 'records.archive', 'elections.manage',
        ];

        return match ($this) {
            self::SystemAdmin => ['registry.import', 'registry.view', 'admin.users', 'admin.settings', 'admin.backups', 'admin.kiosks', 'records.audit', 'records.archive', 'elections.manage'],
            self::ChiefCommissioner => [...$elecom, 'calendar.override', 'registry.corrections.frozen', 'voting.control.critical', 'voting.approve', 'tally.certify', 'tally.publish'],
            self::CanvassingHead => [...$elecom, 'voting.approve', 'tally.certify', 'tally.publish'],
            self::ElecomOfficer => $elecom,
            self::CollegeRep => ['registry.view', 'registry.activate', 'registry.corrections', 'voting.view', 'polling.manage', 'tally.view'],
            self::PollingOfficer => ['polling.checkin'],
            self::PartyRep => ['party.manage'],
        };
    }

    /** Roles limited to one college. */
    public function isCollegeScoped(): bool
    {
        return in_array($this, [self::CollegeRep, self::PollingOfficer], true);
    }
}
