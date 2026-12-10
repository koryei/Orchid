import { z } from "zod";
import {
  ApiError,
  Open511Client,
  type AreasResponse,
  type ClientOptions,
  type EventsResponse,
  type JurisdictionGeographyResponse,
  type JurisdictionResponse,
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

/** Semantic MCP server exposing every operation of the DriveBC Open511 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-open511-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("The format of the response (defaults to json).");

const formatOnlySchema = z.object({ format: formatSchema }).strict();

const eventsSchema = z
  .object({
    format: formatSchema,
    status: z
      .enum(["ALL", "ACTIVE", "ARCHIVED"])
      .optional()
      .describe("Limits the response to events having a given status."),
    severity: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .describe("Comma separated severity values: MINOR, MODERATE, MAJOR."),
    jurisdiction: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("Jurisdiction ID as returned by the /jurisdiction resource."),
    event_type: z
      .enum(["CONSTRUCTION", "SPECIAL_EVENT", "INCIDENT", "WEATHER_CONDITION", "ROAD_CONDITION"])
      .optional()
      .describe("Limits the response to events tagged with the listed event type."),
    created: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .describe("ISO 8601 date/time, optionally prefixed by one of <, <=, >, >=."),
    updated: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .describe("ISO 8601 date/time, optionally prefixed by one of <, <=, >, >=."),
    road_name: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("Road name, for example 'Highway 1'."),
    area_id: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("Area ID as returned by the /areas resource."),
    bbox: z
      .string()
      .regex(
        /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/,
        "bbox must be '[min longitude],[min latitude],[max longitude],[max latitude]'"
      )
      .optional()
      .describe("Bounding box: '[min lon],[min lat],[max lon],[max lat]' in WGS84."),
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
export function createMcpTools(client: Open511Client): readonly McpTool[] {
  return [
    {
      name: "get_areas",
      description:
        "Lists the geographical areas (e.g. districts) that can be used to filter events via GET /areas.",
      method: "GET",
      path: "/areas",
      operationId: "getAreas",
      inputSchema: formatOnlySchema,
      handler: (input) =>
        run(formatOnlySchema, input, async (parsed): Promise<AreasResponse> =>
          client.getAreas({ format: parsed.format })
        ),
    },
    {
      name: "get_events",
      description:
        "Lists road events (accidents, construction, special events, weather conditions) matching the filtering parameters via GET /events.",
      method: "GET",
      path: "/events",
      operationId: "getEvents",
      inputSchema: eventsSchema,
      handler: (input) =>
        run(eventsSchema, input, async (parsed): Promise<EventsResponse> =>
          client.getEvents(parsed)
        ),
    },
    {
      name: "get_jurisdiction",
      description:
        "Lists the jurisdictions publishing data through this Open511 implementation via GET /jurisdiction.",
      method: "GET",
      path: "/jurisdiction",
      operationId: "getJurisdiction",
      inputSchema: formatOnlySchema,
      handler: (input) =>
        run(formatOnlySchema, input, async (parsed): Promise<JurisdictionResponse> =>
          client.getJurisdiction({ format: parsed.format })
        ),
    },
    {
      name: "get_jurisdiction_geography",
      description:
        "Provides the geographical boundaries for all jurisdictions as GeoJSON via GET /jurisdictiongeography.",
      method: "GET",
      path: "/jurisdictiongeography",
      operationId: "getJurisdictionGeography",
      inputSchema: formatOnlySchema,
      handler: (input) =>
        run(formatOnlySchema, input, async (parsed): Promise<JurisdictionGeographyResponse> =>
          client.getJurisdictionGeography({ format: parsed.format })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Open511Client): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new Open511Client());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new Open511Client());

export type { ClientOptions };
