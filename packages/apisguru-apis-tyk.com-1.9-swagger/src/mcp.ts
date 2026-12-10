import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type OAuthClient,
  type OAuthTokenResponse,
  type StatusResponse,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Tyk Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tyk.com-1.9-swagger";
const SERVER_VERSION = "1.9.0";

const jsonObjectSchema = z.record(z.string(), z.unknown());

const apiIdSchema = z.string().min(1).describe("API ID");

const apiDefinitionSchema = z
  .object({
    definition: jsonObjectSchema.describe("Tyk API Definition object"),
  })
  .strict();

const sessionSchema = z
  .object({
    session: jsonObjectSchema.describe("Tyk Session Object (key rules)"),
  })
  .strict();

const keyIdSchema = z.string().min(1).describe("Access token / key ID");

const noParamsSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listApis = z.object({}).strict();
  const createApi = apiDefinitionSchema;
  const apiId = z.object({ apiID: apiIdSchema }).strict();
  const updateApi = z
    .object({ apiID: apiIdSchema, definition: jsonObjectSchema.describe("Tyk API Definition object") })
    .strict();
  const health = z.object({ api_id: z.string().min(1).describe("API ID to query") }).strict();
  const listKeys = z.object({ api_id: z.string().min(1).describe("Back-end to target") }).strict();
  const createKey = z
    .object({
      session: jsonObjectSchema.describe("Tyk Session Object"),
      suppress_reset: z
        .number()
        .int()
        .optional()
        .describe("Set to 1 to keep the live quota counter untouched"),
    })
    .strict();
  const addKey = z.object({ keyId: keyIdSchema, session: jsonObjectSchema }).strict();
  const updateKey = z
    .object({
      keyId: keyIdSchema,
      session: jsonObjectSchema,
      api_id: z.string().min(1).describe("Back-end to target"),
      suppress_reset: z.number().int().optional(),
    })
    .strict();
  const deleteKey = z.object({ keyId: keyIdSchema, api_id: z.string().min(1) }).strict();
  const authorizeClient = z
    .object({
      response_type: z.string().min(1).describe("`code` or `token`"),
      client_id: z.string().min(1),
      redirect_uri: z.string().min(1),
      key_rules: z.string().min(1).describe("Form-encoded Session Object"),
    })
    .strict();
  const createOAuthClient = z
    .object({ api_id: z.string().optional(), redirect_uri: z.string().optional() })
    .strict();
  const oauthClients = z.object({ apiId: z.string().min(1) }).strict();
  const deleteOAuthClient = z
    .object({ apiId: z.string().min(1), clientId: z.string().min(1) })
    .strict();
  const revokeRefresh = z
    .object({ keyId: keyIdSchema, apiID: z.string().min(1) })
    .strict();

  return [
    {
      name: "list_apis",
      description: "List every live API Definition on the gateway (GET /tyk/apis/).",
      method: "GET",
      path: "/tyk/apis/",
      operationId: "listApis",
      inputSchema: listApis,
      handler: (input) =>
        run(listApis, input, async (): Promise<readonly JsonObject[]> => client.listApis()),
    },
    {
      name: "create_api",
      description: "Create a new API Definition on the gateway (POST /tyk/apis/).",
      method: "POST",
      path: "/tyk/apis/",
      operationId: "createApi",
      inputSchema: createApi,
      handler: (input) =>
        run(createApi, input, async (parsed): Promise<StatusResponse> =>
          client.createApi(parsed.definition)
        ),
    },
    {
      name: "get_api",
      description: "Fetch a single API Definition by ID (GET /tyk/apis/{apiID}).",
      method: "GET",
      path: "/tyk/apis/{apiID}",
      operationId: "getApi",
      inputSchema: apiId,
      handler: (input) =>
        run(apiId, input, async (parsed): Promise<JsonObject> => client.getApi(parsed.apiID)),
    },
    {
      name: "update_api",
      description: "Update an existing API Definition (PUT /tyk/apis/{apiID}).",
      method: "PUT",
      path: "/tyk/apis/{apiID}",
      operationId: "updateApi",
      inputSchema: updateApi,
      handler: (input) =>
        run(updateApi, input, async (parsed): Promise<StatusResponse> =>
          client.updateApi(parsed.apiID, parsed.definition)
        ),
    },
    {
      name: "delete_api",
      description: "Delete an API Definition by ID (DELETE /tyk/apis/{apiID}).",
      method: "DELETE",
      path: "/tyk/apis/{apiID}",
      operationId: "deleteApi",
      inputSchema: apiId,
      handler: (input) =>
        run(apiId, input, async (parsed): Promise<StatusResponse> => client.deleteApi(parsed.apiID)),
    },
    {
      name: "get_health",
      description: "Read health-check metrics for a recorded API (GET /tyk/health/).",
      method: "GET",
      path: "/tyk/health/",
      operationId: "getHealth",
      inputSchema: health,
      handler: (input) =>
        run(health, input, async (parsed) => client.getHealth(parsed.api_id)),
    },
    {
      name: "list_keys",
      description: "List key IDs for a back end (GET /tyk/keys/).",
      method: "GET",
      path: "/tyk/keys/",
      operationId: "listKeys",
      inputSchema: listKeys,
      handler: (input) =>
        run(listKeys, input, async (parsed) => client.listKeys(parsed.api_id)),
    },
    {
      name: "create_key",
      description: "Create a key from a session object (POST /tyk/keys/create).",
      method: "POST",
      path: "/tyk/keys/create",
      operationId: "createKey",
      inputSchema: createKey,
      handler: (input) =>
        run(createKey, input, async (parsed): Promise<StatusResponse> =>
          client.createKey(parsed.session, { suppressReset: parsed.suppress_reset })
        ),
    },
    {
      name: "add_key",
      description: "Add a key with a pre-specified ID (POST /tyk/keys/{keyId}).",
      method: "POST",
      path: "/tyk/keys/{keyId}",
      operationId: "addKey",
      inputSchema: addKey,
      handler: (input) =>
        run(addKey, input, async (parsed): Promise<StatusResponse> =>
          client.addKey(parsed.keyId, parsed.session)
        ),
    },
    {
      name: "update_key",
      description: "Overwrite an existing key (PUT /tyk/keys/{keyId}).",
      method: "PUT",
      path: "/tyk/keys/{keyId}",
      operationId: "updateKey",
      inputSchema: updateKey,
      handler: (input) =>
        run(updateKey, input, async (parsed): Promise<StatusResponse> =>
          client.updateKey(parsed.keyId, parsed.session, {
            apiId: parsed.api_id,
            suppressReset: parsed.suppress_reset,
          })
        ),
    },
    {
      name: "delete_key",
      description: "Destroy a key and its metadata (DELETE /tyk/keys/{keyId}).",
      method: "DELETE",
      path: "/tyk/keys/{keyId}",
      operationId: "deleteKey",
      inputSchema: deleteKey,
      handler: (input) =>
        run(deleteKey, input, async (parsed): Promise<StatusResponse> =>
          client.deleteKey(parsed.keyId, parsed.api_id)
        ),
    },
    {
      name: "authorize_client",
      description:
        "Complete the OAuth authorisation flow for a client (POST /tyk/oauth/authorize-client/).",
      method: "POST",
      path: "/tyk/oauth/authorize-client/",
      operationId: "authorizeClient",
      inputSchema: authorizeClient,
      handler: (input) =>
        run(authorizeClient, input, async (parsed): Promise<OAuthTokenResponse> =>
          client.authorizeClient(parsed)
        ),
    },
    {
      name: "create_oauth_client",
      description: "Create a new OAuth client (POST /tyk/oauth/clients/create).",
      method: "POST",
      path: "/tyk/oauth/clients/create",
      operationId: "createOAuthClient",
      inputSchema: createOAuthClient,
      handler: (input) =>
        run(createOAuthClient, input, async (parsed): Promise<OAuthClient> =>
          client.createOAuthClient(parsed)
        ),
    },
    {
      name: "list_oauth_clients",
      description: "List the OAuth clients bound to a back end (GET /tyk/oauth/clients/{apiId}).",
      method: "GET",
      path: "/tyk/oauth/clients/{apiId}",
      operationId: "listOAuthClients",
      inputSchema: oauthClients,
      handler: (input) =>
        run(oauthClients, input, async (parsed): Promise<readonly OAuthClient[]> =>
          client.listOAuthClients(parsed.apiId)
        ),
    },
    {
      name: "delete_oauth_client",
      description:
        "Delete an OAuth client (DELETE /tyk/oauth/clients/{apiId}/{clientId}).",
      method: "DELETE",
      path: "/tyk/oauth/clients/{apiId}/{clientId}",
      operationId: "deleteOAuthClient",
      inputSchema: deleteOAuthClient,
      handler: (input) =>
        run(deleteOAuthClient, input, async (parsed): Promise<StatusResponse> =>
          client.deleteOAuthClient(parsed.apiId, parsed.clientId)
        ),
    },
    {
      name: "revoke_refresh_token",
      description: "Invalidate a refresh token (DELETE /tyk/oauth/refresh/{keyId}).",
      method: "DELETE",
      path: "/tyk/oauth/refresh/{keyId}",
      operationId: "revokeRefreshToken",
      inputSchema: revokeRefresh,
      handler: (input) =>
        run(revokeRefresh, input, async (parsed): Promise<StatusResponse> =>
          client.revokeRefreshToken(parsed.keyId, parsed.apiID)
        ),
    },
    {
      name: "reload_gateway",
      description: "Reload the targeted gateway (GET /tyk/reload/).",
      method: "GET",
      path: "/tyk/reload/",
      operationId: "reload",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (): Promise<StatusResponse> => client.reload()),
    },
    {
      name: "reload_group",
      description: "Reload the cluster via the targeted gateway (GET /tyk/reload/group).",
      method: "GET",
      path: "/tyk/reload/group",
      operationId: "reloadGroup",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (): Promise<StatusResponse> => client.reloadGroup()),
    },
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
