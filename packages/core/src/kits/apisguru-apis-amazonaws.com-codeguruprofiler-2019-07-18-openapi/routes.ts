/**
 * Route table of the Amazon CodeGuru Profiler API (2019-07-18), shared
 * through @factory/core.
 *
 * One row per operation: HTTP method, OpenAPI path template, operation id, the
 * trailing argument slots of the generated method and an optional header
 * override. Everything else (typed methods, SDK_ENDPOINTS, MCP tools, dispatch)
 * is derived from these rows.
 */

/** Shared path prefix of the profiling group resources. */
const PG = "/profilingGroups/{profilingGroupName}";
/** Shared path prefix of the account-level analysis resources. */
const INTERNAL = "/internal/profilingGroups/{profilingGroupName}";

/**
 * One compact route row: HTTP method, spec path, operation id, the trailing
 * argument slots of the generated method, and an optional header override.
 *
 * Slots: `b` JSON body, `q` query object, `t` client token query parameter,
 * `k` repeated tag-key query parameter. Header overrides: `a` moves an
 * `accept` query value into the Accept header, `c` forces a JSON content type.
 */
export type Row = readonly [
  m: string,
  path: string,
  id: string,
  slots?: string,
  header?: string,
];

/** Every operation of the specification, in spec order. */
export const ROUTE_ROWS: readonly Row[] = [
  ["POST", `${PG}/notificationConfiguration`, "AddNotificationChannels", "b"],
  ["GET", `${PG}/notificationConfiguration`, "GetNotificationConfiguration"],
  ["POST", `${PG}/frames/-/metrics`, "BatchGetFrameMetricData", "bq"],
  ["POST", `${PG}/configureAgent`, "ConfigureAgent", "b"],
  ["POST", "/profilingGroups#clientToken", "CreateProfilingGroup", "tb"],
  ["DELETE", PG, "DeleteProfilingGroup"],
  ["GET", PG, "DescribeProfilingGroup"],
  ["PUT", PG, "UpdateProfilingGroup", "b"],
  ["GET", "/internal/findingsReports", "GetFindingsReportAccountSummary", "q"],
  ["GET", `${PG}/policy`, "GetPolicy"],
  ["GET", `${PG}/profile`, "GetProfile", "q", "a"],
  ["GET", `${INTERNAL}/recommendations#endTime&startTime`, "GetRecommendations", "q"],
  ["GET", `${INTERNAL}/findingsReports#endTime&startTime`, "ListFindingsReports", "q"],
  ["GET", `${PG}/profileTimes#endTime&period&startTime`, "ListProfileTimes", "q"],
  ["GET", "/profilingGroups", "ListProfilingGroups", "q"],
  ["GET", "/tags/{resourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{resourceArn}", "TagResource", "b"],
  ["POST", `${PG}/agentProfile#Content-Type`, "PostAgentProfile", "bq", "c"],
  ["PUT", `${PG}/policy/{actionGroup}`, "PutPermission", "b"],
  ["DELETE", `${PG}/notificationConfiguration/{channelId}`, "RemoveNotificationChannel"],
  ["DELETE", `${PG}/policy/{actionGroup}#revisionId`, "RemovePermission", "q"],
  ["POST", `${INTERNAL}/anomalies/{anomalyInstanceId}/feedback`, "SubmitFeedback", "b"],
  ["DELETE", "/tags/{resourceArn}#tagKeys", "UntagResource", "k"],
];

/** Placeholder names of one path template, in template order. */
export function pathNames(template: string): string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");
}

/** camelCase method name derived from an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
