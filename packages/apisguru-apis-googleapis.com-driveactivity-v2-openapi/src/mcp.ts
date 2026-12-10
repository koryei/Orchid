import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QueryDriveActivityResponse,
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

/** Semantic MCP server exposing every operation of the Drive Activity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-driveactivity-v2-openapi";
const SERVER_VERSION = "0.0.1";

const consolidationStrategySchema = z
  .object({
    none: z.record(z.never()).optional().describe("Do not consolidate individual activities."),
    legacy: z
      .record(z.never())
      .optional()
      .describe("Consolidate activities using the legacy V1 Activity API grouping rules."),
  })
  .strict();

const queryBodySchema = z
  .object({
    itemName: z
      .string()
      .min(1)
      .optional()
      .describe("Return activities for this Drive item. The format is `items/ITEM_ID`."),
    ancestorName: z
      .string()
      .min(1)
      .optional()
      .describe("Return activities for this Drive folder, plus all children and descendants."),
    consolidationStrategy: consolidationStrategySchema
      .optional()
      .describe("Details on how to consolidate related actions that make up the activity."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Filter expressions joined by AND, e.g. `time > 1452409200000 AND time <= 1492812924310`."
      ),
    pageSize: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("The minimum number of activities desired in the response."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Token identifying which page of results to return."),
  })
  .strict();

const queryActivitySchema = z
  .object({
    body: queryBodySchema.optional().describe("QueryDriveActivityRequest payload."),
    access_token: z.string().min(1).optional().describe("OAuth access token."),
    key: z.string().min(1).optional().describe("API key identifying the project."),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Selector specifying which fields to include in a partial response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary string for quota purposes, at most 40 characters."),
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    upload_protocol: z.string().min(1).optional().describe("Upload protocol for media."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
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
      name: "driveactivity_activity_query",
      description:
        "Query past activity in Google Drive from POST /v2/activity:query, optionally scoped to a Drive item or folder, filtered and paginated.",
      method: "POST",
      path: "/v2/activity:query",
      operationId: "driveactivity.activity.query",
      inputSchema: queryActivitySchema,
      handler: (input) =>
        run(
          queryActivitySchema,
          input,
          async (parsed): Promise<QueryDriveActivityResponse> => client.queryActivity(parsed)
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
