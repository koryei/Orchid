import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  PROVINCE_IDS,
  type ClientOptions,
  type HolidaysResponse,
  type HolidayResponse,
  type ProvinceResponse,
  type ProvincesResponse,
  type RootResponse,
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

/** Semantic MCP server exposing every operation of the Canada Holidays API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-canada-holidays.ca-1.8.0-openapi";
const SERVER_VERSION = "1.8.0";

const yearSchema = z
  .number()
  .int()
  .min(2016)
  .max(2029)
  .optional()
  .describe("A calendar year between 2016 and 2029 (API default 2023)");

const optionalSchema = z
  .enum(["1", "0", "true", "false"])
  .optional()
  .describe("If true or 1, include optional holidays from Alberta and BC");

const federalSchema = z
  .enum(["1", "0", "true", "false"])
  .optional()
  .describe("If true or 1 only federal holidays are returned; if false or 0 none are");

const provinceIdSchema = z
  .enum(PROVINCE_IDS)
  .describe("A Canadian province or territory abbreviation, e.g. MB");

const rootSchema = z.object({}).strict();

const holidaysSchema = z
  .object({
    year: yearSchema,
    federal: federalSchema,
    optional: optionalSchema,
  })
  .strict();

const holidaySchema = z
  .object({
    holidayId: z.number().int().min(1).max(32).describe("Primary key for a holiday (1-32)"),
    year: yearSchema,
    optional: optionalSchema,
  })
  .strict();

const provincesSchema = z
  .object({
    year: yearSchema,
    optional: optionalSchema,
  })
  .strict();

const provinceSchema = z
  .object({
    provinceId: provinceIdSchema,
    year: yearSchema,
    optional: optionalSchema,
  })
  .strict();

const specSchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_root",
      description:
        "Get the welcome message with links to the holidays, provinces and spec resources from GET /api/v1.",
      method: "GET",
      path: "/api/v1",
      operationId: "Root",
      inputSchema: rootSchema,
      handler: (input) =>
        run(rootSchema, input, async (): Promise<RootResponse> => client.getRoot()),
    },
    {
      name: "get_holidays",
      description:
        "List Canadian public holidays with the regions observing each one from GET /api/v1/holidays.",
      method: "GET",
      path: "/api/v1/holidays",
      operationId: "Holidays",
      inputSchema: holidaysSchema,
      handler: (input) =>
        run(holidaysSchema, input, async (parsed): Promise<HolidaysResponse> =>
          client.getHolidays({ year: parsed.year, federal: parsed.federal, optional: parsed.optional })
        ),
    },
    {
      name: "get_holiday",
      description: "Get one Canadian statutory holiday by integer id from GET /api/v1/holidays/{holidayId}.",
      method: "GET",
      path: "/api/v1/holidays/{holidayId}",
      operationId: "Holiday",
      inputSchema: holidaySchema,
      handler: (input) =>
        run(holidaySchema, input, async (parsed): Promise<HolidayResponse> =>
          client.getHoliday(parsed.holidayId, { year: parsed.year, optional: parsed.optional })
        ),
    },
    {
      name: "get_provinces",
      description:
        "List Canadian provinces and territories with their associated holidays from GET /api/v1/provinces.",
      method: "GET",
      path: "/api/v1/provinces",
      operationId: "Provinces",
      inputSchema: provincesSchema,
      handler: (input) =>
        run(provincesSchema, input, async (parsed): Promise<ProvincesResponse> =>
          client.getProvinces({ year: parsed.year, optional: parsed.optional })
        ),
    },
    {
      name: "get_province",
      description:
        "Get one Canadian province or territory by abbreviation with its holidays from GET /api/v1/provinces/{provinceId}.",
      method: "GET",
      path: "/api/v1/provinces/{provinceId}",
      operationId: "Province",
      inputSchema: provinceSchema,
      handler: (input) =>
        run(provinceSchema, input, async (parsed): Promise<ProvinceResponse> =>
          client.getProvince(parsed.provinceId, { year: parsed.year, optional: parsed.optional })
        ),
    },
    {
      name: "get_spec",
      description: "Get the JSON API schema as a YAML document from GET /api/v1/spec.",
      method: "GET",
      path: "/api/v1/spec",
      operationId: "Spec",
      inputSchema: specSchema,
      handler: (input) => run(specSchema, input, async (): Promise<string> => client.getSpec()),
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
