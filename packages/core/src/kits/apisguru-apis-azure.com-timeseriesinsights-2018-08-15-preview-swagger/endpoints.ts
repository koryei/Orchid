/**
 * The endpoint table of the Azure Time Series Insights management API
 * (2018-08-15-preview): one row per OpenAPI operation as
 * `[method, path, operationId]`.
 *
 * The SDK manifest and the MCP tool catalogue are both derived from these
 * rows, so no operation is ever written out twice.
 */

/** One table row: `[method, path, operationId]` of an OpenAPI operation. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TS = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ENVS = `${SUB}${RG}${TS}/environments`;
const ENV = `${ENVS}/{environmentName}`;
const APS = `${ENV}/accessPolicies`;
const AP = `${APS}/{accessPolicyName}`;
const ESS = `${ENV}/eventSources`;
const ES = `${ESS}/{eventSourceName}`;
const RDSS = `${ENV}/referenceDataSets`;
const RDS = `${RDSS}/{referenceDataSetName}`;

/** Path templates reused by the SDK and the MCP server. */
export const PATHS = {
  operations: `${TS}/operations`,
  environmentsBySubscription: `${SUB}${TS}/environments`,
  environments: ENVS,
  environment: ENV,
  accessPolicies: APS,
  accessPolicy: AP,
  eventSources: ESS,
  eventSource: ES,
  referenceDataSets: RDSS,
  referenceDataSet: RDS,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", PATHS.operations, "Operations_List"],
  ["GET", PATHS.environmentsBySubscription, "Environments_ListBySubscription"],
  ["GET", ENVS, "Environments_ListByResourceGroup"],
  ["DELETE", ENV, "Environments_Delete"],
  ["GET", ENV, "Environments_Get"],
  ["PATCH", ENV, "Environments_Update"],
  ["PUT", ENV, "Environments_CreateOrUpdate"],
  ["GET", APS, "AccessPolicies_ListByEnvironment"],
  ["DELETE", AP, "AccessPolicies_Delete"],
  ["GET", AP, "AccessPolicies_Get"],
  ["PATCH", AP, "AccessPolicies_Update"],
  ["PUT", AP, "AccessPolicies_CreateOrUpdate"],
  ["GET", ESS, "EventSources_ListByEnvironment"],
  ["DELETE", ES, "EventSources_Delete"],
  ["GET", ES, "EventSources_Get"],
  ["PATCH", ES, "EventSources_Update"],
  ["PUT", ES, "EventSources_CreateOrUpdate"],
  ["GET", RDSS, "ReferenceDataSets_ListByEnvironment"],
  ["DELETE", RDS, "ReferenceDataSets_Delete"],
  ["GET", RDS, "ReferenceDataSets_Get"],
  ["PATCH", RDS, "ReferenceDataSets_Update"],
  ["PUT", RDS, "ReferenceDataSets_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document, as a manifest. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operations keyed by operation id. */
export const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
