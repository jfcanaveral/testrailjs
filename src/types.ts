/**
 * Only commonly used fields are listed. TestRail adds fields between versions
 * and each instance has its own `custom_*` fields; those are typed `unknown`.
 */
interface Entity {
  id: number;
  [field: string]: unknown;
}

export interface Case extends Entity {
  title: string;
  section_id: number;
  suite_id: number;
}

export interface Project extends Entity {
  name: string;
  is_completed: boolean;
  suite_mode: number;
}

export interface Result extends Entity {
  test_id: number;
  status_id: number | null;
  comment: string | null;
}

export interface Run extends Entity {
  name: string;
  project_id: number;
  suite_id: number | null;
  is_completed: boolean;
}

export interface Suite extends Entity {
  name: string;
  project_id: number;
}

export interface Test extends Entity {
  title: string;
  case_id: number;
  run_id: number;
  status_id: number;
}

/** Request body fields, sent as they are. See the TestRail API reference. */
export type Fields = Record<string, unknown>;

export type FilterValue = string | number | boolean | readonly (string | number)[] | undefined;

/**
 * Query filters. Arrays are sent comma-separated and booleans as 1 or 0.
 * Without `limit` or `offset`, list methods fetch every page. With either one,
 * they make a single request and return only that page.
 */
export interface Filters {
  limit?: number;
  offset?: number;
  [filter: string]: FilterValue;
}
