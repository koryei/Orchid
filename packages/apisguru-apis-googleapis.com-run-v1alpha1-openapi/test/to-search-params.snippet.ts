/**
 * Shared fixtures for the Cloud Run Admin API (v1alpha1) test suites.
 *
 * Kept in one module so the SDK and MCP suites exercise identical inputs, and
 * so the query-string serialisation cases of `toSearchParams` are documented
 * as data rather than duplicated inline.
 */
import type { Job, ListJobsParams, RunRequestParams } from "../src/client";

/** A job resource name as it appears in the OpenAPI `{name}` path parameter. */
export const JOB_NAME = "namespaces/my-project/jobs/nightly";

/** The OpenAPI path of {@link JOB_NAME} relative to the API origin. */
export const JOB_RESOURCE = `apis/run.googleapis.com/v1alpha1/${JOB_NAME}`;

/** A representative Job resource used for both request and response bodies. */
export const SAMPLE_JOB: Job = {
  apiVersion: "run.googleapis.com/v1alpha1",
  kind: "Job",
  metadata: { name: "nightly", namespace: "my-project" },
  spec: { parallelism: 2, completions: 4, template: { spec: { restartPolicy: "Never" } } },
};

/** Every list query parameter the `run.namespaces.jobs.list` operation declares. */
export const LIST_JOBS_PARAMS: ListJobsParams = {
  limit: 25,
  continue: "cursor",
  labelSelector: "env=prod",
  watch: false,
  includeUninitialized: true,
  resourceVersion: "42",
  fieldSelector: "metadata.name=nightly",
};

/** One `toSearchParams` case: the input bag and the expected query entries. */
export interface SearchParamsCase {
  readonly title: string;
  readonly input: RunRequestParams;
  readonly expected: ReadonlyArray<readonly [string, string]>;
  readonly absent: readonly string[];
}

/** Documented serialisation cases, including the `xgafv` wire-name alias. */
export const TO_SEARCH_PARAMS_CASES: readonly SearchParamsCase[] = [
  {
    title: "aliases xgafv and keeps ordinary parameters",
    input: { xgafv: "1", quotaUser: "team-a", alt: "json" },
    expected: [
      ["$.xgafv", "1"],
      ["quotaUser", "team-a"],
      ["alt", "json"],
    ],
    absent: [],
  },
  {
    title: "drops empty strings, nulls and undefined values",
    input: { fields: "", key: undefined, callback: "" },
    expected: [],
    absent: ["fields", "key", "callback"],
  },
  {
    title: "stringifies booleans and numbers",
    input: { prettyPrint: false, uploadType: "media" },
    expected: [
      ["prettyPrint", "false"],
      ["uploadType", "media"],
    ],
    absent: [],
  },
];
