import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataGrain,
  type OperationListResult,
  type ReservationDetailsListResult,
  type ReservationSummariesListResult,
  type UsageDetailsListResult,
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

/** Semantic MCP server exposing every operation of the Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2017-11-30-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Consumption/operations";
const RESERVATION_DETAILS_PATH = "/{scope}/providers/Microsoft.Consumption/reservationDetails";
const RESERVATION_SUMMARIES_PATH = "/{scope}/providers/Microsoft.Consumption/reservationSummaries";
const USAGE_DETAILS_PATH = "/{scope}/providers/Microsoft.Consumption/usageDetails";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request. The current version is 2017-11-30.");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the request. For reservations use 'providers/Microsoft.Capacity/reservationorders/{ReservationOrderId}' " +
      "or '.../reservations/{ReservationId}'; for usage details use 'subscriptions/{subscriptionId}' or " +
      "'subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}'."
  );

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationDetailsListSchema = z
  .object({
    scope: scopeSchema,
    filter: z
      .string()
      .min(1)
      .describe(
        "Filter reservation details by date range on properties/UsageDate. The filter supports 'le' and 'ge', " +
          "e.g. 'properties/UsageDate ge 2017-10-01 AND properties/UsageDate le 2017-12-05'."
      ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationSummariesListSchema = z
  .object({
    scope: scopeSchema,
    grain: z.enum(["daily", "monthly"]).describe("Can be daily or monthly"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Required only for daily grain. The properties/UsageDate for start date and end date. " +
          "The filter supports 'le' and 'ge'."
      ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const usageDetailsListSchema = z
  .object({
    scope: scopeSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe(
        "May be used to expand the properties/additionalProperties or properties/meterDetails within a list of " +
          "usage details."
      ),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "May be used to filter usageDetails by properties/usageEnd, properties/usageStart, properties/resourceGroup, " +
          "properties/instanceName or properties/instanceId."
      ),
    skiptoken: z
      .string()
      .min(1)
      .optional()
      .describe("Skiptoken used to page through a partial result returned by a previous operation."),
    top: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("May be used to limit the number of results to the most recent N usageDetails."),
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
      name: "operations_list",
      description:
        "Lists all of the available consumption REST API operations from GET " + `${OPERATIONS_PATH}.`,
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
      name: "reservations_details_list",
      description:
        "Lists the reservations details for the provided date range from GET " + `${RESERVATION_DETAILS_PATH}.`,
      method: "GET",
      path: RESERVATION_DETAILS_PATH,
      operationId: "ReservationsDetails_List",
      inputSchema: reservationDetailsListSchema,
      handler: (input) =>
        run(
          reservationDetailsListSchema,
          input,
          async (parsed): Promise<ReservationDetailsListResult> =>
            client.reservationsDetailsList({
              scope: parsed.scope,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reservations_summaries_list",
      description:
        "Lists the reservations summaries for daily or monthly grain from GET " +
        `${RESERVATION_SUMMARIES_PATH}.`,
      method: "GET",
      path: RESERVATION_SUMMARIES_PATH,
      operationId: "ReservationsSummaries_List",
      inputSchema: reservationSummariesListSchema,
      handler: (input) =>
        run(
          reservationSummariesListSchema,
          input,
          async (parsed): Promise<ReservationSummariesListResult> =>
            client.reservationsSummariesList({
              scope: parsed.scope,
              grain: parsed.grain as DataGrain,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "usage_details_list",
      description:
        "Lists the usage details for a scope by billing period from GET " + `${USAGE_DETAILS_PATH}.`,
      method: "GET",
      path: USAGE_DETAILS_PATH,
      operationId: "UsageDetails_List",
      inputSchema: usageDetailsListSchema,
      handler: (input) =>
        run(
          usageDetailsListSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.usageDetailsList({
              scope: parsed.scope,
              expand: parsed.expand,
              filter: parsed.filter,
              skiptoken: parsed.skiptoken,
              top: parsed.top,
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
