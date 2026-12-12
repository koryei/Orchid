/**
 * Zero-dependency SDK for AWS Cost Explorer Service (2017-10-25).
 *
 * Every operation is one row of the endpoint table: the AWS JSON protocol puts
 * the operation selector in the URL fragment and the parameters in a JSON
 * body, so one generic method serves all of them. Transport, retry, URL
 * locking and payload hardening come from @factory/core.
 */
import {
  CostExplorerApiError,
  CostExplorerClient as BaseClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SERVICE_TARGET_PREFIX,
  type ClientConfig,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/cost-explorer";
import { methodName, OPERATION_IDS, PAGINATED, type OperationId } from "./endpoints";

export { CostExplorerApiError, DEFAULT_BASE_URL, DEFAULT_REGION, SERVICE_TARGET_PREFIX };
export { OPERATION_IDS, SDK_ENDPOINTS } from "./endpoints";
export type { OperationId } from "./endpoints";
export type { EndpointSpec, JsonObject, RequestOptions };

/** Configuration for {@link CostExplorerClient}. */
export type CostExplorerClientConfig = ClientConfig;

/** Response of any operation; the service returns a free-form JSON object. */
export interface OperationResponse extends JsonObject {
  ResultsByTime?: Array<{ Estimated?: boolean }>;
  DimensionValues?: Array<{ Value?: string; Attributes?: Record<string, string> }>;
  AnomalyMonitors?: JsonObject[];
  RecommendationId?: string;
  NextToken?: string;
  NextPageToken?: string;
  Tags?: string[];
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Request body of UpdateAnomalyMonitor. */
export type UpdateAnomalyMonitorRequest = JsonObject;

/** Every SDK method, derived from the operation table. */
export type CostExplorerMethods = {
  [K in OperationId as Uncapitalize<K>]: (
    input?: JsonObject,
    options?: RequestOptions
  ) => Promise<OperationResponse>;
};

/** Pagination parameters of one call, as they travel in the query string. */
function pagingQuery(input: JsonObject | undefined): Record<string, string | number | undefined> {
  const query: Record<string, string | number | undefined> = {};
  const maxResults = input?.["MaxResults"];
  const nextToken = input?.["NextToken"];
  if (typeof maxResults === "number") {
    query["MaxResults"] = maxResults;
  }
  if (typeof nextToken === "string") {
    query["NextToken"] = nextToken;
  }
  return query;
}

/** Client for AWS Cost Explorer Service with one method per operation. */
export class CostExplorerClient extends BaseClient {
  constructor(config: CostExplorerClientConfig = {}) {
    super(config);
    for (const operationId of OPERATION_IDS) {
      const call = (input?: JsonObject, options?: RequestOptions): Promise<OperationResponse> =>
        this.invoke<OperationResponse>(
          operationId,
          input ?? {},
          options,
          PAGINATED.has(operationId) ? pagingQuery(input) : undefined
        );
      (this as unknown as Record<string, unknown>)[methodName(operationId)] = call;
    }
  }
}

export interface CostExplorerClient extends CostExplorerMethods {}

/** Creates a client with the given configuration. */
export function createClient(config: CostExplorerClientConfig = {}): CostExplorerClient {
  return new CostExplorerClient(config);
}
