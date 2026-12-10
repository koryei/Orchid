import { z } from "zod";
import {
  ApiError,
  SurreyClient,
  type EventSeverity,
  type EventType,
  type Open511Collection,
  type Open511Resource,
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

/** Semantic MCP server exposing every operation of the Open511 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-surrey.ca-open511-0.1-swagger";
const SERVER_VERSION = "0.1.0";

const formatSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Response serialization format, for example json or xml");

const formatInputSchema = z.object({ format: formatSchema }).strict();

const severitySchema = z
  .enum(["MINOR", "MODERATE", "MAJOR"])
  .optional()
  .describe("Restrict to events of one severity; comma separate multiple values");

const eventTypeSchema = z
  .enum(["CONSTRUCTION", "INCIDENT", "SPECIAL_EVENT", "WEATHER_CONDITION"])
  .optional()
  .describe("Restrict to events of one type; comma separate multiple values");

const createdAtSchema = z
  .string()
  .min(10)
  .max(64)
  .optional()
  .describe(
    "ISO 8601 creation filter, optionally prefixed with one of <, <=, >, >= (for example >2013-12-01T12:00:00Z)"
  );

const updatedSchema = z
  .string()
  .min(10)
  .max(64)
  .optional()
  .describe(
    "ISO 8601 last-update filter, optionally prefixed with one of <, <=, >, >= (for example >=2013-12-01T12:00:00Z)"
  );

const bboxSchema = z
  .string()
  .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, {
    message: "bbox must be [minLon],[minLat],[maxLon],[maxLat]",
  })
  .optional()
  .describe("Bounding box as [minLon],[minLat],[maxLon],[maxLat] in WGS84 coordinates");

const eventsInputSchema = z
  .object({
    format: formatSchema,
    status: z.string().min(1).max(64).optional().describe("Restrict to events having a given status"),
    severity: severitySchema,
    jurisdiction: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("Jurisdiction ID as returned by the jurisdiction resource"),
    eventType: eventTypeSchema,
    created: createdAtSchema,
    updated: updatedSchema,
    roadName: z.string().min(1).max(128).optional().describe("Road name, for example 'Highway 1'"),
    areaId: z.string().min(1).max(128).optional().describe("Area ID as returned by the areas resource"),
    bbox: bboxSchema,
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
export function createMcpTools(client: SurreyClient): readonly McpTool[] {
  return [
    {
      name: "list_areas",
      description:
        "List the geographical boundaries of every jurisdiction published by the Surrey Open511 API (GET /areas).",
      method: "GET",
      path: "/areas",
      operationId: "listAreas",
      inputSchema: formatInputSchema,
      handler: (input) =>
        run(formatInputSchema, input, async (parsed): Promise<Open511Collection> =>
          client.listAreas({ format: parsed.format })
        ),
    },
    {
      name: "list_events",
      description:
        "List real time traffic obstruction events (construction, incidents, special events, weather) with filters for severity, type, jurisdiction, road, area, bounding box and timestamps (GET /events).",
      method: "GET",
      path: "/events",
      operationId: "listEvents",
      inputSchema: eventsInputSchema,
      handler: (input) =>
        run(eventsInputSchema, input, async (parsed): Promise<Open511Collection> =>
          client.listEvents({
            format: parsed.format,
            status: parsed.status,
            severity: parsed.severity as EventSeverity | undefined,
            jurisdiction: parsed.jurisdiction,
            eventType: parsed.eventType as EventType | undefined,
            created: parsed.created,
            updated: parsed.updated,
            roadName: parsed.roadName,
            areaId: parsed.areaId,
            bbox: parsed.bbox,
          })
        ),
    },
    {
      name: "list_jurisdictions",
      description:
        "List the jurisdictions publishing data through this Open511 API implementation (GET /jurisdiction).",
      method: "GET",
      path: "/jurisdiction",
      operationId: "listJurisdictions",
      inputSchema: formatInputSchema,
      handler: (input) =>
        run(formatInputSchema, input, async (parsed): Promise<Open511Collection> =>
          client.listJurisdictions({ format: parsed.format })
        ),
    },
    {
      name: "list_jurisdiction_geography",
      description:
        "List the geographical boundaries for all jurisdictions as Open511 geography resources (GET /jurisdictiongeography).",
      method: "GET",
      path: "/jurisdictiongeography",
      operationId: "listJurisdictionGeography",
      inputSchema: formatInputSchema,
      handler: (input) =>
        run(formatInputSchema, input, async (parsed): Promise<Open511Collection> =>
          client.listJurisdictionGeography({ format: parsed.format })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SurreyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SurreyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SurreyClient());

export type { Open511Collection, Open511Resource };
