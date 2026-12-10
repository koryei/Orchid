import { z } from "zod";
import {
  ApiError,
  PageSpeedClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonObject,
  type PageSpeedResponse,
  type PathValue,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the PageSpeed Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-pagespeedonline-v4-openapi";
const SERVER_VERSION = "v4";

/** Curated tool names for operations whose generic name reads poorly. */
const TOOL_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  "pagespeedonline.pagespeedapi.runpagespeed": "run_pagespeed",
};

/** Path parameter: a plain identifier, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier")
  .describe("Path parameter value");

/** Query parameter: scalar or list of scalars. */
const queryValue = z.union([
  z.string().max(4096),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(4096), z.number(), z.boolean()])).max(64),
]);

/** Input schema shared by every generic tool: path params, query params and JSON body. */
const toolInput = z
  .object({
    path: z.record(z.string(), pathParam).optional().describe("Path parameters by name"),
    query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

/** Input schema of the `run_pagespeed` tool: the analyzed URL plus optional tuning. */
const runPageSpeedInput = z
  .object({
    url: z.string().min(1).max(2048).describe("The URL to fetch and analyze"),
    filterThirdPartyResources: z
      .boolean()
      .optional()
      .describe("Indicates if third party resources should be filtered out before analysis"),
    locale: z.string().max(64).optional().describe("The locale used to localize formatted results"),
    rule: z
      .array(z.string().min(1).max(128))
      .max(64)
      .optional()
      .describe("A PageSpeed rule to run; if none are given, all rules are run"),
    screenshot: z
      .boolean()
      .optional()
      .describe("Indicates if binary data containing a screenshot should be included"),
    snapshots: z
      .boolean()
      .optional()
      .describe("Indicates if binary data containing snapshot images should be included"),
    strategy: z
      .enum(["desktop", "mobile"])
      .optional()
      .describe("The analysis strategy to use; desktop is the default"),
    utmCampaign: z.string().max(256).optional().describe("Campaign name for analytics"),
    utmSource: z.string().max(256).optional().describe("Campaign source for analytics"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Convert an operation id into a snake_case tool name, e.g. `compute.zones.get` → `zones_get`. */
export function toolNameFor(operationId: string): string {
  const override = TOOL_NAME_OVERRIDES[operationId];
  if (override !== undefined) {
    return override;
  }
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService =
    parts[0] === "pagespeedonline" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Typed semantic handler for `GET /runPagespeed`. */
async function runPageSpeedHandler(client: PageSpeedClient, input: unknown): Promise<McpToolResult> {
  const parsed = runPageSpeedInput.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const response: PageSpeedResponse = await client.runPageSpeed(parsed.data);
    return textResult(response);
  } catch (error) {
    return errorResult(error);
  }
}

/** Generic handler bound to any manifest endpoint. */
function genericHandler(client: PageSpeedClient, operationId: string) {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = toolInput.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    try {
      const data = await client.call<JsonObject>(operationId, {
        path: parsed.data.path as Record<string, PathValue> | undefined,
        query: parsed.data.query as Record<string, QueryValue> | undefined,
        body: parsed.data.body,
        signal: parsed.data.signal,
      });
      return textResult(data);
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PageSpeedClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const isRunPageSpeed = endpoint.method === "GET" && endpoint.path === "/runPagespeed";
    return {
      name,
      description: isRunPageSpeed
        ? "Runs PageSpeed analysis on the page at the specified URL and returns scores, suggestions and page statistics."
        : `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the PageSpeed Insights API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: isRunPageSpeed ? runPageSpeedInput : toolInput,
      handler: isRunPageSpeed
        ? (input: unknown) => runPageSpeedHandler(client, input)
        : genericHandler(client, endpoint.operationId),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PageSpeedClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PageSpeedClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PageSpeedClient());

export type { ClientOptions, PageSpeedResponse };
