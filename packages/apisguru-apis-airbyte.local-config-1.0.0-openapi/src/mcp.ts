/**
 * Semantic MCP (Model Context Protocol) server surface for the Airbyte
 * Configuration API (1.0.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AirbyteClient}.
 * The tools are generated from {@link SDK_ENDPOINTS}: the tool name, the
 * description and the schema are all derived from the row, so the table stays
 * the single source of truth.
 *
 * Tool arguments are untrusted: each handler runs the payload guard from
 * `./security` (prototype-pollution keys, cycles, oversized or deeply nested
 * input) before the strict Zod schema is applied.
 */
import { z } from "zod";
import { AirbyteClient, SDK_ENDPOINTS } from "./client";
import { assertSafePayload } from "./security";

/** A single MCP tool exposing one configuration API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AirbyteClient) => Promise<unknown>;
}

// ---- shared input schemas --------------------------------------------------

const noArgs = z.object({}).strict();

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body, as documented by the OpenAPI requestBody schema");

const optionalBody = z.object({ body: jsonBody.optional() }).strict();

function body<T extends z.ZodTypeAny>(schema: T): z.ZodObject<{ body: T }> {
  return z.object({ body: schema }).strict();
}

const uuid = z.string().uuid();
const workspaceIdBody = z.object({ workspaceId: uuid }).strict();
const connectionIdBody = z.object({ connectionId: uuid }).strict();
const sourceIdBody = z.object({ sourceId: uuid }).strict();
const destinationIdBody = z.object({ destinationId: uuid }).strict();
const operationIdBody = z.object({ operationId: uuid }).strict();
const jobIdBody = z.object({ id: z.number().int().nonnegative() }).strict();
const slugBody = z
  .object({ slug: z.string().min(1).max(256).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/) })
  .strict();
const logsBody = z.object({ logType: z.enum(["server", "scheduler"]) }).strict();
const attemptBody = z
  .object({ jobId: z.number().int().nonnegative(), attemptNumber: z.number().int().nonnegative() })
  .passthrough();

/**
 * Schema kinds. `n` takes no input, `b`/`o`/`a` wrap the JSON body under a
 * `body` key, and every other kind is a strict object forwarded verbatim:
 * `w` workspace, `c` connection, `s` source, `d` destination, `p` operation,
 * `j` job, `g` slug, `l` logs, `f` feedback.
 */
const SCHEMAS: Record<string, z.ZodTypeAny> = {
  n: noArgs,
  b: body(jsonBody),
  o: optionalBody,
  a: body(attemptBody),
  w: workspaceIdBody,
  c: connectionIdBody,
  s: sourceIdBody,
  d: destinationIdBody,
  p: operationIdBody,
  j: jobIdBody,
  g: slugBody,
  l: logsBody,
  f: workspaceIdBody,
};

/** Non-default schema kind per operation; anything absent is a JSON body. */
const KINDS: Record<string, string> = {
  saveStats: "a",
  saveSyncConfig: "a",
  setWorkflowInAttempt: "a",
  deleteConnection: "c",
  getConnection: "c",
  resetConnection: "c",
  syncConnection: "c",
  listConnectionsForWorkspace: "w",
  listAllConnectionsForWorkspace: "w",
  createCustomDestinationDefinition: "o",
  listDestinationDefinitionsForWorkspace: "o",
  listPrivateDestinationDefinitions: "o",
  listDestinationDefinitions: "n",
  listLatestDestinationDefinitions: "n",
  checkConnectionToDestination: "d",
  deleteDestination: "d",
  getDestination: "d",
  listDestinationsForWorkspace: "w",
  getHealthCheck: "n",
  getOpenApiSpec: "n",
  cancelJob: "j",
  getJobInfo: "j",
  getJobDebugInfo: "j",
  getJobInfoLight: "j",
  getLastReplicationJob: "c",
  getAttemptNormalizationStatusesForJob: "o",
  getLogs: "l",
  deleteOperation: "p",
  getOperation: "p",
  listOperationsForConnection: "c",
  createCustomSourceDefinition: "o",
  listSourceDefinitionsForWorkspace: "o",
  listPrivateSourceDefinitions: "o",
  updateSourceDefinition: "o",
  listSourceDefinitions: "n",
  listLatestSourceDefinitions: "n",
  checkConnectionToSource: "s",
  deleteSource: "s",
  getSource: "s",
  getMostRecentSourceActorCatalog: "s",
  listSourcesForWorkspace: "w",
  getState: "c",
  webBackendCheckUpdates: "n",
  webBackendListGeographies: "n",
  listWorkspaces: "n",
  getStateType: "c",
  webBackendGetWorkspaceState: "o",
  deleteWorkspace: "w",
  getWorkspace: "w",
  getWorkspaceByConnectionId: "c",
  getWorkspaceBySlug: "g",
  updateWorkspaceFeedback: "f",
};

/** `getHealthCheck` becomes `get_health_check`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `getHealthCheck` becomes `Get health check`. */
function describe(operationId: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Extracts the payload forwarded to the SDK client from validated input. */
function payload(kind: string, input: Record<string, unknown>): unknown {
  if (kind === "n") {
    return undefined;
  }
  if (kind === "b" || kind === "o" || kind === "a") {
    return input.body;
  }
  return input;
}

type Operation = (body?: unknown) => Promise<unknown>;

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const kind = KINDS[endpoint.operationId] ?? "b";
  const inputSchema = SCHEMAS[kind] ?? jsonBody;
  return {
    name: toolName(endpoint.operationId),
    description: describe(endpoint.operationId),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (args: unknown, client: AirbyteClient): Promise<unknown> => {
      assertSafePayload(args);
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      const operation = (client as unknown as Record<string, Operation>)[endpoint.operationId];
      if (operation === undefined) {
        throw new Error(`Unknown SDK operation: ${endpoint.operationId}`);
      }
      return operation.call(client, payload(kind, parsed));
    },
  };
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AirbyteClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
