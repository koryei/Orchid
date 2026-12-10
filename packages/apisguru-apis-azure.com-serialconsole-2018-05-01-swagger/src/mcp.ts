import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DisableSerialConsoleResult,
  type EnableSerialConsoleResult,
  type GetSerialConsoleSubscriptionNotFound,
  type SerialConsoleOperations,
  type SerialConsoleStatus,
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

/** Semantic MCP server exposing every operation of the Azure Serial Console API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-serialconsole-2018-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONSOLE_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.SerialConsole/consoleServices/{default}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription ID which uniquely identifies the Microsoft Azure subscription");

const defaultParameterSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .optional()
  .describe('Default parameter. Leave the value as "default".');

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-05-01)");

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const consoleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    defaultParameter: defaultParameterSchema,
    apiVersion: apiVersionSchema,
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
      name: "serial_console_list_operations",
      description: "Gets a list of Serial Console API operations.",
      method: "GET",
      path: "/providers/Microsoft.SerialConsole/operations",
      operationId: "ListOperations",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<SerialConsoleOperations> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "serial_console_get_console_status",
      description: "Gets whether or not Serial Console is disabled for a given subscription.",
      method: "GET",
      path: CONSOLE_BASE,
      operationId: "GetConsoleStatus",
      inputSchema: consoleSchema,
      handler: (input) =>
        run(
          consoleSchema,
          input,
          async (parsed): Promise<SerialConsoleStatus | GetSerialConsoleSubscriptionNotFound> =>
            client.getConsoleStatus(
              { subscriptionId: parsed.subscriptionId, defaultName: parsed.defaultParameter },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "serial_console_disable_console",
      description: "Disables the Serial Console service for all VMs and VM scale sets in the provided subscription.",
      method: "POST",
      path: `${CONSOLE_BASE}/disableConsole`,
      operationId: "DisableConsole",
      inputSchema: consoleSchema,
      handler: (input) =>
        run(
          consoleSchema,
          input,
          async (parsed): Promise<DisableSerialConsoleResult | GetSerialConsoleSubscriptionNotFound> =>
            client.disableConsole(
              { subscriptionId: parsed.subscriptionId, defaultName: parsed.defaultParameter },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "serial_console_enable_console",
      description: "Enables the Serial Console service for all VMs and VM scale sets in the provided subscription.",
      method: "POST",
      path: `${CONSOLE_BASE}/enableConsole`,
      operationId: "EnableConsole",
      inputSchema: consoleSchema,
      handler: (input) =>
        run(
          consoleSchema,
          input,
          async (parsed): Promise<EnableSerialConsoleResult | GetSerialConsoleSubscriptionNotFound> =>
            client.enableConsole(
              { subscriptionId: parsed.subscriptionId, defaultName: parsed.defaultParameter },
              { apiVersion: parsed.apiVersion }
            )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
