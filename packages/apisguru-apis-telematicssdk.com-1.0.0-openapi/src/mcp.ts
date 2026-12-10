import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ScoreAccumulated,
  type ScoringDaily,
  type StatisticsAccumulated,
  type StatisticsDaily,
  type TrackResponse,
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

/** Semantic MCP server exposing every operation of the Telematics SDK API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-telematicssdk.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const trackTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Token identifying the trip track to load details for");

const deviceTokenSchema = z.string().min(1).optional().describe("Device token of the telematics user");
const startDateSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Range start, ISO-8601 date or date-time, e.g. 2021-01-17T01:04:22.840Z");
const endDateSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Range end, ISO-8601 date or date-time, e.g. 2021-01-18T01:04:22.840Z");
const tagSchema = z.string().optional().describe("Optional filter tag");
const instanceIdSchema = z.string().min(1).optional().describe("Telematics instance identifier");
const appIdSchema = z.string().optional().describe("Mobile application identifier");
const companyIdSchema = z.string().optional().describe("Company identifier owning the instance");
const lowerStartDateSchema = z.string().min(1).optional().describe("Start date, e.g. 2021-01-01");
const lowerEndDateSchema = z.string().min(1).optional().describe("End date, e.g. 2021-01-30");

const trackInputSchema = z.object({ trackToken: trackTokenSchema }).strict();

const consolidatedInputSchema = z
  .object({
    DeviceToken: deviceTokenSchema,
    StartDate: startDateSchema,
    EndDate: endDateSchema,
    Tag: tagSchema,
    InstanceId: instanceIdSchema,
    AppId: appIdSchema,
    CompanyId: companyIdSchema,
  })
  .strict();

const individualInputSchema = z
  .object({
    startDate: lowerStartDateSchema,
    endDate: lowerEndDateSchema,
    Tag: tagSchema,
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
      name: "trips_trip_details",
      description:
        "Load the full detail of one recorded trip track, including GPS points, ratings and eco scores (GET /mobilesdk/stage/track/get_track/v1).",
      method: "GET",
      path: "/mobilesdk/stage/track/get_track/v1",
      operationId: "tripsTripDetails",
      inputSchema: trackInputSchema,
      handler: (input) =>
        run(
          trackInputSchema,
          input,
          async (parsed): Promise<TrackResponse> => client.tripsTripDetails({ trackToken: parsed.trackToken })
        ),
    },
    {
      name: "scorings_consolidated",
      description:
        "Consolidated safe-driving scores across every user of an instance or company (GET /statistics/v1/Scorings/consolidated).",
      method: "GET",
      path: "/statistics/v1/Scorings/consolidated",
      operationId: "/v1/scorings/consolidated",
      inputSchema: consolidatedInputSchema,
      handler: (input) => run(consolidatedInputSchema, input, async (parsed) => client.scoringsConsolidated(parsed)),
    },
    {
      name: "scorings_consolidated_daily",
      description:
        "Day-by-day consolidated safe-driving scores for an instance or company (GET /statistics/v1/Scorings/consolidated/daily).",
      method: "GET",
      path: "/statistics/v1/Scorings/consolidated/daily",
      operationId: "/v1/scorings/consolidated/daily",
      inputSchema: consolidatedInputSchema,
      handler: (input) =>
        run(consolidatedInputSchema, input, async (parsed) => client.scoringsConsolidatedDaily(parsed)),
    },
    {
      name: "user_safe_scoring_accumulated",
      description:
        "Accumulated safe-driving score of the authenticated user for a date range (GET /statistics/v1/Scorings/individual/).",
      method: "GET",
      path: "/statistics/v1/Scorings/individual/",
      operationId: "userSafeScoringAccumulatedValueV1/scorings/individual",
      inputSchema: individualInputSchema,
      handler: (input) =>
        run(
          individualInputSchema,
          input,
          async (parsed): Promise<{ Result?: ScoreAccumulated }> => client.userSafeScoringAccumulatedValue(parsed)
        ),
    },
    {
      name: "user_safe_scoring_daily",
      description:
        "Daily safe-driving scores of the authenticated user for a date range (GET /statistics/v1/Scorings/individual/daily).",
      method: "GET",
      path: "/statistics/v1/Scorings/individual/daily",
      operationId: "userSafeScoringDailyValue/v1/scorings/individual/daily",
      inputSchema: individualInputSchema,
      handler: (input) =>
        run(
          individualInputSchema,
          input,
          async (parsed): Promise<{ Result?: readonly ScoringDaily[] }> => client.userSafeScoringDailyValue(parsed)
        ),
    },
    {
      name: "statistics_consolidated",
      description:
        "Consolidated mileage, speed and event statistics for an instance or company (GET /statistics/v1/Statistics/consolidated).",
      method: "GET",
      path: "/statistics/v1/Statistics/consolidated",
      operationId: "/v1/statistics/consolidated",
      inputSchema: consolidatedInputSchema,
      handler: (input) => run(consolidatedInputSchema, input, async (parsed) => client.statisticsConsolidated(parsed)),
    },
    {
      name: "statistics_consolidated_daily",
      description:
        "Day-by-day consolidated mileage, speed and event statistics (GET /statistics/v1/Statistics/consolidated/daily).",
      method: "GET",
      path: "/statistics/v1/Statistics/consolidated/daily",
      operationId: "/v1/statistics/consolidated/daily",
      inputSchema: consolidatedInputSchema,
      handler: (input) =>
        run(consolidatedInputSchema, input, async (parsed) => client.statisticsConsolidatedDaily(parsed)),
    },
    {
      name: "user_statistics_accumulated",
      description:
        "Accumulated driving statistics of the authenticated user for a date range (GET /statistics/v1/Statistics/individual/).",
      method: "GET",
      path: "/statistics/v1/Statistics/individual/",
      operationId: "userStatisticsAccumulatedValue/v1/statistics/individual",
      inputSchema: individualInputSchema,
      handler: (input) =>
        run(
          individualInputSchema,
          input,
          async (parsed): Promise<{ Result?: StatisticsAccumulated }> =>
            client.userStatisticsAccumulatedValue(parsed)
        ),
    },
    {
      name: "user_statistics_daily",
      description:
        "Daily driving statistics of the authenticated user for a date range (GET /statistics/v1/Statistics/individual/daily/).",
      method: "GET",
      path: "/statistics/v1/Statistics/individual/daily/",
      operationId: "userStatisticeDailyValueV1/statistics/individual/daily",
      inputSchema: individualInputSchema,
      handler: (input) =>
        run(
          individualInputSchema,
          input,
          async (parsed): Promise<{ Result?: readonly StatisticsDaily[] }> => client.userStatisticeDailyValue(parsed)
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
