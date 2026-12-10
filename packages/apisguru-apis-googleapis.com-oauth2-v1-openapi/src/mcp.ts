import { z } from "zod";
import { ApiError, OrchidClient, type Tokeninfo, type Userinfo } from "./client";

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

/** Semantic MCP server exposing every operation of the Google OAuth2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-oauth2-v1-openapi";
const SERVER_VERSION = "1.0.0";

const altSchema = z.literal("json").optional().describe("Data format for the response; only json is supported");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");

const keySchema = z.string().min(1).optional().describe("API key identifying the Google Cloud project");

const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");

const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentation and line breaks");

const quotaUserSchema = z
  .string()
  .min(1)
  .max(40)
  .optional()
  .describe("Opaque string representing a user for quota purposes (max 40 characters)");

const userIpSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Deprecated; please use quotaUser instead");

const commonShape = {
  alt: altSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  userIp: userIpSchema,
};

const tokeninfoInputSchema = z
  .object({
    accessToken: z.string().min(1).optional().describe("The oauth2 access token to inspect"),
    idToken: z.string().min(1).optional().describe("The OpenID Connect ID token to inspect"),
    ...commonShape,
  })
  .strict();

const userinfoInputSchema = z.object({ ...commonShape }).strict();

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
      name: "get_tokeninfo",
      description:
        "Inspect an OAuth2 access token or ID token and return its audience, issuer, granted scopes and expiry (POST /oauth2/v1/tokeninfo).",
      method: "POST",
      path: "/oauth2/v1/tokeninfo",
      operationId: "oauth2.tokeninfo",
      inputSchema: tokeninfoInputSchema,
      handler: (input) =>
        run(tokeninfoInputSchema, input, async (parsed): Promise<Tokeninfo> =>
          client.getTokeninfo({
            accessToken: parsed.accessToken,
            idToken: parsed.idToken,
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "get_userinfo",
      description:
        "Return the profile of the authenticated user: email, name, locale, hosted domain and picture (GET /oauth2/v1/userinfo).",
      method: "GET",
      path: "/oauth2/v1/userinfo",
      operationId: "oauth2.userinfo.get",
      inputSchema: userinfoInputSchema,
      handler: (input) =>
        run(userinfoInputSchema, input, async (parsed): Promise<Userinfo> =>
          client.getUserinfo({
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
          })
        ),
    },
    {
      name: "get_me",
      description:
        "Return the profile of the authenticated user from the v2 userinfo endpoint (GET /userinfo/v2/me).",
      method: "GET",
      path: "/userinfo/v2/me",
      operationId: "oauth2.userinfo.v2.me.get",
      inputSchema: userinfoInputSchema,
      handler: (input) =>
        run(userinfoInputSchema, input, async (parsed): Promise<Userinfo> =>
          client.getMe({
            alt: parsed.alt,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            userIp: parsed.userIp,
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

export type { Tokeninfo, Userinfo };
