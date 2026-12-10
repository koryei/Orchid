import { z } from "zod";
import {
  ApiError,
  ChromeUxReportClient,
  type ClientOptions,
  type CommonQueryParams,
  type QueryHistoryRequest,
  type QueryHistoryResponse,
  type QueryRequest,
  type QueryResponse,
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

/** Semantic MCP server exposing every operation of the Chrome UX Report API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-chromeuxreport-v1-openapi";
const SERVER_VERSION = "0.0.1";

const formFactorSchema = z.enum(["ALL_FORM_FACTORS", "PHONE", "DESKTOP", "TABLET"]);

const metricsSchema = z
  .array(z.string().min(1))
  .optional()
  .describe(
    "Metrics to include, e.g. first_contentful_paint, largest_contentful_paint, cumulative_layout_shift"
  );

const commonQuerySchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the JSON response"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload type"),
};

interface CommonQueryInput {
  readonly xgafv?: "1" | "2" | undefined;
  readonly accessToken?: string | undefined;
  readonly alt?: "json" | "media" | "proto" | undefined;
  readonly callback?: string | undefined;
  readonly fields?: string | undefined;
  readonly key?: string | undefined;
  readonly oauthToken?: string | undefined;
  readonly prettyPrint?: boolean | undefined;
  readonly quotaUser?: string | undefined;
  readonly uploadProtocol?: string | undefined;
  readonly uploadType?: string | undefined;
}

function pickCommonQuery(parsed: CommonQueryInput): CommonQueryParams {
  const out: {
    -readonly [K in keyof CommonQueryParams]: CommonQueryParams[K];
  } = {};
  if (parsed.xgafv !== undefined) out.xgafv = parsed.xgafv;
  if (parsed.accessToken !== undefined) out.accessToken = parsed.accessToken;
  if (parsed.alt !== undefined) out.alt = parsed.alt;
  if (parsed.callback !== undefined) out.callback = parsed.callback;
  if (parsed.fields !== undefined) out.fields = parsed.fields;
  if (parsed.key !== undefined) out.key = parsed.key;
  if (parsed.oauthToken !== undefined) out.oauthToken = parsed.oauthToken;
  if (parsed.prettyPrint !== undefined) out.prettyPrint = parsed.prettyPrint;
  if (parsed.quotaUser !== undefined) out.quotaUser = parsed.quotaUser;
  if (parsed.uploadProtocol !== undefined) out.uploadProtocol = parsed.uploadProtocol;
  if (parsed.uploadType !== undefined) out.uploadType = parsed.uploadType;
  return out;
}

const queryRecordSchema = z
  .object({
    origin: z.string().min(1).optional().describe("Origin url pattern, e.g. https://example.com"),
    url: z.string().min(1).optional().describe("Arbitrary url pattern, e.g. https://example.com/"),
    formFactor: formFactorSchema.optional().describe("Device class the record data should belong to"),
    effectiveConnectionType: z
      .string()
      .min(1)
      .optional()
      .describe("Effective connection type: offline, slow-2G, 2G, 3G or 4G"),
    metrics: metricsSchema,
    ...commonQuerySchema,
  })
  .strict();

const queryHistoryRecordSchema = z
  .object({
    origin: z.string().min(1).optional().describe("Origin url pattern, e.g. https://example.com"),
    url: z.string().min(1).optional().describe("Arbitrary url pattern, e.g. https://example.com/"),
    formFactor: formFactorSchema.optional().describe("Device class the record data should belong to"),
    metrics: metricsSchema,
    ...commonQuerySchema,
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
export function createMcpTools(client: ChromeUxReportClient): readonly McpTool[] {
  return [
    {
      name: "query_record",
      description:
        "Query the Chrome UX Report for a single record (histogram, percentiles, fractions) of a given origin or url via POST /v1/records:queryRecord.",
      method: "POST",
      path: "/v1/records:queryRecord",
      operationId: "chromeuxreport.records.queryRecord",
      inputSchema: queryRecordSchema,
      handler: (input) =>
        run(queryRecordSchema, input, async (parsed): Promise<QueryResponse> => {
          const request: QueryRequest = {
            ...(parsed.origin !== undefined ? { origin: parsed.origin } : {}),
            ...(parsed.url !== undefined ? { url: parsed.url } : {}),
            ...(parsed.formFactor !== undefined ? { formFactor: parsed.formFactor } : {}),
            ...(parsed.effectiveConnectionType !== undefined
              ? { effectiveConnectionType: parsed.effectiveConnectionType }
              : {}),
            ...(parsed.metrics !== undefined ? { metrics: parsed.metrics } : {}),
          };
          return client.queryRecord(request, pickCommonQuery(parsed));
        }),
    },
    {
      name: "query_history_record",
      description:
        "Query the Chrome UX Report for a timeseries history record of a given origin or url via POST /v1/records:queryHistoryRecord.",
      method: "POST",
      path: "/v1/records:queryHistoryRecord",
      operationId: "chromeuxreport.records.queryHistoryRecord",
      inputSchema: queryHistoryRecordSchema,
      handler: (input) =>
        run(queryHistoryRecordSchema, input, async (parsed): Promise<QueryHistoryResponse> => {
          const request: QueryHistoryRequest = {
            ...(parsed.origin !== undefined ? { origin: parsed.origin } : {}),
            ...(parsed.url !== undefined ? { url: parsed.url } : {}),
            ...(parsed.formFactor !== undefined ? { formFactor: parsed.formFactor } : {}),
            ...(parsed.metrics !== undefined ? { metrics: parsed.metrics } : {}),
          };
          return client.queryHistoryRecord(request, pickCommonQuery(parsed));
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChromeUxReportClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChromeUxReportClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChromeUxReportClient());

export type { ClientOptions };
