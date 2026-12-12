/**
 * Semantic MCP server for the Model Management API: one strict Zod-validated
 * tool per OpenAPI operation, wired to the typed SDK client.
 */
import type { z } from "zod";
import { ApiError } from "./client-impl";
import { OrchidClient } from "./sdk";
import { SDK_ENDPOINTS } from "./endpoints";
import * as schemas from "./mcp-schemas";
import type { McpServer, McpTool, McpToolResult } from "./mcp-types";
import type { ScopeParams } from "./params";

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger";
const SERVER_VERSION = "2019-09-30";

/** Path parameters and query fields shared by the tool executors. */
interface ToolInput extends ScopeParams {
  id?: string;
  imageId?: string;
  expand?: boolean;
  orderBy?: string;
  orderby?: string;
  runId?: string;
  name?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  description?: string;
  framework?: string;
  startDate?: string;
  endDate?: string;
  imageName?: string;
  modelId?: string;
  modelName?: string;
  computeType?: string;
  body?: unknown;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function scopeOf(parsed: ScopeParams): ScopeParams {
  return { subscriptionId: parsed.subscriptionId, resourceGroup: parsed.resourceGroup, workspace: parsed.workspace };
}

/** One compact MCP tool row: id, name, description, schema and executor. */
interface ToolRow {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: OrchidClient, parsed: ToolInput) => Promise<unknown>;
}

const s = schemas;
const id = (p: ToolInput): string => p.id ?? "";

