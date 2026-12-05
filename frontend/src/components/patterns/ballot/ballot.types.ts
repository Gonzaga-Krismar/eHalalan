import type { Position } from '@/data/types';

export type BallotMode = 'online' | 'practice' | 'kiosk' | 'preview';
export interface BallotCandidateView { id: string; name: string; initials: string; party_id: string | null; party_name: string; platform_points: string[]; bio: string; status_notice?: 'withdrawn' | 'disqualified' }
export interface BallotEntry { position: Position; candidates: BallotCandidateView[] }
export interface BallotElectionInfo { id: string; name: string; short_name: string }
