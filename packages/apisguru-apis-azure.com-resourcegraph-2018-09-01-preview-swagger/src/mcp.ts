import { z } from "zod";
import {
  ApiError,
  ResourceGraphClient,
  type OperationListResult,
  type QueryRequest,
  type QueryResponse,
  type ResourceChangeData,
  type ResourceChangeDetailsRequestParameters,
  type ResourceChangeList,
  type ResourceChangesRequestParameters,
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

/** Semantic MCP server exposing every operation of the Azure Resource Graph API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const queryRequestOptionsSchema = z
  .object({
    $skip: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The number of rows to skip from the beginning of the results."),
    $skipToken: z.string().optional().describe("Continuation token for pagination."),
    $top: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("The maximum number of rows the query should return."),
  })
  .strict();

const facetRequestOptionsSchema = z
  .object({
    $top: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("The maximum number of facet rows that should be returned."),
    filter: z
      .string()
      .optional()
      .describe("Filter condition applied to the main query result before faceting."),
    sortBy: z.string().optional().describe("The column name or expression to sort on."),
    sortOrder: z.enum(["asc", "desc"]).optional().describe("The sorting order of the selected column."),
  })
  .strict();

const facetRequestSchema = z
  .object({
    expression: z.string().min(1).describe("The column or list of columns to summarize by."),
    options: facetRequestOptionsSchema.optional().describe("The options for facet evaluation."),
  })
  .strict();

const dateTimeIntervalSchema = z
  .object({
    start: z.string().min(1).describe("Inclusive start of the time interval."),
    end: z.string().min(1).describe("Exclusive end of the time interval."),
  })
  .strict();

const queryRequestSchema: z.ZodType<QueryRequest> = z
  .object({
    subscriptions: z
      .array(z.string().min(1))
      .describe("Azure subscriptions against which to execute the query."),
    query: z.string().min(1).describe("The resources query."),
    facets: z.array(facetRequestSchema).optional().describe("Facet requests computed against the result."),
    options: queryRequestOptionsSchema.optional().describe("The options for query evaluation."),
  })
  .strict();

const resourceChangesRequestSchema: z.ZodType<ResourceChangesRequestParameters> = z
  .object({
    resourceId: z.string().min(1).describe("Specifies the resource for a changes request."),
    interval: dateTimeIntervalSchema.describe("Specifies the date and time interval for a changes request."),
    $skipToken: z.string().optional().describe("Acts as the continuation token for paged responses."),
    $top: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("The maximum number of changes the client can accept in a paged response."),
  })
  .strict();

const resourceChangeDetailsRequestSchema: z.ZodType<ResourceChangeDetailsRequestParameters> = z
  .object({
    resourceId: z.string().min(1).describe("Specifies the resource for a change details request."),
    changeId: z.string().min(1).describe("Specifies the change ID."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResourceGraphClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Azure Resource Graph REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ResourceGraph/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "resources_query",
      description:
        "Queries the resources managed by Azure Resource Manager for all subscriptions specified in the request.",
      method: "POST",
      path: "/providers/Microsoft.ResourceGraph/resources",
      operationId: "Resources",
      inputSchema: queryRequestSchema,
      handler: (input) =>
        run(
          queryRequestSchema,
          input,
          async (parsed): Promise<QueryResponse> => client.resources(parsed)
        ),
    },
    {
      name: "resource_changes",
      description: "Lists changes to a resource for a given time interval.",
      method: "POST",
      path: "/providers/Microsoft.ResourceGraph/resourceChanges",
      operationId: "ResourceChanges",
      inputSchema: resourceChangesRequestSchema,
      handler: (input) =>
        run(
          resourceChangesRequestSchema,
          input,
          async (parsed): Promise<ResourceChangeList> => client.resourceChanges(parsed)
        ),
    },
    {
      name: "resource_change_details",
      description: "Gets the details of a specific resource change.",
      method: "POST",
      path: "/providers/Microsoft.ResourceGraph/resourceChangeDetails",
      operationId: "ResourceChangeDetails",
      inputSchema: resourceChangeDetailsRequestSchema,
      handler: (input) =>
        run(
          resourceChangeDetailsRequestSchema,
          input,
          async (parsed): Promise<ResourceChangeData> => client.resourceChangeDetails(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourceGraphClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourceGraphClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourceGraphClient());
