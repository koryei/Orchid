/*
 * Patch note (redteam hardening): the MCP layer validates every tool input
 * against a bounded payload guard and rejects prototype-polluting keys before
 * Zod ever walks the object graph.
 */

import { OrchidClient } from "./client";
import {
  MCP_INPUT_LIMITS,
  errorResult,
  runTool,
  type McpServer,
  type McpTool,
  type McpToolDescriptor,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/mcp";
import { RACING_OPERATIONS, racingOperationId } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/operations";
import { schemaFor } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/schemas";

export { MCP_INPUT_LIMITS };
export type { McpServer, McpTextContent, McpTool, McpToolDescriptor, McpToolResult } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/mcp";

const SERVER_NAME = "apisguru-apis-theracingapi.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";
const PATH_PARAM = /\{([^}]+)\}/;

/** SDK methods whose name does not follow the `<operation name>` camel case. */
const METHOD_OVERRIDES: Readonly<Record<string, string>> = {
  result: "getResult",
  list_racecard_horse_results: "racecardHorseResults",
};

/** Tool names that read better than the raw operation name. */
const TOOL_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  result: "get_result",
};

/** `dam_class_analysis` -> `damClassAnalysis`. */
function methodNameOf(name: string): string {
  return METHOD_OVERRIDES[name] ?? name.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
}

type Invoke = (...args: readonly unknown[]) => Promise<unknown>;

function methodsOf(client: OrchidClient): Record<string, Invoke> {
  return client as unknown as Record<string, Invoke>;
}

function toolFor(client: OrchidClient, operation: (typeof RACING_OPERATIONS)[number]): McpTool {
  const { name, path, family, description } = operation;
  const inputSchema = schemaFor(path, family);
  const method = methodNameOf(name);
  const param = PATH_PARAM.exec(path)?.[1];
  return {
    name: TOOL_NAME_OVERRIDES[name] ?? name,
    description,
    method: "GET",
    path,
    operationId: racingOperationId(name, path),
    inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      runTool(inputSchema, input, async (values: Record<string, unknown>) => {
        const invoke = methodsOf(client)[method];
        if (invoke === undefined) {
          throw new Error(`Unknown SDK method: ${method}`);
        }
        if (param !== undefined) {
          return invoke.call(client, values[param], values);
        }
        return family === "empty" ? invoke.call(client) : invoke.call(client, values);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return RACING_OPERATIONS.map((operation) => toolFor(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: (): readonly McpToolDescriptor[] =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return errorResult(new Error(`Unknown tool: ${name}`));
      }
      return tool.handler(input);
    },
  };
}

const DEFAULT_CLIENT = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(DEFAULT_CLIENT);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(DEFAULT_CLIENT);
