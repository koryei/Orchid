import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PointInfo,
  type Usage,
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

/** Semantic MCP server exposing every operation of the City Context API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-citycontext.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const radiusShape = {
  schoolSearchRadius: z
    .number()
    .int()
    .min(100)
    .max(4000)
    .optional()
    .describe("Search radius for schools in metres, between 100 and 4000"),
  parkSearchRadius: z
    .number()
    .int()
    .min(100)
    .max(2000)
    .optional()
    .describe("Search radius for parks in metres, between 100 and 2000"),
  userKey: z.string().min(1).optional().describe("Per-call City Context user key overriding the client key"),
};

const byPointSchema = z
  .object({
    lat: z.number().min(-85).max(85).describe("Latitude in decimal degrees (SRID 4326)"),
    lon: z.number().min(-180).max(180).describe("Longitude in decimal degrees (SRID 4326)"),
    ...radiusShape,
  })
  .strict();

const byPostcodeSchema = z
  .object({
    postcode: z.string().min(1).describe("UK postcode, e.g. SW1A 2AA"),
    ...radiusShape,
  })
  .strict();

const usageSchema = z.object({}).strict();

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
      name: "by_point",
      description:
        "Query City Context by coordinates (SRID 4326 decimal degrees) from GET /@{lat},{lon}: returns location, LSOA statistics, nearby parks and schools.",
      method: "GET",
      path: "/@{lat},{lon}",
      operationId: "byPoint",
      inputSchema: byPointSchema,
      handler: (input) =>
        run(byPointSchema, input, async (parsed): Promise<PointInfo> =>
          client.byPoint({
            lat: parsed.lat,
            lon: parsed.lon,
            schoolSearchRadius: parsed.schoolSearchRadius,
            parkSearchRadius: parsed.parkSearchRadius,
            userKey: parsed.userKey,
          })
        ),
    },
    {
      name: "by_postcode",
      description:
        "Query City Context by UK postcode from GET /postcodes/{postcode}: returns location, LSOA statistics, nearby parks and schools.",
      method: "GET",
      path: "/postcodes/{postcode}",
      operationId: "byPostcode",
      inputSchema: byPostcodeSchema,
      handler: (input) =>
        run(byPostcodeSchema, input, async (parsed): Promise<PointInfo> =>
          client.byPostcode({
            postcode: parsed.postcode,
            schoolSearchRadius: parsed.schoolSearchRadius,
            parkSearchRadius: parsed.parkSearchRadius,
            userKey: parsed.userKey,
          })
        ),
    },
    {
      name: "usage",
      description: "Get the authenticated user's plan, monthly allowance and usage for the current period from GET /usage.",
      method: "GET",
      path: "/usage",
      operationId: "usage",
      inputSchema: usageSchema,
      handler: (input) => run(usageSchema, input, async (): Promise<Usage> => client.usage()),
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
