import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationStackCollection,
  type ClientOptions,
  type OperationCollection,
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

/** Semantic MCP server exposing every operation of the Web Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-provider-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const osTypeSchema = z
  .enum(["Windows", "Linux", "WindowsFunctions", "LinuxFunctions"])
  .describe("Optional operating system filter for the returned application stacks");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure API version override, defaults to 2019-08-01");

const availableStacksSchema = z
  .object({
    osTypeSelected: osTypeSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const availableStacksOnPremSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Azure subscription ID (GUID formatted string)"),
    osTypeSelected: osTypeSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listOperationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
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
      name: "get_available_stacks",
      description:
        "Get available application frameworks and their versions for the Microsoft.Web resource provider from GET /providers/Microsoft.Web/availableStacks.",
      method: "GET",
      path: "/providers/Microsoft.Web/availableStacks",
      operationId: "Provider_GetAvailableStacks",
      inputSchema: availableStacksSchema,
      handler: (input) =>
        run(availableStacksSchema, input, async (parsed): Promise<ApplicationStackCollection> =>
          client.getAvailableStacks({
            osTypeSelected: parsed.osTypeSelected,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_operations",
      description:
        "Gets all available operations for the Microsoft.Web resource provider, including resource metric definitions, from GET /providers/Microsoft.Web/operations.",
      method: "GET",
      path: "/providers/Microsoft.Web/operations",
      operationId: "Provider_ListOperations",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<OperationCollection> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_available_stacks_on_prem",
      description:
        "Get available application frameworks and their versions for a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
      operationId: "Provider_GetAvailableStacksOnPrem",
      inputSchema: availableStacksOnPremSchema,
      handler: (input) =>
        run(availableStacksOnPremSchema, input, async (parsed): Promise<ApplicationStackCollection> =>
          client.getAvailableStacksOnPrem({
            subscriptionId: parsed.subscriptionId,
            osTypeSelected: parsed.osTypeSelected,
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
