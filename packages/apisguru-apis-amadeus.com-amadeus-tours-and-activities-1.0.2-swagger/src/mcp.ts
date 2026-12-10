import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActivitiesSearchResponse,
  type ActivityResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Tours and Activities API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger";
const SERVER_VERSION = "0.0.1";

const latitude = z
  .number()
  .min(-90)
  .max(90)
  .describe("Latitude in decimal coordinates, e.g. 41.397158");
const longitude = z
  .number()
  .min(-180)
  .max(180)
  .describe("Longitude in decimal coordinates, e.g. 2.160873");

const listActivitiesSchema = z
  .object({
    latitude,
    longitude,
    radius: z
      .number()
      .int()
      .min(0)
      .max(20)
      .optional()
      .describe("Radius of the search in kilometres, from 0 to 20 (default 1)"),
  })
  .strict();

const listActivitiesBySquareSchema = z
  .object({
    north: z.number().min(-90).max(90).describe("Latitude north of the bounding box"),
    west: z.number().min(-180).max(180).describe("Longitude west of the bounding box"),
    south: z.number().min(-90).max(90).describe("Latitude south of the bounding box"),
    east: z.number().min(-180).max(180).describe("Longitude east of the bounding box"),
  })
  .strict()
  .refine((value) => value.north >= value.south, {
    message: "north must be greater than or equal to south",
    path: ["north"],
  });

const getActivitySchema = z
  .object({
    activityId: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9._~-]+$/, "activityId must be a plain identifier such as 23642")
      .describe("Unique id of the activity, e.g. 23642"),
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
      name: "list_activities",
      description:
        "Search activities around a location from GET /shopping/activities using latitude, longitude and an optional radius in kilometres.",
      method: "GET",
      path: "/shopping/activities",
      operationId: "ListActivities",
      inputSchema: listActivitiesSchema,
      handler: (input) =>
        run(listActivitiesSchema, input, async (parsed): Promise<ActivitiesSearchResponse> =>
          client.listActivities({
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            radius: parsed.radius,
          })
        ),
    },
    {
      name: "list_activities_by_square",
      description:
        "Search activities inside a bounding box from GET /shopping/activities/by-square using north, west, south and east coordinates.",
      method: "GET",
      path: "/shopping/activities/by-square",
      operationId: "ListActivitiesBySquare",
      inputSchema: listActivitiesBySquareSchema,
      handler: (input) =>
        run(listActivitiesBySquareSchema, input, async (parsed): Promise<ActivitiesSearchResponse> =>
          client.listActivitiesBySquare({
            north: parsed.north,
            west: parsed.west,
            south: parsed.south,
            east: parsed.east,
          })
        ),
    },
    {
      name: "get_activity",
      description:
        "Retrieve a single activity by its id from GET /shopping/activities/{activityId}.",
      method: "GET",
      path: "/shopping/activities/{activityId}",
      operationId: "GETActivity",
      inputSchema: getActivitySchema,
      handler: (input) =>
        run(getActivitySchema, input, async (parsed): Promise<ActivityResponse> =>
          client.getActivity({ activityId: parsed.activityId })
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
