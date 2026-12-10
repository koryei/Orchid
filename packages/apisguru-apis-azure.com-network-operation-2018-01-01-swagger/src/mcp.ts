import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Operation,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-operation-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Network/operations";

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListAllSchema = z
  .object({
    apiVersion: apiVersionSchema,
    maxOperations: z
      .number()
      .int()
      .min(1)
      .max(10000)
      .optional()
      .describe("Upper bound on the number of operations returned after following nextLink"),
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

/** Flatten an operations page into a stable, human readable summary. */
export function summarizeOperations(page: OperationListResult): {
  readonly count: number;
  readonly nextLink: string | null;
  readonly operations: readonly {
    readonly name: string | null;
    readonly provider: string | null;
    readonly resource: string | null;
    readonly operation: string | null;
  }[];
} {
  const operations = (page.value ?? []).map((entry: Operation) => ({
    name: entry.name ?? null,
    provider: entry.display?.provider ?? null,
    resource: entry.display?.resource ?? null,
    operation: entry.display?.operation ?? null,
  }));
  return {
    count: operations.length,
    nextLink: page.nextLink && page.nextLink.length > 0 ? page.nextLink : null,
    operations,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available Microsoft.Network REST API operations, returning the raw Azure page (value[] plus nextLink).",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_summary",
      description:
        "Lists the first page of Microsoft.Network operations and returns a compact summary (count, nextLink and per-operation display metadata).",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed) =>
          summarizeOperations(await client.operationsList({ apiVersion: parsed.apiVersion }))
        ),
    },
    {
      name: "operations_list_all",
      description:
        "Follows nextLink across every page of Microsoft.Network operations and returns the complete flattened catalogue.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListAllSchema,
      handler: (input) =>
        run(operationsListAllSchema, input, async (parsed): Promise<readonly Operation[]> => {
          const all = await client.operationsListAll({ apiVersion: parsed.apiVersion });
          return parsed.maxOperations === undefined ? all : all.slice(0, parsed.maxOperations);
        }),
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
