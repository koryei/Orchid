import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type TagResourceList } from "./client";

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

/** Semantic MCP server exposing every operation of the ProductsByTags API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimproductsbytags-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";

const listByTagsSchema = z
  .object({
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The name of the resource group, e.g. rg1"),
    serviceName: z
      .string()
      .min(1)
      .max(50)
      .describe("The name of the API Management service, e.g. apimService1"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'starter'"),
    top: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Number of records to return"),
    skip: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Number of records to skip"),
    includeNotTaggedProducts: z
      .boolean()
      .optional()
      .describe("Include not tagged products"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Version of the API to be used with the client request"),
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
      name: "product_list_by_tags",
      description:
        "Lists a collection of products associated with tags in an Azure API Management service (GET .../productsByTags).",
      method: "GET",
      path: PRODUCTS_BY_TAGS_PATH,
      operationId: "Product_ListByTags",
      inputSchema: listByTagsSchema,
      handler: (input) =>
        run(
          listByTagsSchema,
          input,
          async (parsed): Promise<TagResourceList> =>
            client.productListByTags({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              includeNotTaggedProducts: parsed.includeNotTaggedProducts,
              apiVersion: parsed.apiVersion,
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
