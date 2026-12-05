// The only module screens import for data: `import * as api from '@/mock/api'` or named imports.
// Each area owns one file. Function names = real Laravel endpoints (docs/mock-api.md §3).
export * from './shared';
export * from './public';
export * from './student';
export * from './candidacy';
export * from './screening';
export * from './console';
export * from './registry';
export * from './voting';
export * from './tally';
export * from './records';
export * from './admin';
export type { Result, ApiErrorBody } from '../core';
export { SCENARIOS, type ScenarioKey } from '../scenarios';
export { maskStudentId, STUDENT_ID_RE, type Permissions } from '../rules';
