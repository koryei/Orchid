import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type SearchAllIamPoliciesResponse,
  type SearchAllResourcesResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Asset API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi";
const SERVER_VERSION = "1.0.0";

const scopeSchema = z
  .string()
  .min(1)
  .regex(/^(organizations|folders|projects)\/[^/]+$/)
  .describe('Relative asset name limiting the search, e.g. "projects/12345" or "organizations/123"');

const pageSizeSchema = z
  .number()
  .int()
  .min(0)
  .max(500)
  .optional()
  .describe("Page size for search result pagination (capped at 500 by the server)");

const pageTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("nextPageToken value from a previous call, to fetch the next batch");

const querySchema = z.string().min(1).optional().describe("Optional search query statement");

const globalShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for partial responses"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented, line-broken responses"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string identifying the caller for quota"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media or multipart)"),
};

const iamPoliciesInputSchema = z
  .object({
    scope: scopeSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    query: querySchema,
    ...globalShape,
  })
  .strict();

const resourcesInputSchema = z
  .object({
    scope: scopeSchema,
    assetTypes: z
      .array(z.string().min(1))
      .optional()
      .describe("Asset types to search; all supported types when empty"),
    orderBy: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated list of fields defining the sort order, e.g. 'location DESC, name'"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    query: querySchema,
    ...globalShape,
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
      name: "search_all_iam_policies",
      description:
        "Search every IAM policy within an accessible Resource Manager scope (project, folder or organization) without needing getIamPolicy on each policy (GET /v1p1beta1/{scope}/iamPolicies:searchAll).",
      method: "GET",
      path: "/v1p1beta1/{scope}/iamPolicies:searchAll",
      operationId: "cloudasset.iamPolicies.searchAll",
      inputSchema: iamPoliciesInputSchema,
      handler: (input) =>
        run(
          iamPoliciesInputSchema,
          input,
          async (parsed): Promise<SearchAllIamPoliciesResponse> => client.searchAllIamPolicies(parsed)
        ),
    },
    {
      name: "search_all_resources",
      description:
        "Search every cloud resource within an accessible Resource Manager scope (project, folder or organization) without needing get permission on each resource (GET /v1p1beta1/{scope}/resources:searchAll).",
      method: "GET",
      path: "/v1p1beta1/{scope}/resources:searchAll",
      operationId: "cloudasset.resources.searchAll",
      inputSchema: resourcesInputSchema,
      handler: (input) =>
        run(
          resourcesInputSchema,
          input,
          async (parsed): Promise<SearchAllResourcesResponse> => client.searchAllResources(parsed)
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
