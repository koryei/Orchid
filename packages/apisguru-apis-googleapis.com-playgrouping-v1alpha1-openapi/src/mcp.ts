import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreateOrUpdateTagsResponse,
  type Tag,
  type VerifyTokenResponse,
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

/** Semantic MCP server exposing every operation of the Google Play Grouping API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-playgrouping-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const globalQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector for partial response fields"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented, line-broken response"),
  quotaUser: z.string().min(1).optional().describe("Quota bucket for server-side apps"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const tagSchema = z
  .object({
    booleanValue: z.boolean().optional().describe("A boolean value of the tag"),
    int64Value: z.string().regex(/^-?\d+$/).optional().describe("A signed 64-bit integer value"),
    key: z.string().min(1).optional().describe("Required. Key for the tag"),
    stringValue: z.string().optional().describe("A string value of the tag"),
    timeValue: z.string().min(1).optional().describe("A time value (RFC 3339 timestamp)"),
  })
  .strict();

const createOrUpdateTagsSchema = z
  .object({
    appPackage: z
      .string()
      .min(1)
      .describe("Required. App whose tags are being manipulated. Format: apps/{package_name}"),
    token: z.string().min(1).describe("Required. Token for the tags. Format: tokens/{token}"),
    body: z
      .object({ tags: z.array(tagSchema).optional().describe("Tags to be inserted or updated") })
      .strict()
      .optional()
      .describe("CreateOrUpdateTagsRequest payload"),
    ...globalQueryShape,
  })
  .strict();

const verifyTokenSchema = z
  .object({
    appPackage: z
      .string()
      .min(1)
      .describe("Required. App the token belongs to. Format: apps/{package_name}"),
    token: z.string().min(1).describe("Required. The token to be verified. Format: tokens/{token}"),
    body: z
      .object({
        persona: z
          .string()
          .min(1)
          .optional()
          .describe("Required. Persona represented by the token. Format: personas/{persona}"),
      })
      .strict()
      .optional()
      .describe("VerifyTokenRequest payload"),
    ...globalQueryShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

function tagSummary(tags: readonly Tag[] | undefined): string {
  if (!tags || tags.length === 0) {
    return "no tags";
  }
  return tags.map((tag) => tag.key ?? "unnamed").join(",");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "playgrouping_apps_tokens_tags_create_or_update",
      description:
        "Create or update tags for the user and app represented by the given token (POST /v1alpha1/{appPackage}/{token}/tags:createOrUpdate).",
      method: "POST",
      path: "/v1alpha1/{appPackage}/{token}/tags:createOrUpdate",
      operationId: "playgrouping.apps.tokens.tags.createOrUpdate",
      inputSchema: createOrUpdateTagsSchema,
      handler: (input) =>
        run(createOrUpdateTagsSchema, input, async (parsed): Promise<string> => {
          const result: CreateOrUpdateTagsResponse = await client.createOrUpdateTags({
            appPackage: parsed.appPackage,
            token: parsed.token,
            body: parsed.body,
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
          });
          return `updated tags: ${tagSummary(result.tags ?? parsed.body?.tags)}`;
        }),
    },
    {
      name: "playgrouping_apps_tokens_verify",
      description:
        "Verify an API token by asserting the app and persona it belongs to (POST /v1alpha1/{appPackage}/{token}:verify). A token must be verified before it can manipulate user tags.",
      method: "POST",
      path: "/v1alpha1/{appPackage}/{token}:verify",
      operationId: "playgrouping.apps.tokens.verify",
      inputSchema: verifyTokenSchema,
      handler: (input) =>
        run(verifyTokenSchema, input, async (parsed): Promise<string> => {
          const result: VerifyTokenResponse = await client.verifyToken({
            appPackage: parsed.appPackage,
            token: parsed.token,
            body: parsed.body,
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
          });
          return `token verified for ${parsed.appPackage}/${parsed.token}: ${JSON.stringify(result)}`;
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

export type { ClientOptions };
