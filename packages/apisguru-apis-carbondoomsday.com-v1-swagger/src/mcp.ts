import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Co2Measurement,
  type Co2Page,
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

/** Semantic MCP server exposing every operation of the CarbonDoomsDay API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-carbondoomsday.com-v1-swagger";
const SERVER_VERSION = "v1";

const ppmSchema = z
  .number()
  .finite()
  .optional()
  .describe("Exact CO2 concentration in parts per million to filter on, e.g. 410.5");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Exact measurement date in YYYY-MM-DD form");

const listInputSchema = z
  .object({
    ppm: ppmSchema,
    date: dateSchema,
    dateRange: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Inclusive date range as 'YYYY-MM-DD,YYYY-MM-DD' (comma separated)"),
    ordering: z
      .string()
      .min(1)
      .optional()
      .describe("Field to order results by ('date' ascending, '-date' descending, or 'ppm')"),
    page: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("A page number within the paginated result set"),
    limit: z.number().int().min(1).optional().describe("Number of results to return per page"),
  })
  .strict();

const readInputSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Measurement date to read, in YYYY-MM-DD form"),
    accept: z
      .enum(["application/json", "text/csv"])
      .optional()
      .describe("Response media type to negotiate (application/json or text/csv)"),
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
      name: "co2_list",
      description:
        "List worldwide CO2 measurements from the Mauna Loa observatory, paginated and filterable by ppm, date, date range and ordering (GET /co2/).",
      method: "GET",
      path: "/co2/",
      operationId: "co2_list",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<Co2Page> =>
          client.listCo2({
            ppm: parsed.ppm,
            date: parsed.date,
            dateRange: parsed.dateRange,
            ordering: parsed.ordering,
            page: parsed.page,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "co2_read",
      description:
        "Read the CO2 measurement recorded on one specific date, optionally negotiating CSV output (GET /co2/{date}/).",
      method: "GET",
      path: "/co2/{date}/",
      operationId: "co2_read",
      inputSchema: readInputSchema,
      handler: (input) =>
        run(readInputSchema, input, async (parsed): Promise<Co2Measurement> =>
          client.getCo2(parsed.date, { accept: parsed.accept })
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

export type { Co2Measurement, Co2Page };
