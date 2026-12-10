import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ResourceSku,
  type ResourceSkusResult,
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

/** Semantic MCP server exposing every operation of the Compute SKUs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-skus-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The filter to apply on the operation, e.g. location eq 'westus'");

const resourceSkusListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceSkusListAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "resource_skus_list",
      description:
        "Gets the list of Microsoft.Compute SKUs available for your Subscription from GET " +
        `${SKUS_PATH}, optionally filtered (for example location eq 'westus').`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "ResourceSkus_List",
      inputSchema: resourceSkusListSchema,
      handler: (input) =>
        run(resourceSkusListSchema, input, async (parsed): Promise<ResourceSkusResult> =>
          client.resourceSkusList({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "resource_skus_list_all",
      description:
        "Gets every Microsoft.Compute SKU for your Subscription by following nextLink pagination " +
        `from GET ${SKUS_PATH}.`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "ResourceSkus_List",
      inputSchema: resourceSkusListAllSchema,
      handler: (input) =>
        run(resourceSkusListAllSchema, input, async (parsed): Promise<readonly ResourceSku[]> =>
          client.resourceSkusListAll({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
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
