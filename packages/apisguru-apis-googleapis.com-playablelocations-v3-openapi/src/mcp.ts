import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LogImpressionsResponse,
  type LogPlayerReportsResponse,
  type SamplePlayableLocationsResponse,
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

/** Semantic MCP server exposing every operation of the Playable Locations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-playablelocations-v3-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key overriding the client key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket identifier (max 40 chars)"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  })
  .strict();

const latLngSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional().describe("Latitude in degrees"),
    longitude: z.number().min(-180).max(180).optional().describe("Longitude in degrees"),
  })
  .strict();

const clientInfoSchema = z
  .object({
    apiClient: z.string().optional(),
    applicationId: z.string().optional(),
    applicationVersion: z.string().optional(),
    deviceModel: z.string().optional(),
    languageCode: z.string().optional(),
    operatingSystem: z.string().optional(),
    operatingSystemBuild: z.string().optional(),
    platform: z
      .enum([
        "PLATFORM_UNSPECIFIED",
        "EDITOR",
        "MAC_OS",
        "WINDOWS",
        "LINUX",
        "ANDROID",
        "IOS",
        "WEB_GL",
      ])
      .optional(),
  })
  .strict();

const impressionSchema = z
  .object({
    gameObjectType: z.number().int().optional().describe("Developer-defined game object type id"),
    impressionType: z
      .enum(["IMPRESSION_TYPE_UNSPECIFIED", "PRESENTED", "INTERACTED"])
      .optional()
      .describe("Type of impression event"),
    locationName: z.string().optional().describe("Name of the playable location"),
  })
  .strict();

const playerReportSchema = z
  .object({
    languageCode: z.string().optional().describe("BCP-47 language of the reason details"),
    locationName: z.string().optional().describe("Name of the playable location"),
    reasonDetails: z.string().optional().describe("Free-form explanation of the report"),
    reasons: z
      .array(
        z.enum([
          "BAD_LOCATION_REASON_UNSPECIFIED",
          "OTHER",
          "NOT_PEDESTRIAN_ACCESSIBLE",
          "NOT_OPEN_TO_PUBLIC",
          "PERMANENTLY_CLOSED",
          "TEMPORARILY_INACCESSIBLE",
        ])
      )
      .optional()
      .describe("Reasons why the location is unsuitable"),
  })
  .strict();

const spacingSchema = z
  .object({
    minSpacingMeters: z.number().min(0).optional().describe("Minimum spacing between locations"),
    pointType: z
      .enum(["POINT_TYPE_UNSPECIFIED", "CENTER_POINT", "SNAPPED_POINT"])
      .optional()
      .describe("Which point the spacing applies to"),
  })
  .strict();

const filterSchema = z
  .object({
    includedTypes: z.array(z.string()).optional().describe("Restrict to these location types"),
    maxLocationCount: z.number().int().min(0).max(1000).optional().describe("Max locations to return"),
    spacing: spacingSchema.optional(),
  })
  .strict();

const criterionSchema = z
  .object({
    fieldsToReturn: z.string().optional().describe("Field mask of PlayableLocation fields"),
    filter: filterSchema.optional(),
    gameObjectType: z.number().int().optional().describe("Developer-defined game object type id"),
  })
  .strict();

const logImpressionsSchema = z
  .object({
    body: z
      .object({
        clientInfo: clientInfoSchema.optional(),
        impressions: z.array(impressionSchema).max(50).optional(),
        requestId: z.string().max(50).optional().describe("Idempotency id for the request"),
      })
      .strict()
      .describe("GoogleMapsPlayablelocationsV3LogImpressionsRequest"),
  })
  .merge(commonSchema);

const logPlayerReportsSchema = z
  .object({
    body: z
      .object({
        clientInfo: clientInfoSchema.optional(),
        playerReports: z.array(playerReportSchema).max(50).optional(),
        requestId: z.string().max(50).optional().describe("Idempotency id for the request"),
      })
      .strict()
      .describe("GoogleMapsPlayablelocationsV3LogPlayerReportsRequest"),
  })
  .merge(commonSchema);

const samplePlayableLocationsSchema = z
  .object({
    body: z
      .object({
        areaFilter: z
          .object({ s2CellId: z.string().optional().describe("S2 cell id (level 11-14)") })
          .strict()
          .optional(),
        criteria: z.array(criterionSchema).max(5).optional(),
      })
      .strict()
      .describe("GoogleMapsPlayablelocationsV3SamplePlayableLocationsRequest"),
  })
  .merge(commonSchema);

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
      name: "log_impressions",
      description:
        "Log impression events captured when playable locations are displayed or interacted with. Impressions are saved atomically: all or nothing.",
      method: "POST",
      path: "/v3:logImpressions",
      operationId: "playablelocations.logImpressions",
      inputSchema: logImpressionsSchema,
      handler: (input) =>
        run(
          logImpressionsSchema,
          input,
          async (parsed): Promise<LogImpressionsResponse> =>
            client.logImpressions(parsed.body, parsed)
        ),
    },
    {
      name: "log_player_reports",
      description:
        "Log player reports about playable locations that are considered inappropriate. Reports are saved atomically: all or nothing.",
      method: "POST",
      path: "/v3:logPlayerReports",
      operationId: "playablelocations.logPlayerReports",
      inputSchema: logPlayerReportsSchema,
      handler: (input) =>
        run(
          logPlayerReportsSchema,
          input,
          async (parsed): Promise<LogPlayerReportsResponse> =>
            client.logPlayerReports(parsed.body, parsed)
        ),
    },
    {
      name: "sample_playable_locations",
      description:
        "Sample playable locations inside an S2 cell area that satisfy up to five filter criteria, returning locations per game object type plus a TTL.",
      method: "POST",
      path: "/v3:samplePlayableLocations",
      operationId: "playablelocations.samplePlayableLocations",
      inputSchema: samplePlayableLocationsSchema,
      handler: (input) =>
        run(
          samplePlayableLocationsSchema,
          input,
          async (parsed): Promise<SamplePlayableLocationsResponse> =>
            client.samplePlayableLocations(parsed.body, parsed)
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
