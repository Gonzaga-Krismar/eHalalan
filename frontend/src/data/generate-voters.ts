// Deterministic bulk voter rows for tables (voter list, desk queue, exceptions).
// The same input always gives the same rows, so screenshots and tests stay stable.
// Totals shown on screens come from colleges / registration_by_college, NOT from counting these rows.
import type { ActivationStatus, AttentionReason, CollegeRegistration, Voter } from './types';


// mulberry32: tiny seeded random number generator
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GIVEN = ['Aaron', 'Bianca', 'Carlos', 'Diane', 'Ethan', 'Faith', 'Gabriel', 'Hannah', 'Ian', 'Jasmine', 'Kevin', 'Liza',
  'Miguel', 'Nicole', 'Oscar', 'Pia', 'Renz', 'Sam', 'Trisha', 'Uriel', 'Vida', 'Wilson', 'Xyra', 'Yuri', 'Zoe', 'Allan',
  'Bern', 'Cyril', 'Dana', 'Edgar'];
const SUR = ['Abella', 'Bacani', 'Cajucom', 'Dela Peña', 'Ebalo', 'Fuentes', 'Gatchalian', 'Hizon', 'Ignacio', 'Jimenez',
  'Katigbak', 'Lontoc', 'Macaraeg', 'Nieva', 'Ocampo', 'Panganiban', 'Quezada', 'Roxas', 'Sison', 'Tuazon', 'Uy',
  'Villareal', 'Wenceslao', 'Ybañez', 'Zulueta'];
const PROGRAMS: Record<string, [string, string]> = {
  'col-a': ['BS Agriculture', 'BS Agribusiness'], 'col-b': ['BS Biology', 'BS Chemistry'],
  'col-c': ['BS Information Technology', 'BS Computer Science'], 'col-d': ['BS Civil Engineering', 'BS Mechanical Engineering'],
  'col-e': ['BS Elementary Education', 'BS Secondary Education'], 'col-f': ['BS Forestry', 'BS Environmental Science'],
  'col-g': ['BS Accountancy', 'BS Business Administration'], 'col-h': ['BS Nursing', 'BS Nutrition'],
  'col-i': ['BA Communication', 'BA Political Science'], 'col-j': ['BS Veterinary Medicine', 'BS Animal Science'],
};
const REASONS: AttentionReason[] = ['email_bounced', 'email_bounced', 'duplicate_attempt', 'not_on_list', 'reset_requested'];

export function generateVoters(byCollege: CollegeRegistration[], count: number): Voter[] {
  const r = rng(2027);
  const totals = byCollege.map((c) => c.approved + c.waiting + c.not_started + c.needs_attention);
  const sum = totals.reduce((a, b) => a + b, 0);
  const rows: Voter[] = [];
  const used = new Set<string>();

  byCollege.forEach((c, ci) => {
    const n = Math.round((count * totals[ci]) / sum);
    const statuses: [ActivationStatus, number][] = [
      ['approved', c.approved], ['waiting', c.waiting], ['not_started', c.not_started], ['needs_attention', c.needs_attention],
    ];
    for (let k = 0; k < n; k++) {
      let sid = '';
      do { sid = `${['21', '22', '23', '24'][Math.floor(r() * 4)]}-1-${String(1000 + Math.floor(r() * 9000)).padStart(5, '0')}`; } while (used.has(sid));
      used.add(sid);
      // pick a status with the college's real proportions
      let pick = r() * totals[ci];
      let status: ActivationStatus = 'approved';
      for (const [s, w] of statuses) { if (pick < w) { status = s; break; } pick -= w; }
      // College C always shows its 6 bounced emails in the exceptions queue (journey J5)
      if (c.college_id === 'col-c' && k < 6) status = 'needs_attention';
      const row: Voter = {
        student_id: sid,
        person_id: null,
        name: `${GIVEN[Math.floor(r() * GIVEN.length)]} ${SUR[Math.floor(r() * SUR.length)]}`,
        college_id: c.college_id,
        program: PROGRAMS[c.college_id][Math.floor(r() * 2)],
        year_level: [1, 1, 2, 2, 3, 3, 4, 4, 5][Math.floor(r() * 9)],
        enrollment_status: r() > 0.02 ? 'enrolled' : 'on_leave',
        in_latest_file: r() > 0.01,
        activation_status: status,
      };
      if (status === 'needs_attention') {
        row.attention_reason = c.college_id === 'col-c' ? 'email_bounced' : REASONS[Math.floor(r() * REASONS.length)];
      }
      rows.push(row);
    }
  });
  return rows;
}