const TOOL_ROWS: readonly ToolRow[] = [
  { operationId: "Assets_ListQuery", name: "assets_list_query", description: "Query the list of Assets in a Machine Learning workspace.", schema: s.assetsListSchema, exec: (c, p) => c.listAssets({ ...scopeOf(p), runId: p.runId, name: p.name, count: p.count, skipToken: p.skipToken, tags: p.tags, properties: p.properties, orderby: p.orderby }) },
  { operationId: "Assets_Create", name: "assets_create", description: "Create an Asset in a workspace from the provided payload.", schema: s.assetCreateSchema, exec: (c, p) => c.createAsset(p.body as Parameters<OrchidClient["createAsset"]>[0], scopeOf(p)) },
  { operationId: "Assets_Delete", name: "assets_delete", description: "Delete the specified Asset from a workspace.", schema: s.assetIdSchema, exec: async (c, p) => { await c.deleteAsset(id(p), scopeOf(p)); } },
  { operationId: "Assets_QueryById", name: "assets_query_by_id", description: "Get an Asset of a workspace by Id.", schema: s.assetIdSchema, exec: (c, p) => c.getAsset(id(p), scopeOf(p)) },
  { operationId: "Assets_Patch", name: "assets_patch", description: "Patch a specific Asset using RFC 6902 JSON Patch operations.", schema: s.assetPatchSchema, exec: (c, p) => c.patchAsset(id(p), p.body as Parameters<OrchidClient["patchAsset"]>[1], scopeOf(p)) },
  { operationId: "Profiles_ListQuery", name: "profiles_list_query", description: "List the Profiles belonging to an Image, with optional filters and paging.", schema: s.profilesListSchema, exec: (c, p) => c.listProfiles(p.imageId ?? "", { ...scopeOf(p), name: p.name, description: p.description, tags: p.tags, properties: p.properties, count: p.count, skipToken: p.skipToken, orderBy: p.orderBy }) },
  { operationId: "Profiles_Create", name: "profiles_create", description: "Create a Profile for an Image; the response is accepted asynchronously (202).", schema: s.profileCreateSchema, exec: async (c, p) => { await c.createProfile(p.imageId ?? "", p.body as Parameters<OrchidClient["createProfile"]>[1], scopeOf(p)); } },
  { operationId: "Profiles_QueryById", name: "profiles_query_by_id", description: "Get one Profile of an Image by Id.", schema: s.profileIdSchema, exec: (c, p) => c.getProfile(p.imageId ?? "", id(p), scopeOf(p)) },
  { operationId: "MLModels_ListQuery", name: "ml_models_list_query", description: "Query the list of registered Models in a workspace.", schema: s.modelsListSchema, exec: (c, p) => c.listModels({ ...scopeOf(p), name: p.name, framework: p.framework, description: p.description, count: p.count, skipToken: p.skipToken, tags: p.tags, properties: p.properties, runId: p.runId, orderBy: p.orderBy }) },
  { operationId: "MLModels_Register", name: "ml_models_register", description: "Register a Model in a workspace.", schema: s.modelRegisterSchema, exec: (c, p) => c.registerModel(p.body as Parameters<OrchidClient["registerModel"]>[0], scopeOf(p)) },
  { operationId: "MLModels_Delete", name: "ml_models_delete", description: "Delete the specified Model.", schema: s.modelIdSchema, exec: async (c, p) => { await c.deleteModel(id(p), scopeOf(p)); } },
  { operationId: "MLModels_QueryById", name: "ml_models_query_by_id", description: "Gets a Model by model id.", schema: s.modelIdSchema, exec: (c, p) => c.getModel(id(p), scopeOf(p)) },
  { operationId: "MLModels_Patch", name: "ml_models_patch", description: "Update an existing Model with the specified JSON Patch payload.", schema: s.modelPatchSchema, exec: (c, p) => c.patchModel(id(p), p.body as Parameters<OrchidClient["patchModel"]>[1], scopeOf(p)) },
  { operationId: "MLModels_GetMetrics", name: "ml_models_get_metrics", description: "Retrieve the operational metrics collected for a Model within a date range.", schema: s.modelMetricsSchema, exec: (c, p) => c.getModelMetrics(id(p), { ...scopeOf(p), startDate: p.startDate, endDate: p.endDate }) },
  { operationId: "Operations_Get", name: "operations_get", description: "Get the status of an asynchronous operation by operation id.", schema: s.operationIdSchema, exec: (c, p) => c.getOperation(id(p), scopeOf(p)) },
  { operationId: "Services_ListQuery", name: "services_list_query", description: "Query the list of deployed Services in a workspace.", schema: s.servicesListSchema, exec: (c, p) => c.listServices({ ...scopeOf(p), imageId: p.imageId, imageName: p.imageName, modelId: p.modelId, modelName: p.modelName, name: p.name, count: p.count, computeType: p.computeType, skipToken: p.skipToken, tags: p.tags, properties: p.properties, expand: p.expand, orderby: p.orderby }) },
  { operationId: "Services_Create", name: "services_create", description: "Create a Service with the specified payload; the response is accepted asynchronously (202).", schema: s.serviceCreateSchema, exec: async (c, p) => { await c.createService(p.body as Parameters<OrchidClient["createService"]>[0], scopeOf(p)); } },
  { operationId: "Services_Delete", name: "services_delete", description: "Delete a specific Service from a workspace.", schema: s.serviceIdSchema, exec: async (c, p) => { await c.deleteService(id(p), scopeOf(p)); } },
  { operationId: "Services_QueryById", name: "services_query_by_id", description: "Get a Service by Id, optionally expanding its Model details.", schema: s.serviceGetSchema, exec: (c, p) => c.getService(id(p), { ...scopeOf(p), expand: p.expand }) },
  { operationId: "Services_Patch", name: "services_patch", description: "Patch a specific Service with RFC 6902 JSON Patch operations.", schema: s.servicePatchSchema, exec: async (c, p) => { await c.patchService(id(p), p.body as Parameters<OrchidClient["patchService"]>[1], scopeOf(p)); } },
  { operationId: "Services_ListServiceKeys", name: "services_list_service_keys", description: "List the primary and secondary keys of a Service.", schema: s.serviceIdSchema, exec: (c, p) => c.listServiceKeys(id(p), scopeOf(p)) },
  { operationId: "Services_RegenerateServiceKeys", name: "services_regenerate_service_keys", description: "Regenerate and return the keys of a Service.", schema: s.serviceRegenerateSchema, exec: (c, p) => c.regenerateServiceKeys(id(p), p.body as Parameters<OrchidClient["regenerateServiceKeys"]>[1], scopeOf(p)) },
  { operationId: "Services_GetServiceToken", name: "services_get_service_token", description: "Generate an access token that can be used for calling a Service.", schema: s.serviceIdSchema, exec: (c, p) => c.getServiceToken(id(p), scopeOf(p)) },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const byId = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));
  return TOOL_ROWS.map((row): McpTool => {
    const endpoint = byId.get(row.operationId);
    return {
      name: row.name,
      description: row.description,
      method: endpoint?.method ?? "GET",
      path: endpoint?.path ?? "",
      operationId: row.operationId,
      inputSchema: row.schema,
      handler: (input: unknown) =>
        run(row.schema, input, (parsed) => row.exec(client, parsed as ToolInput)),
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
