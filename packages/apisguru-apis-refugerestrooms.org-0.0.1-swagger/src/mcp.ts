import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PageParams,
  type Restroom,
  type RestroomsByDateParams,
  type RestroomsByLocationParams,
  type RestroomsSearchParams,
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

/** Semantic MCP server exposing every operation of the Refuge Restrooms API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-refugerestrooms.org-0.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const pageFields = {
  page: z.number().int().min(1).optional().describe("Page offset to fetch (default 1)"),
  per_page: z.number().int().min(1).optional().describe("Number of results to return per page (default 10)"),
  offset: z.number().int().min(0).optional().describe("Pad a number of results (default 0)"),
  ada: z.boolean().optional().describe("Only return restrooms that are ADA accessible"),
  unisex: z.boolean().optional().describe("Only return restrooms that are unisex"),
};

const restroomsSchema = z.object({ ...pageFields }).strict();

const restroomsByDateSchema = z
  .object({
    ...pageFields,
    updated: z
      .boolean()
      .optional()
      .describe("Return restroom records updated (rather than created) since the given date"),
    day: z.number().int().min(1).max(31).describe("Day of the reference date"),
    month: z.number().int().min(1).max(12).describe("Month of the reference date"),
    year: z.number().int().min(1900).describe("Year of the reference date"),
  })
  .strict();

const restroomsByLocationSchema = z
  .object({
    ...pageFields,
    lat: z.number().min(-90).max(90).describe("Latitude of the search point"),
    lng: z.number().min(-180).max(180).describe("Longitude of the search point"),
  })
  .strict();

const restroomsSearchSchema = z
  .object({
    ...pageFields,
    query: z.string().min(1).describe("Full-text search query"),
  })
  .strict();

/** Input carrying the pagination/filter fields shared by every list operation. */
interface PageInput {
  page?: number;
  per_page?: number;
  offset?: number;
  ada?: boolean;
  unisex?: boolean;
}

/** Map the OpenAPI query names onto the SDK parameter names. */
function toPageParams(input: PageInput): PageParams {
  const params: PageParams = {};
  if (input.page !== undefined) params.page = input.page;
  if (input.per_page !== undefined) params.perPage = input.per_page;
  if (input.offset !== undefined) params.offset = input.offset;
  if (input.ada !== undefined) params.ada = input.ada;
  if (input.unisex !== undefined) params.unisex = input.unisex;
  return params;
}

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
      name: "get_restrooms",
      description:
        "Get all restroom records ordered by date descending, optionally filtered by ADA accessibility or unisex status (GET /v1/restrooms).",
      method: "GET",
      path: "/v1/restrooms",
      operationId: "getV1Restrooms",
      inputSchema: restroomsSchema,
      handler: (input) =>
        run(restroomsSchema, input, async (parsed): Promise<Restroom[]> => client.getRestrooms(toPageParams(parsed))),
    },
    {
      name: "get_restrooms_by_date",
      description:
        "Search for restroom records updated or created on or after a given day/month/year (GET /v1/restrooms/by_date).",
      method: "GET",
      path: "/v1/restrooms/by_date",
      operationId: "getV1RestroomsByDate",
      inputSchema: restroomsByDateSchema,
      handler: (input) =>
        run(restroomsByDateSchema, input, async (parsed): Promise<Restroom[]> => {
          const params: RestroomsByDateParams = {
            ...toPageParams(parsed),
            day: parsed.day,
            month: parsed.month,
            year: parsed.year,
          };
          if (parsed.updated !== undefined) params.updated = parsed.updated;
          return client.getRestroomsByDate(params);
        }),
    },
    {
      name: "get_restrooms_by_location",
      description: "Search for restroom records near a latitude/longitude point (GET /v1/restrooms/by_location).",
      method: "GET",
      path: "/v1/restrooms/by_location",
      operationId: "getV1RestroomsByLocation",
      inputSchema: restroomsByLocationSchema,
      handler: (input) =>
        run(restroomsByLocationSchema, input, async (parsed): Promise<Restroom[]> => {
          const params: RestroomsByLocationParams = {
            ...toPageParams(parsed),
            lat: parsed.lat,
            lng: parsed.lng,
          };
          return client.getRestroomsByLocation(params);
        }),
    },
    {
      name: "search_restrooms",
      description: "Perform a full-text search of restroom records (GET /v1/restrooms/search).",
      method: "GET",
      path: "/v1/restrooms/search",
      operationId: "getV1RestroomsSearch",
      inputSchema: restroomsSearchSchema,
      handler: (input) =>
        run(restroomsSearchSchema, input, async (parsed): Promise<Restroom[]> => {
          const params: RestroomsSearchParams = { ...toPageParams(parsed), query: parsed.query };
          return client.searchRestrooms(params);
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
