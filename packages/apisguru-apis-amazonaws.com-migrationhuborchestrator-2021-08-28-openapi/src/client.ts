/**
 * Zero-dependency TypeScript SDK for the AWS Migration Hub Orchestrator API
 * (migrationhuborchestrator, 2021-08-28).
 *
 * Every operation is one row of the endpoint table, so a single generic
 * request pipeline serves all of them. Transport, retry, URL locking, payload
 * hardening and redaction come from @factory/core.
 */
import {
  MigrationHubOrchestratorApiError,
  MigrationHubOrchestratorClient as BaseClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SERVICE_TARGET_PREFIX,
  type ClientConfig,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/transport";
import { appendQuery, fillTemplate } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
import { ROUTES, SDK_ENDPOINTS, methodName, type OperationId, type Route } from "./routes";
import { splitArgs } from "./dispatch";
import type { OperationResponse } from "./types";

export { MigrationHubOrchestratorApiError, DEFAULT_BASE_URL, DEFAULT_REGION, SERVICE_TARGET_PREFIX };
export { ROUTE_ROWS, ROUTES, SDK_ENDPOINTS, humanize, methodName } from "./routes";
export type { OperationId, Route, SdkEndpoint } from "./routes";
export type { EndpointSpec, JsonObject, RequestOptions };
export type {
  CreateWorkflowRequest,
  CreateWorkflowStepGroupRequest,
  CreateWorkflowStepRequest,
  DataType,
  EmptyResponse,
  EntityId,
  ListTemplatesQuery,
  ListWorkflowsQuery,
  MaxResults,
  MigrationWorkflowStatusEnum,
  NextToken,
  OperationResponse,
  Owner,
  PaginatedQuery,
  PlatformCommand,
  PlatformScriptKey,
  PluginHealth,
  ResourceArn,
  RunEnvironment,
  StepActionType,
  StepGroupStatus,
  StepInput,
  StepInputParameters,
  StepStatus,
  StringList,
  StringMap,
  StringValue,
  TagKey,
  TagResourceRequest,
  TagValue,
  TargetType,
  TemplateStatus,
  Timestamp,
  Tool,
  UntagResourceQuery,
  UpdateWorkflowRequest,
  UpdateWorkflowStepGroupRequest,
  UpdateWorkflowStepRequest,
  WorkflowStepAutomationConfiguration,
  WorkflowStepOutput,
} from "./types";

/** Configuration for {@link MigrationHubOrchestratorClient}. */
export type MigrationHubOrchestratorClientConfig = ClientConfig;

/** One generated SDK method. */
export type RouteMethod = (...args: unknown[]) => Promise<OperationResponse>;

/** Every SDK method, derived from the endpoint table. */
export type OrchestratorMethods = {
  [K in OperationId as Uncapitalize<K>]: RouteMethod;
};

/** Builds the concrete request path of one route call. */
function requestPath(
  route: Route,
  pathParams: Record<string, string>,
  query: Record<string, unknown>
): string {
  return appendQuery(fillTemplate(route.path, pathParams), query);
}

/** Client for AWS Migration Hub Orchestrator with one method per operation. */
export class MigrationHubOrchestratorClient extends BaseClient {
  constructor(config: MigrationHubOrchestratorClientConfig = {}) {
    super(config);
    for (const route of ROUTES) {
      const call = (...args: unknown[]): Promise<OperationResponse> => {
        const { pathParams, query, body, options } = splitArgs(route, args);
        return this.invoke<OperationResponse>(
          route.operationId,
          route.method,
          requestPath(route, pathParams, query),
          options,
          body
        );
      };
      (this as unknown as Record<string, RouteMethod>)[methodName(route.operationId)] = call;
    }
  }
}

export interface MigrationHubOrchestratorClient extends OrchestratorMethods {}

/** Creates a client with the given configuration. */
export function createClient(
  config: MigrationHubOrchestratorClientConfig = {}
): MigrationHubOrchestratorClient {
  return new MigrationHubOrchestratorClient(config);
}
