import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ForecastEntry,
  type ProtectionResult,
  type UvIndexResult,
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

/** Semantic MCP server exposing every operation of the OpenUV API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openuv.io-v1-openapi";
const SERVER_VERSION = "0.0.1";

const latSchema = z
  .number()
  .min(-90)
  .max(90)
  .describe("latitude, from -90.00 to 90.00");
const lngSchema = z
  .number()
  .min(-180)
  .max(180)
  .describe("longitude, from -180.00 to 180.00");
const altSchema = z
  .number()
  .min(0)
  .max(10000)
  .optional()
  .describe("Altitude in meters, from 0 to 10000m, 0m by default");
const ozoneSchema = z
  .number()
  .min(100)
  .max(550)
  .optional()
  .describe("Ozone in du (Dobson Units), from 100 to 550du");
const dtSchema = z
  .string()
  .min(1)
  .optional()
  .describe("UTC datetime in ISO-8601 format, now by default");
const apiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("OpenUV API key (x-access-token header) for this call");

const locationShape = {
  lat: latSchema,
  lng: lngSchema,
  alt: altSchema,
  ozone: ozoneSchema,
  apiKey: apiKeySchema,
};

const forecastSchema = z
  .object({
    ...locationShape,
    dt: dtSchema,
  })
  .strict();

const protectionSchema = z
  .object({
    ...locationShape,
    from: z
      .number()
      .min(0)
      .max(40)
      .describe("UV Index from value for protection datetime lookup, 0 to 40"),
    to: z
      .number()
      .min(0)
      .max(40)
      .describe("UV Index to value for protection datetime lookup, 0 to 40"),
  })
  .strict();

const uvSchema = z
  .object({
    ...locationShape,
    dt: dtSchema,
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
      name: "get_forecast",
      description:
        "Get the hourly UV Index forecast for a location and optional date from GET /forecast.",
      method: "GET",
      path: "/forecast",
      operationId: "get_forecast",
      inputSchema: forecastSchema,
      handler: (input) =>
        run(forecastSchema, input, async (parsed): Promise<ForecastEntry[]> =>
          client.getForecast({
            lat: parsed.lat,
            lng: parsed.lng,
            alt: parsed.alt,
            ozone: parsed.ozone,
            dt: parsed.dt,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "get_protection",
      description:
        "Get the daily protection time window for a location and UV Index range from GET /protection.",
      method: "GET",
      path: "/protection",
      operationId: "get_protection",
      inputSchema: protectionSchema,
      handler: (input) =>
        run(protectionSchema, input, async (parsed): Promise<ProtectionResult> =>
          client.getProtection({
            lat: parsed.lat,
            lng: parsed.lng,
            from: parsed.from,
            to: parsed.to,
            alt: parsed.alt,
            ozone: parsed.ozone,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "get_uv_index",
      description: "Get the real-time UV Index for a location from GET /uv.",
      method: "GET",
      path: "/uv",
      operationId: "get_uv_index",
      inputSchema: uvSchema,
      handler: (input) =>
        run(uvSchema, input, async (parsed): Promise<UvIndexResult> =>
          client.getUvIndex({
            lat: parsed.lat,
            lng: parsed.lng,
            alt: parsed.alt,
            ozone: parsed.ozone,
            dt: parsed.dt,
            apiKey: parsed.apiKey,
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
