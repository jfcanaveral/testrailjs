import { Http, id, itemsOf, type ClientOptions } from './http.js';
import type { Case, Fields, Filters, Project, Result, Run, Suite, Test } from './types.js';

export class TestRail {
  readonly #http: Http;
  readonly cases;
  readonly projects;
  readonly results;
  readonly runs;
  readonly suites;
  readonly tests;

  constructor(options: ClientOptions) {
    const http = new Http(options);
    this.#http = http;
    this.cases = cases(http);
    this.projects = projects(http);
    this.results = results(http);
    this.runs = runs(http);
    this.suites = suites(http);
    this.tests = tests(http);
  }

  /** Reads TESTRAIL_URL, TESTRAIL_USER and TESTRAIL_API_KEY (or TESTRAIL_PASSWORD). */
  static fromEnv(options: Omit<ClientOptions, 'url' | 'user' | 'apiKey'> = {}): TestRail {
    const { TESTRAIL_URL, TESTRAIL_USER, TESTRAIL_API_KEY, TESTRAIL_PASSWORD } = process.env;
    const apiKey = TESTRAIL_API_KEY || TESTRAIL_PASSWORD;
    if (!TESTRAIL_URL || !TESTRAIL_USER || !apiKey) {
      throw new TypeError('Set TESTRAIL_URL, TESTRAIL_USER and TESTRAIL_API_KEY (or TESTRAIL_PASSWORD)');
    }
    return new TestRail({ ...options, url: TESTRAIL_URL, user: TESTRAIL_USER, apiKey });
  }

  /** Any GET endpoint without its own method, e.g. `get('get_milestone/1')`. */
  get<T = unknown>(path: string, filters?: Filters): Promise<T> {
    return this.#http.get<T>(path, filters);
  }

  /** Any list endpoint, with paging, e.g. `list('get_milestones/1', 'milestones')`. */
  list<T = unknown>(path: string, key: string, filters?: Filters): Promise<T[]> {
    return this.#http.list<T>(path, key, filters);
  }

  /** Any POST endpoint that takes JSON, e.g. `post('add_milestone/1', { name })`. */
  post<T = unknown>(path: string, fields?: Fields): Promise<T> {
    return this.#http.post<T>(path, fields);
  }
}

const cases = (http: Http) => ({
  getCase: async (caseId: number) => http.get<Case>(`get_case/${id(caseId)}`),
  /** Projects with several suites also need the `suite_id` filter. */
  getCases: async (projectId: number, filters?: Filters) =>
    http.list<Case>(`get_cases/${id(projectId)}`, 'cases', filters),
  addCase: async (sectionId: number, fields: Fields) => http.post<Case>(`add_case/${id(sectionId)}`, fields),
  updateCase: async (caseId: number, fields: Fields) => http.post<Case>(`update_case/${id(caseId)}`, fields),
  deleteCase: async (caseId: number) => http.post<void>(`delete_case/${id(caseId)}`),
});

const projects = (http: Http) => ({
  getProject: async (projectId: number) => http.get<Project>(`get_project/${id(projectId)}`),
  getProjects: async (filters?: Filters) => http.list<Project>('get_projects', 'projects', filters),
  addProject: async (fields: Fields) => http.post<Project>('add_project', fields),
  updateProject: async (projectId: number, fields: Fields) =>
    http.post<Project>(`update_project/${id(projectId)}`, fields),
  deleteProject: async (projectId: number) => http.post<void>(`delete_project/${id(projectId)}`),
});

const results = (http: Http) => ({
  getResults: async (testId: number, filters?: Filters) =>
    http.list<Result>(`get_results/${id(testId)}`, 'results', filters),
  getResultsForCase: async (runId: number, caseId: number, filters?: Filters) =>
    http.list<Result>(`get_results_for_case/${id(runId)}/${id(caseId)}`, 'results', filters),
  getResultsForRun: async (runId: number, filters?: Filters) =>
    http.list<Result>(`get_results_for_run/${id(runId)}`, 'results', filters),
  addResult: async (testId: number, fields: Fields) => http.post<Result>(`add_result/${id(testId)}`, fields),
  addResultForCase: async (runId: number, caseId: number, fields: Fields) =>
    http.post<Result>(`add_result_for_case/${id(runId)}/${id(caseId)}`, fields),
  /** Each entry needs a `test_id`. */
  addResults: async (runId: number, entries: readonly Fields[]) =>
    itemsOf<Result>(await http.post(`add_results/${id(runId)}`, { results: entries }), 'results'),
  /** Each entry needs a `case_id`. */
  addResultsForCases: async (runId: number, entries: readonly Fields[]) =>
    itemsOf<Result>(await http.post(`add_results_for_cases/${id(runId)}`, { results: entries }), 'results'),
});

const runs = (http: Http) => ({
  getRun: async (runId: number) => http.get<Run>(`get_run/${id(runId)}`),
  /** Runs that belong to a test plan are not included. */
  getRuns: async (projectId: number, filters?: Filters) =>
    http.list<Run>(`get_runs/${id(projectId)}`, 'runs', filters),
  addRun: async (projectId: number, fields: Fields) => http.post<Run>(`add_run/${id(projectId)}`, fields),
  updateRun: async (runId: number, fields: Fields) => http.post<Run>(`update_run/${id(runId)}`, fields),
  /** Cannot be undone. */
  closeRun: async (runId: number) => http.post<Run>(`close_run/${id(runId)}`),
  deleteRun: async (runId: number) => http.post<void>(`delete_run/${id(runId)}`),
});

const suites = (http: Http) => ({
  getSuite: async (suiteId: number) => http.get<Suite>(`get_suite/${id(suiteId)}`),
  getSuites: async (projectId: number, filters?: Filters) =>
    http.list<Suite>(`get_suites/${id(projectId)}`, 'suites', filters),
  addSuite: async (projectId: number, fields: Fields) => http.post<Suite>(`add_suite/${id(projectId)}`, fields),
  updateSuite: async (suiteId: number, fields: Fields) => http.post<Suite>(`update_suite/${id(suiteId)}`, fields),
  deleteSuite: async (suiteId: number) => http.post<void>(`delete_suite/${id(suiteId)}`),
});

const tests = (http: Http) => ({
  getTest: async (testId: number) => http.get<Test>(`get_test/${id(testId)}`),
  getTests: async (runId: number, filters?: Filters) =>
    http.list<Test>(`get_tests/${id(runId)}`, 'tests', filters),
});
