import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the WireMock admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wiremock.org-admin-2.35.0-openapi";
const SERVER_VERSION = "0.0.1";

const jsonBody = z.record(z.unknown()).describe("JSON request body forwarded verbatim to the admin API");
const idField = z.string().min(1);

const emptySchema = z.object({}).strict();
const idSchema = z.object({ stubMappingId: idField.describe("The UUID of the stub mapping") }).strict();
const requestIdSchema = z.object({ requestId: idField.describe("The UUID of the logged request") }).strict();
const listMappingsSchema = z
  .object({
    limit: z.number().int().min(0).optional().describe("The maximum number of results to return"),
    offset: z.number().int().min(0).optional().describe("The start index of the results to return"),
  })
  .strict();
const listRequestsSchema = z
  .object({
    limit: z.string().min(1).optional().describe("The maximum number of results to return"),
    since: z.string().min(1).optional().describe("Only return logged requests after this date"),
  })
  .strict();
const bodySchema = z.object({ body: jsonBody }).strict();
const updateMappingSchema = z.object({ stubMappingId: idField, body: jsonBody }).strict();
const settingsSchema = z
  .object({
    fixedDelay: z.number().min(0).optional().describe("Fixed response delay in milliseconds"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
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

function noBodyOperation(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  execute: () => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: emptySchema,
    handler: (input) => run(emptySchema, input, () => execute()),
  };
}

function bodyOperation(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  execute: (body: Record<string, unknown>) => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: bodySchema,
    handler: (input) => run(bodySchema, input, (parsed) => execute(parsed.body)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_stub_mappings",
      description: "Get all stub mappings, optionally paginated, from GET /__admin/mappings.",
      method: "GET",
      path: "/__admin/mappings",
      operationId: "getStubMappings",
      inputSchema: listMappingsSchema,
      handler: (input) => run(listMappingsSchema, input, (parsed) => client.getStubMappings(parsed)),
    },
    bodyOperation(
      "create_stub_mapping",
      "Create a new stub mapping from POST /__admin/mappings.",
      "POST",
      "/__admin/mappings",
      "createStubMapping",
      (body) => client.createStubMapping(body)
    ),
    noBodyOperation(
      "delete_all_stub_mappings",
      "Delete every stub mapping from DELETE /__admin/mappings.",
      "DELETE",
      "/__admin/mappings",
      "deleteAllStubMappings",
      () => client.deleteAllStubMappings()
    ),
    bodyOperation(
      "find_stub_mappings_by_metadata",
      "Find stubs by matching their metadata from POST /__admin/mappings/find-by-metadata.",
      "POST",
      "/__admin/mappings/find-by-metadata",
      "findStubMappingsByMetadata",
      (body) => client.findStubMappingsByMetadata(body)
    ),
    bodyOperation(
      "import_stub_mappings",
      "Import stub mappings into the backing store from POST /__admin/mappings/import.",
      "POST",
      "/__admin/mappings/import",
      "importStubMappings",
      (body) => client.importStubMappings(body)
    ),
    bodyOperation(
      "remove_stub_mappings_by_metadata",
      "Delete stub mappings matching metadata from POST /__admin/mappings/remove-by-metadata.",
      "POST",
      "/__admin/mappings/remove-by-metadata",
      "removeStubMappingsByMetadata",
      (body) => client.removeStubMappingsByMetadata(body)
    ),
    noBodyOperation(
      "reset_stub_mappings",
      "Restore stub mappings to their defaults from POST /__admin/mappings/reset.",
      "POST",
      "/__admin/mappings/reset",
      "resetStubMappings",
      () => client.resetStubMappings()
    ),
    noBodyOperation(
      "save_stub_mappings",
      "Persist stub mappings to the backing store from POST /__admin/mappings/save.",
      "POST",
      "/__admin/mappings/save",
      "saveStubMappings",
      () => client.saveStubMappings()
    ),
    {
      name: "get_stub_mapping",
      description: "Get a stub mapping by ID from GET /__admin/mappings/{stubMappingId}.",
      method: "GET",
      path: "/__admin/mappings/{stubMappingId}",
      operationId: "getStubMapping",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (parsed) => client.getStubMapping(parsed.stubMappingId)),
    },
    {
      name: "update_stub_mapping",
      description: "Update a stub mapping by ID from PUT /__admin/mappings/{stubMappingId}.",
      method: "PUT",
      path: "/__admin/mappings/{stubMappingId}",
      operationId: "updateStubMapping",
      inputSchema: updateMappingSchema,
      handler: (input) =>
        run(updateMappingSchema, input, (parsed) => client.updateStubMapping(parsed.stubMappingId, parsed.body)),
    },
    {
      name: "delete_stub_mapping",
      description: "Delete a stub mapping by ID from DELETE /__admin/mappings/{stubMappingId}.",
      method: "DELETE",
      path: "/__admin/mappings/{stubMappingId}",
      operationId: "deleteStubMapping",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (parsed) => client.deleteStubMapping(parsed.stubMappingId)),
    },
    bodyOperation(
      "find_near_misses_for_request",
      "Find near misses for a specific request from POST /__admin/near-misses/request.",
      "POST",
      "/__admin/near-misses/request",
      "findNearMissesForRequest",
      (body) => client.findNearMissesForRequest(body)
    ),
    bodyOperation(
      "find_near_misses_for_request_pattern",
      "Find near misses for a request pattern from POST /__admin/near-misses/request-pattern.",
      "POST",
      "/__admin/near-misses/request-pattern",
      "findNearMissesForRequestPattern",
      (body) => client.findNearMissesForRequestPattern(body)
    ),
    bodyOperation(
      "take_snapshot_recording",
      "Take a snapshot recording from POST /__admin/recordings/snapshot.",
      "POST",
      "/__admin/recordings/snapshot",
      "takeSnapshotRecording",
      (body) => client.takeSnapshotRecording(body)
    ),
    bodyOperation(
      "start_recording",
      "Begin recording stub mappings from POST /__admin/recordings/start.",
      "POST",
      "/__admin/recordings/start",
      "startRecording",
      (body) => client.startRecording(body)
    ),
    noBodyOperation(
      "get_recording_status",
      "Get the recording status from GET /__admin/recordings/status.",
      "GET",
      "/__admin/recordings/status",
      "getRecordingStatus",
      () => client.getRecordingStatus()
    ),
    noBodyOperation(
      "stop_recording",
      "Stop recording and return captured stub mappings from POST /__admin/recordings/stop.",
      "POST",
      "/__admin/recordings/stop",
      "stopRecording",
      () => client.stopRecording()
    ),
    {
      name: "get_requests",
      description: "List logged requests from GET /__admin/requests.",
      method: "GET",
      path: "/__admin/requests",
      operationId: "getRequests",
      inputSchema: listRequestsSchema,
      handler: (input) => run(listRequestsSchema, input, (parsed) => client.getRequests(parsed)),
    },
    noBodyOperation(
      "delete_all_requests",
      "Empty the request journal from DELETE /__admin/requests.",
      "DELETE",
      "/__admin/requests",
      "deleteAllRequests",
      () => client.deleteAllRequests()
    ),
    bodyOperation(
      "count_requests",
      "Count journal requests matching a pattern from POST /__admin/requests/count.",
      "POST",
      "/__admin/requests/count",
      "countRequests",
      (body) => client.countRequests(body)
    ),
    bodyOperation(
      "find_requests",
      "Find journal requests matching a pattern from POST /__admin/requests/find.",
      "POST",
      "/__admin/requests/find",
      "findRequests",
      (body) => client.findRequests(body)
    ),
    bodyOperation(
      "remove_requests",
      "Remove journal requests matching a pattern from POST /__admin/requests/remove.",
      "POST",
      "/__admin/requests/remove",
      "removeRequests",
      (body) => client.removeRequests(body)
    ),
    bodyOperation(
      "remove_requests_by_metadata",
      "Remove journal requests matching metadata from POST /__admin/requests/remove-by-metadata.",
      "POST",
      "/__admin/requests/remove-by-metadata",
      "removeRequestsByMetadata",
      (body) => client.removeRequestsByMetadata(body)
    ),
    noBodyOperation(
      "reset_requests",
      "Empty the request journal from POST /__admin/requests/reset.",
      "POST",
      "/__admin/requests/reset",
      "resetRequests",
      () => client.resetRequests()
    ),
    noBodyOperation(
      "get_unmatched_requests",
      "Get requests not matched by any stub from GET /__admin/requests/unmatched.",
      "GET",
      "/__admin/requests/unmatched",
      "getUnmatchedRequests",
      () => client.getUnmatchedRequests()
    ),
    noBodyOperation(
      "get_unmatched_requests_near_misses",
      "Near misses for all unmatched requests from GET /__admin/requests/unmatched/near-misses.",
      "GET",
      "/__admin/requests/unmatched/near-misses",
      "getUnmatchedRequestsNearMisses",
      () => client.getUnmatchedRequestsNearMisses()
    ),
    {
      name: "get_request",
      description: "Get a logged request by ID from GET /__admin/requests/{requestId}.",
      method: "GET",
      path: "/__admin/requests/{requestId}",
      operationId: "getRequest",
      inputSchema: requestIdSchema,
      handler: (input) => run(requestIdSchema, input, (parsed) => client.getRequest(parsed.requestId)),
    },
    {
      name: "delete_request",
      description: "Delete a logged request by ID from DELETE /__admin/requests/{requestId}.",
      method: "DELETE",
      path: "/__admin/requests/{requestId}",
      operationId: "deleteRequest",
      inputSchema: requestIdSchema,
      handler: (input) => run(requestIdSchema, input, (parsed) => client.deleteRequest(parsed.requestId)),
    },
    noBodyOperation("reset_all", "Reset mappings and the request journal from POST /__admin/reset.", "POST", "/__admin/reset", "resetAll", () =>
      client.resetAll()
    ),
    noBodyOperation("get_scenarios", "Get all scenarios from GET /__admin/scenarios.", "GET", "/__admin/scenarios", "getScenarios", () =>
      client.getScenarios()
    ),
    noBodyOperation(
      "reset_scenarios",
      "Reset the state of all scenarios from POST /__admin/scenarios/reset.",
      "POST",
      "/__admin/scenarios/reset",
      "resetScenarios",
      () => client.resetScenarios()
    ),
    {
      name: "update_settings",
      description: "Update global settings from POST /__admin/settings.",
      method: "POST",
      path: "/__admin/settings",
      operationId: "updateSettings",
      inputSchema: settingsSchema,
      handler: (input) => run(settingsSchema, input, (parsed) => client.updateSettings(parsed)),
    },
    noBodyOperation("shutdown", "Shut the WireMock server down from POST /__admin/shutdown.", "POST", "/__admin/shutdown", "shutdown", () =>
      client.shutdown()
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
