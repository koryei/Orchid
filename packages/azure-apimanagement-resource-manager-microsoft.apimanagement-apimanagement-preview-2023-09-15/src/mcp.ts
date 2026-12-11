import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type TagResourceCollection,
  type TagResourceContract,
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

/** Semantic MCP server exposing every operation of the ProductsByTag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-15";
const SERVER_VERSION = "2023-09-01-preview";

const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription identifier (GUID)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group name that contains the API Management service");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("API Management service instance name");

const productsByTagsInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name, displayName, description, terms and state"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    includeNotTaggedProducts: z
      .boolean()
      .optional()
      .describe("Include products that are not tagged"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("API version, defaults to 2023-09-01-preview"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_products_by_tags",
      description:
        "List the API Management products associated with tags, optionally filtered by OData expressions and paged with $top/$skip (GET .../productsByTags).",
      method: "GET",
      path: PRODUCTS_BY_TAGS_PATH,
      operationId: "Product_ListByTags",
      inputSchema: productsByTagsInputSchema,
      handler: (input) =>
        run(
          productsByTagsInputSchema,
          input,
          async (parsed): Promise<TagResourceCollection> => {
            const page = await client.productsByTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
              },
              {
                filter: parsed.filter,
                top: parsed.top,
                skip: parsed.skip,
                includeNotTaggedProducts: parsed.includeNotTaggedProducts,
                apiVersion: parsed.apiVersion,
              }
            );
            return {
              value: page.value ?? [],
              nextLink: page.nextLink,
              count: page.count ?? (page.value ?? []).length,
            };
          }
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

export type { TagResourceCollection, TagResourceContract };
