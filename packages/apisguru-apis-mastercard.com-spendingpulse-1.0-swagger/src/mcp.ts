import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GasWeeklyListResponse,
  type ParameterListResponse,
  type SpendingPulseListResponse,
  type SubscriptionListResponse,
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

/** Semantic MCP server exposing every operation of the Spending Pulse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-spendingpulse-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const pagingShape = {
  CurrentRow: z
    .string()
    .min(1)
    .optional()
    .describe("Starting record number to return, e.g. 1"),
  Offset: z
    .string()
    .min(1)
    .optional()
    .describe("Maximum number of records to return, e.g. 25"),
};

const gasWeeklySchema = z
  .object({ ...pagingShape })
  .strict()
  .describe("Filters for the weekly gasoline demand report");

const parametersSchema = z
  .object({ ...pagingShape })
  .strict()
  .describe("Filters for the available report descriptor list");

const spendingPulseSchema = z
  .object({
    ...pagingShape,
    ProductLine: z
      .string()
      .min(1)
      .optional()
      .describe("Product line, either 'US Executive Report' or 'Weekly Sales'"),
    PublicationCoveragePeriod: z
      .string()
      .min(1)
      .optional()
      .describe("Publication coverage period, often the month prior, e.g. 'March 2015'"),
    Country: z.string().min(1).optional().describe("Country code, e.g. US"),
    ReportType: z.string().min(1).optional().describe("Report type name, e.g. reportA"),
    Period: z
      .string()
      .min(1)
      .optional()
      .describe("Period covered by the data: day, week, month, quarter or annual"),
    Sector: z.string().min(1).optional().describe("Sector name, e.g. sectorA"),
    Ecomm: z.string().min(1).optional().describe("Ecommerce indicator, e.g. Y"),
  })
  .strict()
  .describe("Filters for Spending Pulse reports");

const subscriptionSchema = z
  .object({ ...pagingShape })
  .strict()
  .describe("Filters for the subscription list");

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
      name: "get_gas_weekly",
      description:
        "Fetch the weekly gasoline demand report (ProductLine 'US Weekly Gasoline Demand Report') from GET /gasweekly. Requires a gasoline weekly subscription.",
      method: "GET",
      path: "/gasweekly",
      operationId: "getGasWeekly",
      inputSchema: gasWeeklySchema,
      handler: (input) =>
        run(
          gasWeeklySchema,
          input,
          async (parsed): Promise<GasWeeklyListResponse> =>
            client.getGasWeekly({ CurrentRow: parsed.CurrentRow, Offset: parsed.Offset })
        ),
    },
    {
      name: "get_parameters",
      description:
        "List every report that is available and subscribed to, with the country, sector, period and product line descriptors, from GET /parameters.",
      method: "GET",
      path: "/parameters",
      operationId: "getParameters",
      inputSchema: parametersSchema,
      handler: (input) =>
        run(
          parametersSchema,
          input,
          async (parsed): Promise<ParameterListResponse> =>
            client.getParameters({ CurrentRow: parsed.CurrentRow, Offset: parsed.Offset })
        ),
    },
    {
      name: "get_spending_pulse",
      description:
        "Fetch all Spending Pulse reports except the gasoline weekly report, filterable by product line, country, sector, period, report type and ecommerce indicator, from GET /spendingpulse.",
      method: "GET",
      path: "/spendingpulse",
      operationId: "getSpendingPulse",
      inputSchema: spendingPulseSchema,
      handler: (input) =>
        run(
          spendingPulseSchema,
          input,
          async (parsed): Promise<SpendingPulseListResponse> =>
            client.getSpendingPulse({
              CurrentRow: parsed.CurrentRow,
              Offset: parsed.Offset,
              ProductLine: parsed.ProductLine,
              PublicationCoveragePeriod: parsed.PublicationCoveragePeriod,
              Country: parsed.Country,
              ReportType: parsed.ReportType,
              Period: parsed.Period,
              Sector: parsed.Sector,
              Ecomm: parsed.Ecomm,
            })
        ),
    },
    {
      name: "get_subscription",
      description: "List every report the caller is currently subscribed to, from GET /subscription.",
      method: "GET",
      path: "/subscription",
      operationId: "getSubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionListResponse> =>
            client.getSubscription({ CurrentRow: parsed.CurrentRow, Offset: parsed.Offset })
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
