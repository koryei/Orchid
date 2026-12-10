import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BusinessCallsSettings,
  type ListBusinessCallsInsightsResponse,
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

/** Semantic MCP server exposing every operation of the Business Calls API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi";
const SERVER_VERSION = "v1";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key identifying the project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const settingsSchema = z
  .object({
    callsState: z
      .enum(["CALLS_STATE_UNSPECIFIED", "ENABLED", "DISABLED"])
      .optional()
      .describe("Required. The state of this location's enrollment in Business calls."),
    consentTime: z
      .string()
      .optional()
      .describe("Input only. Time when the end user provided consent."),
    name: z
      .string()
      .optional()
      .describe("Required. Format: locations/{location}/businesscallssettings"),
  })
  .strict();

const getSchema = z
  .object({
    ...commonShape,
    name: z
      .string()
      .min(1)
      .describe("Required. Format: locations/{location_id}/businesscallssettings"),
  })
  .strict();

const updateSchema = z
  .object({
    ...commonShape,
    name: z
      .string()
      .min(1)
      .describe("Required. Format: locations/{location}/businesscallssettings"),
    updateMask: z.string().min(1).optional().describe("Required. The list of fields to update."),
    body: settingsSchema.optional().describe("BusinessCallsSettings resource to write."),
  })
  .strict();

const listSchema = z
  .object({
    ...commonShape,
    parent: z.string().min(1).describe("Required. Format: locations/{location_id}"),
    filter: z.string().min(1).optional().describe("Optional. Filter expression for insights."),
    pageSize: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Optional. Maximum number of insights to return."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Page token from a previous list call."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<BusinessCallsSettings | ListBusinessCallsInsightsResponse>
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
      name: "get_business_calls_settings",
      description:
        "Returns the Business calls settings resource for the given location (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "mybusinessbusinesscalls.locations.getBusinesscallssettings",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) => client.getBusinessCallsSettings(parsed)),
    },
    {
      name: "update_business_calls_settings",
      description:
        "Updates the Business call settings for the specified location (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinessbusinesscalls.locations.updateBusinesscallssettings",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => client.updateBusinessCallsSettings(parsed)),
    },
    {
      name: "list_business_calls_insights",
      description:
        "Returns insights for Business calls for a location (GET /v1/{parent}/businesscallsinsights).",
      method: "GET",
      path: "/v1/{parent}/businesscallsinsights",
      operationId: "mybusinessbusinesscalls.locations.businesscallsinsights.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.listBusinessCallsInsights(parsed)),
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
