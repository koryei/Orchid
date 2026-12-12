/**
 * Semantic MCP server exposing every App Service Environments operation.
 *
 * The tool catalogue is generated from the same operation table as the SDK
 * manifest: each row yields one strict Zod input schema built from the path
 * placeholders of its template plus its optional query and body fields, and one
 * handler that dispatches through {@link OrchidClient.call}.
 */
import { z } from "zod";
import { OrchidClient, ApiError, SDK_ENDPOINTS } from "./client";
import type { EndpointSpec } from "./types";
import { pathParamNames } from "./endpoints";
import { inspectToolInput, sanitizeErrorMessage } from "./security";
import {
  apiVersionSchema,
  detailsSchema,
  diagnosticsNameSchema,
  environmentNameSchema,
  environmentPatchSchema,
  environmentResourceSchema,
  filterSchema,
  forceDeleteSchema,
  instanceNameSchema,
  propertiesToIncludeSchema,
  resourceGroupNameSchema,
  subscriptionIdSchema,
  timeGrainSchema,
  timestampSchema,
  virtualNetworkSchema,
  workerPoolNameSchema,
  workerPoolResourceSchema,
} from "./schemas";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the App Service Environments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Server identity. */
export const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger";

/** Server version. */
export const SERVER_VERSION = "0.0.1";

const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  name: environmentNameSchema,
  workerPoolName: workerPoolNameSchema,
  instance: instanceNameSchema,
  diagnosticsName: diagnosticsNameSchema,
};

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  details: detailsSchema,
  filter: filterSchema,
  startTime: timestampSchema,
  endTime: timestampSchema,
  timeGrain: timeGrainSchema,
  propertiesToInclude: propertiesToIncludeSchema,
  forceDelete: forceDeleteSchema,
};

/** Tool input name to wire query parameter name. */
const QUERY_WIRE_NAMES: Readonly<Record<string, string>> = { filter: "$filter" };

const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  environment: environmentResourceSchema,
  patch: environmentPatchSchema,
  vnet: virtualNetworkSchema,
  pool: workerPoolResourceSchema,
};

/** Extra optional inputs of one operation, beyond its path placeholders. */
interface RowExtra {
  readonly q?: readonly string[];
  readonly body?: string;
  readonly returnsNull?: boolean;
}

const ROW_EXTRAS: Readonly<Record<string, RowExtra>> = {
  AppServiceEnvironments_Delete: { q: ["forceDelete"], returnsNull: true },
  AppServiceEnvironments_Reboot: { returnsNull: true },
  AppServiceEnvironments_Update: { body: "patch" },
  AppServiceEnvironments_CreateOrUpdate: { body: "environment" },
  AppServiceEnvironments_ChangeVnet: { body: "vnet" },
  AppServiceEnvironments_UpdateMultiRolePool: { body: "pool" },
  AppServiceEnvironments_CreateOrUpdateMultiRolePool: { body: "pool" },
  AppServiceEnvironments_UpdateWorkerPool: { body: "pool" },
  AppServiceEnvironments_CreateOrUpdateWorkerPool: { body: "pool" },
  AppServiceEnvironments_ListMetrics: { q: ["details", "filter"] },
  AppServiceEnvironments_ListMultiRolePoolInstanceMetrics: { q: ["details"] },
  AppServiceEnvironments_ListMultiRoleMetrics: { q: ["startTime", "endTime", "timeGrain", "details", "filter"] },
  AppServiceEnvironments_ListWebApps: { q: ["propertiesToInclude"] },
  AppServiceEnvironments_ListUsages: { q: ["filter"] },
  AppServiceEnvironments_ListWorkerPoolInstanceMetrics: { q: ["details", "filter"] },
  AppServiceEnvironments_ListWebWorkerMetrics: { q: ["details", "filter"] },
};

/** `AppServiceEnvironments_ListByResourceGroup` becomes `app_service_environments_list_by_resource_group`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = sanitizeErrorMessage(error);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/**
 * Validate hostile tool input before Zod ever sees it, then apply the strict
 * schema and finally run the handler.
 */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    inspectToolInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as unknown as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Builds the strict input schema of one operation row. */
function rowSchema(path: string, extra: RowExtra): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    const schema = PATH_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`No schema for path parameter: ${name}`);
    }
    shape[name] = schema;
  }
  shape.apiVersion = apiVersionSchema.optional();
  for (const name of extra.q ?? []) {
    const schema = QUERY_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`No schema for query parameter: ${name}`);
    }
    shape[name] = schema.optional();
  }
  if (extra.body !== undefined) {
    shape.parameters = BODY_SCHEMAS[extra.body] ?? environmentPatchSchema;
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec): McpTool => {
    const extra = ROW_EXTRAS[endpoint.operationId] ?? {};
    const schema = rowSchema(endpoint.path, extra);
    const pathNames = pathParamNames(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId} - ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> =>
        run(schema, input, async (parsed): Promise<unknown> => {
          const pathParams: Record<string, string> = {};
          for (const name of pathNames) {
            pathParams[name] = String(parsed[name] ?? "");
          }
          const query: Record<string, unknown> = {};
          for (const name of extra.q ?? []) {
            const value = parsed[name];
            if (value !== undefined) {
              query[QUERY_WIRE_NAMES[name] ?? name] = value;
            }
          }
          const result = await client.call(endpoint.operationId, {
            pathParams,
            query: query as Record<string, string | number | boolean | null | undefined>,
            body: parsed.parameters,
            apiVersion: typeof parsed.apiVersion === "string" ? parsed.apiVersion : undefined,
          });
          return extra.returnsNull === true ? null : result;
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
