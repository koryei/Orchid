import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Certs,
  type DeviceCode,
  type OpenidDiscovery,
  type Token,
  type UserInfo,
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

/** Semantic MCP server exposing every operation of the Twilio OAuth API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_oauth_v1-1.53.0-openapi";
const SERVER_VERSION = "1.53.0";

const emptySchema = z.object({}).strict();

const deviceCodeSchema = z
  .object({
    ClientSid: z.string().min(1).describe("A 34 character string that uniquely identifies this OAuth App."),
    Scopes: z.array(z.string().min(1)).min(1).describe("An array of scopes for authorization request."),
    Audiences: z
      .array(z.string().min(1))
      .optional()
      .describe("An array of intended audiences for token requests."),
  })
  .strict();

const tokenSchema = z
  .object({
    GrantType: z
      .string()
      .min(1)
      .describe("Grant type representing the resource owner's authorization."),
    ClientSid: z.string().min(1).describe("A 34 character string that uniquely identifies this OAuth App."),
    ClientSecret: z.string().min(1).optional().describe("The credential for a confidential OAuth App."),
    Code: z.string().min(1).optional().describe("JWT token related to the authorization code grant type."),
    CodeVerifier: z.string().min(1).optional().describe("A cryptographically generated PKCE code verifier."),
    DeviceCode: z.string().min(1).optional().describe("JWT token related to the device code grant type."),
    DeviceId: z
      .string()
      .min(1)
      .optional()
      .describe("The Id of the device associated with the refresh token."),
    RefreshToken: z.string().min(1).optional().describe("JWT token related to the refresh token grant type."),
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
      name: "fetch_openid_discovery",
      description:
        "Fetch configuration details about the OpenID Connect Authorization Server (GET /v1/.well-known/openid-configuration).",
      method: "GET",
      path: "/v1/.well-known/openid-configuration",
      operationId: "FetchOpenidDiscovery",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OpenidDiscovery> => client.fetchOpenidDiscovery()),
    },
    {
      name: "fetch_certs",
      description: "Fetches the public JSON Web Key Set used to verify Twilio-issued tokens (GET /v1/certs).",
      method: "GET",
      path: "/v1/certs",
      operationId: "FetchCerts",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Certs> => client.fetchCerts()),
    },
    {
      name: "create_device_code",
      description:
        "Issue a device verification code and user code for the device authorization grant (POST /v1/device/code).",
      method: "POST",
      path: "/v1/device/code",
      operationId: "CreateDeviceCode",
      inputSchema: deviceCodeSchema,
      handler: (input) =>
        run(deviceCodeSchema, input, async (parsed): Promise<DeviceCode> =>
          client.createDeviceCode({
            ClientSid: parsed.ClientSid,
            Scopes: parsed.Scopes,
            Audiences: parsed.Audiences,
          })
        ),
    },
    {
      name: "create_token",
      description:
        "Issue a new Access token (optionally identity_token and refresh_token) in exchange for an OAuth grant (POST /v1/token).",
      method: "POST",
      path: "/v1/token",
      operationId: "CreateToken",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (parsed): Promise<Token> =>
          client.createToken({
            GrantType: parsed.GrantType,
            ClientSid: parsed.ClientSid,
            ClientSecret: parsed.ClientSecret,
            Code: parsed.Code,
            CodeVerifier: parsed.CodeVerifier,
            DeviceCode: parsed.DeviceCode,
            DeviceId: parsed.DeviceId,
            RefreshToken: parsed.RefreshToken,
          })
        ),
    },
    {
      name: "fetch_user_info",
      description:
        "Retrieve the consented UserInfo and other claims about the logged-in subject (GET /v1/userinfo).",
      method: "GET",
      path: "/v1/userinfo",
      operationId: "FetchUserInfo",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<UserInfo> => client.fetchUserInfo()),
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
