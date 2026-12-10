import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  RATE_CARD_PATH,
  USAGE_AGGREGATES_PATH,
  type ClientOptions,
  type ResourceRateCardInfo,
  type UsageAggregationListResult,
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

/** Semantic MCP server exposing every operation of the Commerce provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version, defaults to 2015-06-01-preview");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials identifying the Azure subscription, for example a UUID");

const rateCardGetSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    filter: z
      .string()
      .min(1)
      .describe(
        "Odata $filter supporting only 'eq' and 'and', including OfferDurableId, Currency, Locale and RegionInfo"
      ),
    apiVersion: apiVersionField,
  })
  .strict();

const usageAggregatesListSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    reportedStartTime: z
      .string()
      .min(1)
      .describe("The start of the time range to retrieve data for, ISO-8601 date-time"),
    reportedEndTime: z
      .string()
      .min(1)
      .describe("The end of the time range to retrieve data for, ISO-8601 date-time"),
    showDetails: z
      .boolean()
      .optional()
      .describe("True returns instance-level detail, false aggregates server-side"),
    aggregationGranularity: z
      .enum(["Daily", "Hourly"])
      .optional()
      .describe("Daily (default) or Hourly granularity"),
    continuationToken: z
      .string()
      .optional()
      .describe("Continuation token returned by the previous call, used for paging"),
    apiVersion: apiVersionField,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "rate_card_get",
      description:
        "Queries the resource/meter metadata and related prices used in a subscription by " +
        `Offer ID, Currency, Locale and Region via GET ${RATE_CARD_PATH}.`,
      method: "GET",
      path: RATE_CARD_PATH,
      operationId: "RateCard_Get",
      inputSchema: rateCardGetSchema,
      handler: (input) =>
        run(rateCardGetSchema, input, (parsed): Promise<ResourceRateCardInfo> =>
          client.rateCardGet({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "usage_aggregates_list",
      description:
        "Queries aggregated Azure subscription consumption data for a date range via " +
        `GET ${USAGE_AGGREGATES_PATH}.`,
      method: "GET",
      path: USAGE_AGGREGATES_PATH,
      operationId: "UsageAggregates_List",
      inputSchema: usageAggregatesListSchema,
      handler: (input) =>
        run(
          usageAggregatesListSchema,
          input,
          (parsed): Promise<UsageAggregationListResult> =>
            client.usageAggregatesList({
              subscriptionId: parsed.subscriptionId,
              reportedStartTime: parsed.reportedStartTime,
              reportedEndTime: parsed.reportedEndTime,
              showDetails: parsed.showDetails,
              aggregationGranularity: parsed.aggregationGranularity,
              continuationToken: parsed.continuationToken,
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
