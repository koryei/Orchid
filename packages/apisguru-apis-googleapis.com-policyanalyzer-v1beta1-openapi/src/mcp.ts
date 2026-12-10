import { z } from "zod";
import {
  ApiError,
  PolicyAnalyzerClient,
  type ClientOptions,
  type QueryActivityResponse,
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

/** Semantic MCP server exposing every operation of the Policy Analyzer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-policyanalyzer-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const globalFields = {
  xgafv: z
    .enum(["1", "2"])
    .optional()
    .describe("V1 error format selector sent as the $.xgafv query parameter"),
  accessToken: z.string().min(1).optional().describe("OAuth access token (access_token query parameter)"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for the request (max 40 characters)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (media, multipart)"),
};

const queryActivitiesSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Required. Container resource such as projects/[PROJECT_ID]/locations/[LOCATION]/activityTypes/[ACTIVITY_TYPE]"
      ),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Optional filter expression, e.g. service_account_last_authn.full_resource_name = //compute.googleapis.com/projects/p/global/instances/i"
      ),
    pageSize: z
      .number()
      .int()
      .positive()
      .max(1000)
      .optional()
      .describe("Optional maximum number of results to return (max 1000)"),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Optional nextPageToken value from a previous query response"),
    ...globalFields,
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

type QueryActivitiesInput = z.infer<typeof queryActivitiesSchema>;

function toQueryParams(parsed: QueryActivitiesInput) {
  const { xgafv, uploadProtocol, ...rest } = parsed;
  return { ...rest, xgafv, uploadProtocol };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyAnalyzerClient): readonly McpTool[] {
  return [
    {
      name: "query_activities",
      description:
        "Queries policy activities on GCP resources for a container resource, optionally filtered, paged and formatted with the shared Google API system parameters (GET /v1beta1/{parent}/activities:query).",
      method: "GET",
      path: "/v1beta1/{parent}/activities:query",
      operationId: "policyanalyzer.projects.locations.activityTypes.activities.query",
      inputSchema: queryActivitiesSchema,
      handler: (input) =>
        run(
          queryActivitiesSchema,
          input,
          async (parsed): Promise<QueryActivityResponse> => client.queryActivities(toQueryParams(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyAnalyzerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyAnalyzerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyAnalyzerClient());

export type { ClientOptions };
