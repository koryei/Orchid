import { z } from "zod";
import {
  ApiError,
  WorldTimeClient,
  type ClientOptions,
  type DateTimeResponse,
  type TimezoneList,
} from "./client.js";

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

/** Semantic MCP server exposing every operation of the World Time API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-worldtimeapi.org-20210108-openapi";
const SERVER_VERSION = "20210108";

const ipv4Schema = z
  .string()
  .min(1)
  .regex(/^[0-9A-Za-z.:_-]+$/, "must be a plain IPv4 (or IPv6) address")
  .describe("IPv4 address whose location should be resolved");

const areaSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_+-]+$/, "must be a timezone area such as Europe")
  .describe("timezone area, for example Europe");

const locationSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_+-]+$/, "must be a timezone location such as London")
  .describe("timezone location inside the area, for example London");

const regionSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_+-]+$/, "must be a timezone region")
  .describe("optional region inside the location");

const emptyInputSchema = z.object({}).strict();

const ipv4InputSchema = z.object({ ipv4: ipv4Schema }).strict();

const areaInputSchema = z.object({ area: areaSchema }).strict();

const locationInputSchema = z.object({ area: areaSchema, location: locationSchema }).strict();

const regionInputSchema = z
  .object({ area: areaSchema, location: locationSchema, region: regionSchema })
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
export function createMcpTools(client: WorldTimeClient): readonly McpTool[] {
  return [
    {
      name: "get_ip_time",
      description: "Return the current time for the caller's IP address as JSON (GET /ip).",
      method: "GET",
      path: "/ip",
      operationId: "getIp",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<DateTimeResponse> => client.getIp()),
    },
    {
      name: "get_ip_time_text",
      description: "Return the current time for the caller's IP address as plain text (GET /ip.txt).",
      method: "GET",
      path: "/ip.txt",
      operationId: "getIpText",
      inputSchema: emptyInputSchema,
      handler: (input) => run(emptyInputSchema, input, async (): Promise<string> => client.getIpText()),
    },
    {
      name: "get_ip_time_for_ipv4",
      description: "Return the current time for a specific IPv4 address as JSON (GET /ip/{ipv4}).",
      method: "GET",
      path: "/ip/{ipv4}",
      operationId: "getIpForIpv4",
      inputSchema: ipv4InputSchema,
      handler: (input) =>
        run(ipv4InputSchema, input, async (parsed): Promise<DateTimeResponse> =>
          client.getIpForIpv4({ ipv4: parsed.ipv4 })
        ),
    },
    {
      name: "get_ip_time_for_ipv4_text",
      description: "Return the current time for a specific IPv4 address as plain text (GET /ip/{ipv4}.txt).",
      method: "GET",
      path: "/ip/{ipv4}.txt",
      operationId: "getIpForIpv4Text",
      inputSchema: ipv4InputSchema,
      handler: (input) =>
        run(ipv4InputSchema, input, async (parsed): Promise<string> =>
          client.getIpForIpv4Text({ ipv4: parsed.ipv4 })
        ),
    },
    {
      name: "list_timezones",
      description: "List every available timezone as JSON (GET /timezone).",
      method: "GET",
      path: "/timezone",
      operationId: "listTimezones",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<TimezoneList> => client.listTimezones()),
    },
    {
      name: "list_timezones_text",
      description: "List every available timezone as plain text, one per line (GET /timezone.txt).",
      method: "GET",
      path: "/timezone.txt",
      operationId: "listTimezonesText",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<string> => client.listTimezonesText()),
    },
    {
      name: "list_timezones_for_area",
      description: "List the timezones available for an area as JSON (GET /timezone/{area}).",
      method: "GET",
      path: "/timezone/{area}",
      operationId: "listTimezonesForArea",
      inputSchema: areaInputSchema,
      handler: (input) =>
        run(areaInputSchema, input, async (parsed): Promise<TimezoneList> =>
          client.listTimezonesForArea({ area: parsed.area })
        ),
    },
    {
      name: "list_timezones_for_area_text",
      description: "List the timezones available for an area as plain text (GET /timezone/{area}.txt).",
      method: "GET",
      path: "/timezone/{area}.txt",
      operationId: "listTimezonesForAreaText",
      inputSchema: areaInputSchema,
      handler: (input) =>
        run(areaInputSchema, input, async (parsed): Promise<string> =>
          client.listTimezonesForAreaText({ area: parsed.area })
        ),
    },
    {
      name: "get_time_for_location",
      description: "Return the current time for an area/location timezone as JSON (GET /timezone/{area}/{location}).",
      method: "GET",
      path: "/timezone/{area}/{location}",
      operationId: "getTimeForLocation",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<DateTimeResponse> =>
          client.getTimeForLocation({ area: parsed.area, location: parsed.location })
        ),
    },
    {
      name: "get_time_for_location_text",
      description:
        "Return the current time for an area/location timezone as plain text (GET /timezone/{area}/{location}.txt).",
      method: "GET",
      path: "/timezone/{area}/{location}.txt",
      operationId: "getTimeForLocationText",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<string> =>
          client.getTimeForLocationText({ area: parsed.area, location: parsed.location })
        ),
    },
    {
      name: "get_time_for_region",
      description:
        "Return the current time for an area/location/region timezone as JSON (GET /timezone/{area}/{location}/{region}).",
      method: "GET",
      path: "/timezone/{area}/{location}/{region}",
      operationId: "getTimeForRegion",
      inputSchema: regionInputSchema,
      handler: (input) =>
        run(regionInputSchema, input, async (parsed): Promise<DateTimeResponse> =>
          client.getTimeForRegion({
            area: parsed.area,
            location: parsed.location,
            region: parsed.region,
          })
        ),
    },
    {
      name: "get_time_for_region_text",
      description:
        "Return the current time for an area/location/region timezone as plain text (GET /timezone/{area}/{location}/{region}.txt).",
      method: "GET",
      path: "/timezone/{area}/{location}/{region}.txt",
      operationId: "getTimeForRegionText",
      inputSchema: regionInputSchema,
      handler: (input) =>
        run(regionInputSchema, input, async (parsed): Promise<string> =>
          client.getTimeForRegionText({
            area: parsed.area,
            location: parsed.location,
            region: parsed.region,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorldTimeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorldTimeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorldTimeClient());

/** Convenience factory accepting SDK client options. */
export function createDefaultServer(options: ClientOptions = {}): McpServer {
  return createMcpServer(new WorldTimeClient(options));
}
