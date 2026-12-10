import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CountResult,
  type InfoResult,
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

/** Semantic MCP server exposing every operation of the Mobility API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-o2.cz-mobility-1.2.0-swagger";
const SERVER_VERSION = "1.2.0";

const infoSchema = z.object({}).strict();

const occurenceType = z
  .enum(["0", "1", "2"])
  .describe("Occurence type in the basic residential unit (1 - transit, 2 - visit, 0 - both)");

const transitSchema = z
  .object({
    from: z.string().min(1).describe("Source basic residential unit, e.g. 127752"),
    to: z.string().min(1).describe("Destination basic residential unit, e.g. 127761"),
    uniques: z
      .enum(["0", "1"])
      .describe("Aggregation mode: 0 - all objects, 1 - only unique objects"),
    fromType: occurenceType.optional(),
    toType: occurenceType.optional(),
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
      name: "get_info",
      description:
        "Information about versions of the Mobility application and the data validity date from GET /info.",
      method: "GET",
      path: "/info",
      operationId: "getInfo",
      inputSchema: infoSchema,
      handler: (input) =>
        run(infoSchema, input, async (): Promise<InfoResult> => client.getInfo()),
    },
    {
      name: "transit",
      description:
        "Count of objects moving between two basic residential units (or visiting them) from GET /transit/{from}/{to}. Optional occurence types select transit, visit or both.",
      method: "GET",
      path: "/transit/{from}/{to}",
      operationId: "transit",
      inputSchema: transitSchema,
      handler: (input) =>
        run(transitSchema, input, async (parsed): Promise<CountResult> =>
          client.transit({
            from: parsed.from,
            to: parsed.to,
            uniques: parsed.uniques,
            fromType: parsed.fromType,
            toType: parsed.toType,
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
