import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CustomApp } from "./client";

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

/** Semantic MCP server exposing every operation of the Play Custom App API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-playcustomapp-v1-openapi";
const SERVER_VERSION = "0.0.1";

const organizationSchema = z
  .object({
    organizationId: z.string().min(1).optional().describe("ID of the organization"),
    organizationName: z
      .string()
      .min(1)
      .optional()
      .describe("Human-readable name of the organization"),
  })
  .strict();

const customAppSchema = z
  .object({
    languageCode: z.string().min(1).optional().describe("Default listing language in BCP 47 format"),
    organizations: z
      .array(organizationSchema)
      .optional()
      .describe("Organizations the custom app is restricted to"),
    packageName: z.string().min(1).optional().describe("Output only. Package name of the created app"),
    title: z.string().min(1).optional().describe("Title for the Android app"),
  })
  .strict();

const createCustomAppSchema = z
  .object({
    account: z.string().min(1).describe("Developer account ID (path parameter)"),
    body: customAppSchema.describe("CustomApp resource to publish"),
    dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key for the calling project"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
    quotaUser: z.string().min(1).max(40).optional().describe("Opaque quota identifier"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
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
      name: "playcustomapp_accounts_custom_apps_create",
      description:
        "Create and publish a custom Android app for a developer account via POST /playcustomapp/v1/accounts/{account}/customApps.",
      method: "POST",
      path: "/playcustomapp/v1/accounts/{account}/customApps",
      operationId: "playcustomapp.accounts.customApps.create",
      inputSchema: createCustomAppSchema,
      handler: (input) =>
        run(createCustomAppSchema, input, async (parsed): Promise<CustomApp> =>
          client.createCustomApp({
            account: parsed.account,
            body: parsed.body,
            dollarXgafv: parsed.dollarXgafv,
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
