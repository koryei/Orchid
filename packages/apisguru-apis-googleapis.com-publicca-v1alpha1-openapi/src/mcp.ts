import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ExternalAccountKey } from "./client";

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

/** Semantic MCP server exposing every operation of the Public Certificate Authority API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-publicca-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const externalAccountKeyBodySchema = z
  .object({
    name: z.string().min(1).optional(),
    keyId: z.string().min(1).optional(),
    b64MacKey: z.string().min(1).optional(),
  })
  .strict();

const createExternalAccountKeySchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .regex(/^[^/]+\/[^/]+\/[^/]+(\/[^/]+)?$/)
      .describe(
        "Required. Parent resource, e.g. projects/my-project/locations/global. Only the global location is supported."
      ),
    body: externalAccountKeyBodySchema
      .optional()
      .describe("Optional ExternalAccountKey request body fields to send."),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Partial response field selector."),
    key: z.string().min(1).optional().describe("API key overriding the client key."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Indent the JSON response."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary quota identifier, at most 40 characters."),
    uploadProtocol: z.enum(["raw", "multipart"]).optional().describe("Upload protocol."),
    uploadType: z.enum(["media", "multipart", "resumable"]).optional().describe("Legacy upload type."),
    requestReason: z.string().min(1).optional().describe("Value for the X-Goog-Request-Reason header."),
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
      name: "publicca_projects_locations_external_account_keys_create",
      description:
        "Creates a new ExternalAccountKey bound to the project (POST /v1alpha1/{parent}/externalAccountKeys).",
      method: "POST",
      path: "/v1alpha1/{parent}/externalAccountKeys",
      operationId: "publicca.projects.locations.externalAccountKeys.create",
      inputSchema: createExternalAccountKeySchema,
      handler: (input) =>
        run(createExternalAccountKeySchema, input, async (parsed): Promise<ExternalAccountKey> => {
          const { parent, body, requestReason, ...queryParams } = parsed;
          return client.createExternalAccountKey(
            { ...queryParams, parent, body, requestReason },
            {}
          );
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
