import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessTokenData,
  type ClientOptions,
  type DeviceCodeData,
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

/** Semantic MCP server exposing every operation of the NPR Authorization Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-npr.org-authorization-2-swagger";
const SERVER_VERSION = "2";

const grantTypeSchema = z.enum([
  "authorization_code",
  "client_credentials",
  "device_code",
  "password",
  "refresh_token",
  "anonymous_user",
  "third_party",
]);

const thirdPartyServiceSchema = z.enum(["facebook", "google", "microsoft", "janrain", "comcast"]);

const tokenTypeHintSchema = z.enum(["access_token", "refresh_token"]);

const deviceCodeSchema = z
  .object({
    client_id: z.string().min(1).describe("The client's ID"),
    client_secret: z.string().min(1).describe("The client's secret key"),
    scope: z
      .string()
      .min(1)
      .optional()
      .describe("Space-separated list of scopes requested by the application"),
  })
  .strict();

const createTokenSchema = z
  .object({
    grant_type: grantTypeSchema.describe("The type of grant the client is requesting"),
    client_id: z.string().min(1).describe("The client's ID, required for all grant types"),
    client_secret: z.string().min(1).describe("The client's secret, required for all grant types"),
    code: z
      .string()
      .min(1)
      .optional()
      .describe("Authorization code or device code for authorization_code / device_code grants"),
    redirect_uri: z.string().min(1).optional().describe("Redirect URI for the authorization_code grant"),
    username: z.string().min(1).optional().describe("NPR user email for the password grant"),
    password: z.string().min(1).optional().describe("Password for the password grant"),
    service: thirdPartyServiceSchema.optional().describe("Third-party login provider for the third_party grant"),
    refresh_token: z.string().min(1).optional().describe("Refresh token for the refresh_token grant"),
    scope: z.string().min(1).optional().describe("Space-separated list of requested scopes"),
    token_type_hint: tokenTypeHintSchema
      .optional()
      .describe("Hint about the token submitted when trading an access token for a refresh token"),
  })
  .strict();

const revokeTokenSchema = z
  .object({
    authorization: z
      .string()
      .min(1)
      .describe("A client_credentials access token as `Bearer <token>` for the same client application"),
    token: z.string().min(1).describe("The access token or refresh token to revoke"),
    token_type_hint: tokenTypeHintSchema
      .optional()
      .describe("Hint about the submitted token; defaults to access_token"),
  })
  .strict();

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
  return [
    {
      name: "generate_device_code",
      description:
        "Initiate an OAuth2 login flow for limited input devices via POST /v2/device, returning a device code and a user-facing code.",
      method: "POST",
      path: "/v2/device",
      operationId: "generateDeviceCode",
      inputSchema: deviceCodeSchema,
      handler: (input) =>
        run(deviceCodeSchema, input, async (parsed): Promise<DeviceCodeData> =>
          client.generateDeviceCode({
            client_id: parsed.client_id,
            client_secret: parsed.client_secret,
            scope: parsed.scope,
          })
        ),
    },
    {
      name: "create_token",
      description:
        "Create a new OAuth2 access token via POST /v2/token for any supported grant type, returning the access token payload.",
      method: "POST",
      path: "/v2/token",
      operationId: "createToken",
      inputSchema: createTokenSchema,
      handler: (input) =>
        run(createTokenSchema, input, async (parsed): Promise<AccessTokenData> =>
          client.createToken({
            grant_type: parsed.grant_type,
            client_id: parsed.client_id,
            client_secret: parsed.client_secret,
            code: parsed.code,
            redirect_uri: parsed.redirect_uri,
            username: parsed.username,
            password: parsed.password,
            service: parsed.service,
            refresh_token: parsed.refresh_token,
            scope: parsed.scope,
            token_type_hint: parsed.token_type_hint,
          })
        ),
    },
    {
      name: "revoke_token",
      description:
        "Revoke an existing OAuth2 access or refresh token via POST /v2/token/revoke (RFC-7009), using a client_credentials token for authorization.",
      method: "POST",
      path: "/v2/token/revoke",
      operationId: "revokeToken",
      inputSchema: revokeTokenSchema,
      handler: (input) =>
        run(revokeTokenSchema, input, async (parsed): Promise<Record<string, never>> =>
          client.revokeToken(parsed.authorization, {
            token: parsed.token,
            token_type_hint: parsed.token_type_hint,
          })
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
