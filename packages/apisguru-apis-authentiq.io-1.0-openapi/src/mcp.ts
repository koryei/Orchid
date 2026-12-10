/**
 * Semantic MCP server for the Authentiq Connect API
 * (`apisguru-apis-authentiq.io-1.0-openapi`).
 *
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OrchidClient,
  createClient,
  type AuthorizeParams,
  type Client,
  type TokenParams,
} from "./client.js";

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

/** Semantic MCP server exposing every operation of Authentiq Connect. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-authentiq.io-1.0-openapi";
const SERVER_VERSION = "1.0";

const clientIdSchema = z.string().min(1).max(256).describe("Client identifier");

const authorizeSchema = z
  .object({
    client_id: clientIdSchema.describe("A client ID obtained from the Authentiq Dashboard"),
    response_type: z.string().min(1).describe("OIDC response type, e.g. 'code id_token'"),
    scope: z.string().min(1).describe("Space-separated identity claims; always include 'openid'"),
    redirect_uri: z.string().min(1).describe("Location to redirect to after authentication"),
    state: z.string().min(1).describe("Opaque CSRF-preventing state value"),
    response_mode: z.string().min(1).optional().describe("'query' or 'fragment'"),
    nonce: z.string().min(1).optional().describe("Replay-attack mitigation nonce"),
    display: z.string().min(1).optional().describe("'page', 'popup' or 'modal'"),
    prompt: z.string().min(1).optional().describe("'none', 'login' or 'consent'"),
    max_age: z.number().int().min(0).optional().describe("Allowable seconds since last authentication"),
    ui_locales: z.string().min(1).optional().describe("Preferred space-separated BCP47 language tags"),
  })
  .strict();

const clientBodySchema = z
  .object({
    client_name: z.string().min(1).describe("Human readable client name"),
    client_uri: z.string().min(1).describe("Client homepage URI"),
    application_type: z.string().optional(),
    client_id: z.string().optional(),
    contacts: z.array(z.string()).optional(),
    default_max_age: z.number().int().optional(),
    default_scopes: z.array(z.string()).optional(),
    grant_types: z.array(z.string()).optional(),
    logo_uri: z.string().optional(),
    policy_uri: z.string().optional(),
    redirect_uris: z.array(z.string()).optional(),
    response_types: z.array(z.string()).optional(),
    tos_uri: z.string().optional(),
  })
  .strict();

const clientIdOnlySchema = z.object({ client_id: clientIdSchema }).strict();

const updateClientSchema = z.object({ client_id: clientIdSchema, body: clientBodySchema }).strict();

const tokenSchema = z
  .object({
    client_id: z.string().min(1).describe("The registered client ID"),
    client_secret: z.string().min(1).describe("The registered client ID secret"),
    grant_type: z.string().min(1).describe("Authorization grant type, e.g. authorization_code"),
    code: z.string().min(1).describe("Authorization code from the Authentication endpoint"),
    redirect_uri: z.string().min(1).describe("Redirect URL previously used with /authorize"),
    authorization: z.string().min(1).optional().describe("HTTP Basic authorization header value"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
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
  return [
    {
      name: "authorize",
      description:
        "Start a session with Authentiq Connect to authenticate a user (GET /authorize). Returns the authorization redirect.",
      method: "GET",
      path: "/authorize",
      operationId: "authorize",
      inputSchema: authorizeSchema,
      handler: (input) =>
        run(authorizeSchema, input, async (parsed): Promise<unknown> =>
          client.authorize(parsed as AuthorizeParams)
        ),
    },
    {
      name: "client",
      description: "Retrieve a list of clients registered with this provider (GET /client).",
      method: "GET",
      path: "/client",
      operationId: "client",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Client[]> => client.client()),
    },
    {
      name: "createClient",
      description:
        "Register a new client with this Authentiq Connect provider (POST /client), OIDC Client Registration compatible.",
      method: "POST",
      path: "/client",
      operationId: "createClient",
      inputSchema: clientBodySchema,
      handler: (input) =>
        run(clientBodySchema, input, async (parsed): Promise<unknown> =>
          client.createClient(parsed as Client)
        ),
    },
    {
      name: "clientClient_id",
      description: "Delete a previously registered client (DELETE /client/{client_id}).",
      method: "DELETE",
      path: "/client/{client_id}",
      operationId: "clientClient_id",
      inputSchema: clientIdOnlySchema,
      handler: (input) =>
        run(clientIdOnlySchema, input, async (parsed): Promise<unknown> =>
          client.clientClient_id(parsed.client_id)
        ),
    },
    {
      name: "getClient",
      description: "Retrieve the configuration of a previously registered client (GET /client/{client_id}).",
      method: "GET",
      path: "/client/{client_id}",
      operationId: "getClient",
      inputSchema: clientIdOnlySchema,
      handler: (input) =>
        run(clientIdOnlySchema, input, async (parsed): Promise<Client> => client.getClient(parsed.client_id)),
    },
    {
      name: "updateClient",
      description: "Update the configuration of a previously registered client (PUT /client/{client_id}).",
      method: "PUT",
      path: "/client/{client_id}",
      operationId: "updateClient",
      inputSchema: updateClientSchema,
      handler: (input) =>
        run(updateClientSchema, input, async (parsed): Promise<Client> =>
          client.updateClient(parsed.client_id, parsed.body as Client)
        ),
    },
    {
      name: "token",
      description:
        "Exchange an authorization code for an ID Token or Access Token (POST /token), form-encoded OIDC token request.",
      method: "POST",
      path: "/token",
      operationId: "token",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (parsed): Promise<unknown> => {
          const { authorization, ...params } = parsed;
          return client.token(params as TokenParams, authorization);
        }),
    },
    {
      name: "userInfo",
      description: "Retrieve a user's profile from the OIDC UserInfo endpoint (GET /userinfo).",
      method: "GET",
      path: "/userinfo",
      operationId: "userInfo",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<unknown> => client.userInfo()),
    },
    {
      name: "authorizeIframe",
      description:
        "OpenID Connect Session Management iframe for single sign-on and remote logout notifications (GET /{client_id}/iframe).",
      method: "GET",
      path: "/{client_id}/iframe",
      operationId: "authorizeIframe",
      inputSchema: clientIdOnlySchema,
      handler: (input) =>
        run(clientIdOnlySchema, input, async (parsed): Promise<unknown> =>
          client.authorizeIframe(parsed.client_id)
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(createClient());
