import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessBoundaryRule,
  type ClientOptions,
  type ExchangeTokenRequest,
  type ExchangeTokenResponse,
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

/** Semantic MCP server exposing every operation of the Security Token Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-sts-v1beta-openapi";
const SERVER_VERSION = "v1beta";

const GRANT_TYPE = "urn:ietf:params:oauth:grant-type:token-exchange";
const ACCESS_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:access_token";

const commonSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)."),
  accessToken: z.string().min(1).optional().describe("OAuth access token (access_token)."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key for the request."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().min(1).max(40).optional().describe("Opaque quota identifier."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (upload_protocol)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (uploadType)."),
};

const exchangeTokenSchema = z
  .object({
    audience: z
      .string()
      .min(1)
      .optional()
      .describe("Full resource name of the workload identity pool provider."),
    grantType: z
      .string()
      .min(1)
      .optional()
      .describe(`Grant type; must be ${GRANT_TYPE}.`),
    options: z
      .string()
      .max(4096)
      .optional()
      .describe("Serialized JSON Options object (access boundary, audiences, user project)."),
    requestedTokenType: z
      .string()
      .min(1)
      .optional()
      .describe(`Requested token type; must be ${ACCESS_TOKEN_TYPE}.`),
    scope: z.string().optional().describe("Space-delimited OAuth 2.0 scopes."),
    subjectToken: z.string().min(1).optional().describe("The input token being exchanged."),
    subjectTokenType: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Type of the subject token: jwt, id_token, aws4_request or access_token (RFC 8693 URNs)."
      ),
    ...commonSchema,
  })
  .strict();

const accessBoundaryRuleSchema = z
  .object({
    availabilityCondition: z
      .object({
        description: z.string().optional(),
        expression: z.string().optional(),
        location: z.string().optional(),
        title: z.string().optional(),
      })
      .strict()
      .optional(),
    availablePermissions: z.array(z.string().min(1)).optional(),
    availableResource: z.string().min(1).optional(),
  })
  .strict();

const exchangeAccessTokenSchema = z
  .object({
    subjectToken: z
      .string()
      .min(1)
      .describe("Google-issued short-lived access token to downscope."),
    accessBoundaryRules: z
      .array(accessBoundaryRuleSchema)
      .max(10)
      .optional()
      .describe("Up to 10 access boundary rules applied to the token."),
    audiences: z
      .array(z.string().min(1).max(262))
      .max(5)
      .optional()
      .describe("Intended audiences of the credential."),
    userProject: z.string().min(1).max(32).optional().describe("Project for quota and billing."),
    ...commonSchema,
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

function splitCommon(parsed: z.infer<typeof exchangeTokenSchema>): Record<string, unknown> {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "sts_exchange_token",
      description:
        "Exchange an external credential (OIDC JWT, AWS, or Google access token) for a short-lived Google OAuth 2.0 access token via POST /v1beta/token.",
      method: "POST",
      path: "/v1beta/token",
      operationId: "sts.token",
      inputSchema: exchangeTokenSchema,
      handler: (input) =>
        run(exchangeTokenSchema, input, async (parsed): Promise<ExchangeTokenResponse> => {
          const body: ExchangeTokenRequest = {
            audience: parsed.audience,
            grantType: parsed.grantType,
            options: parsed.options,
            requestedTokenType: parsed.requestedTokenType,
            scope: parsed.scope,
            subjectToken: parsed.subjectToken,
            subjectTokenType: parsed.subjectTokenType,
          };
          return client.exchangeToken(body, splitCommon(parsed));
        }),
    },
    {
      name: "sts_exchange_access_token",
      description:
        "Apply a Credential Access Boundary (downscoping) to an existing Google access token via POST /v1beta/token.",
      method: "POST",
      path: "/v1beta/token",
      operationId: "sts.token",
      inputSchema: exchangeAccessTokenSchema,
      handler: (input) =>
        run(exchangeAccessTokenSchema, input, async (parsed): Promise<ExchangeTokenResponse> => {
          const rules: AccessBoundaryRule[] = parsed.accessBoundaryRules ?? [];
          const boundary =
            rules.length > 0 || parsed.userProject !== undefined || parsed.audiences !== undefined
              ? {
                  accessBoundary: rules.length > 0 ? { accessBoundaryRules: rules } : undefined,
                  audiences: parsed.audiences,
                  userProject: parsed.userProject,
                }
              : {};
          return client.exchangeAccessToken(parsed.subjectToken, boundary, splitCommon(parsed));
        }),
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

export type {
  AccessBoundaryRule,
  ClientOptions,
  CommonParams,
  ExchangeTokenRequest,
  ExchangeTokenResponse,
} from "./client";
