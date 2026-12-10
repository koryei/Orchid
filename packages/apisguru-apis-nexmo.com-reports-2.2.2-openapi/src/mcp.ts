import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Report,
  type ReportList,
  type RecordsResponse,
  type BinaryResponse,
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

/** Semantic MCP server exposing every operation of the Vonage Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-reports-2.2.2-openapi";
const SERVER_VERSION = "2.2.2";

const reportProductSchema = z.enum([
  "SMS",
  "VOICE-CALL",
  "IN-APP-VOICE",
  "WEBSOCKET-CALL",
  "VERIFY-API",
  "NUMBER-INSIGHT",
  "MESSAGES",
  "CONVERSATIONS",
  "ASR",
]);

const recordsProductSchema = z.enum([
  "SMS",
  "VOICE-CALL",
  "VOICE-FAILED",
  "IN-APP-VOICE",
  "WEBSOCKET-CALL",
  "VERIFY-API",
  "NUMBER-INSIGHT",
  "MESSAGES",
  "ASR",
  "CONVERSATIONS",
  "REPORTS-USAGE",
]);

const directionSchema = z.enum(["inbound", "outbound"]);

const reportIdSchema = z.string().min(1).describe("UUID of the report request");

const listReportsSchema = z
  .object({
    account_id: z.string().min(8).max(8).describe("The account for which the list of reports is queried"),
    status: z
      .string()
      .min(1)
      .describe("Comma-separated report statuses, e.g. SUCCESS, FAILED"),
    date_from: z.string().optional().describe("ISO-8601 date from which reports are listed"),
    date_to: z.string().optional().describe("ISO-8601 date until which reports are listed"),
  })
  .strict();

const createReportSchema = z
  .object({
    product: reportProductSchema.describe("Product the report is generated for"),
    account_id: z.string().min(1).describe("Account ID the report is generated for"),
    date_start: z.string().optional().describe("ISO-8601 start of the reporting window"),
    date_end: z.string().optional().describe("ISO-8601 end of the reporting window"),
    callback_url: z.string().url().optional().describe("URL receiving the completion callback"),
    include_subaccounts: z.boolean().optional().describe("Whether to include subaccount records"),
    direction: directionSchema.optional().describe("Communication direction filter"),
    from: z.string().optional().describe("Request from this number"),
    to: z.string().optional().describe("Request to this number"),
    status: z.string().optional().describe("Status filter for the report rows"),
    id: z.string().optional().describe("UUID of a single message or call"),
    include_message: z.boolean().optional().describe("Include the message text in the report"),
  })
  .strict();

const getRecordsSchema = z
  .object({
    account_id: z.string().min(8).max(8).describe("The account for which records are queried"),
    product: recordsProductSchema.describe("The product to return records for"),
    direction: directionSchema.optional().describe("Direction of the communication"),
    id: z.string().optional().describe("Comma-separated UUIDs of messages or calls"),
    date_start: z.string().optional().describe("ISO-8601 start of the record window"),
    date_end: z.string().optional().describe("ISO-8601 end of the record window"),
    include_message: z.boolean().optional().describe("Include the message contents"),
    show_concatenated: z.boolean().optional().describe("Flag SMS split into multiple parts"),
    status: z
      .enum(["delivered", "expired", "failed", "rejected", "accepted", "buffered", "unknown", "deleted"])
      .optional()
      .describe("SMS status filter"),
  })
  .strict();

const reportIdInputSchema = z.object({ report_id: reportIdSchema }).strict();

const fileIdInputSchema = z
  .object({ file_id: z.string().min(1).describe("UUID of the rendered report file") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function binaryResult(data: BinaryResponse): McpToolResult {
  const base64 = btoa(String.fromCharCode(...data.bytes));
  return textResult({ contentType: data.contentType, status: data.status, base64 });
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
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  format: (data: Out) => McpToolResult = textResult
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return format(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_reports",
      description: "List reports of an account filtered by status and date range from GET /v2/reports.",
      method: "GET",
      path: "/v2/reports",
      operationId: "list-reports",
      inputSchema: listReportsSchema,
      handler: (input) =>
        run(listReportsSchema, input, async (parsed): Promise<ReportList> => client.listReports(parsed)),
    },
    {
      name: "create_async_report",
      description: "Request an asynchronous activity report for a product from POST /v2/reports.",
      method: "POST",
      path: "/v2/reports",
      operationId: "create-async-report",
      inputSchema: createReportSchema,
      handler: (input) =>
        run(createReportSchema, input, async (parsed): Promise<Report> => client.createAsyncReport(parsed)),
    },
    {
      name: "get_records",
      description: "Fetch usage records synchronously for a product from GET /v2/reports/records.",
      method: "GET",
      path: "/v2/reports/records",
      operationId: "get-records",
      inputSchema: getRecordsSchema,
      handler: (input) =>
        run(getRecordsSchema, input, async (parsed): Promise<RecordsResponse> => client.getRecords(parsed)),
    },
    {
      name: "cancel_report",
      description: "Cancel a pending or processing report from DELETE /v2/reports/{report_id}.",
      method: "DELETE",
      path: "/v2/reports/{report_id}",
      operationId: "cancel-report",
      inputSchema: reportIdInputSchema,
      handler: (input) =>
        run(reportIdInputSchema, input, async (parsed): Promise<Report> => client.cancelReport(parsed.report_id)),
    },
    {
      name: "get_report",
      description: "Retrieve status and metadata of a report from GET /v2/reports/{report_id}.",
      method: "GET",
      path: "/v2/reports/{report_id}",
      operationId: "get-report",
      inputSchema: reportIdInputSchema,
      handler: (input) =>
        run(reportIdInputSchema, input, async (parsed): Promise<Report> => client.getReport(parsed.report_id)),
    },
    {
      name: "download_report",
      description: "Download the zipped CSV archive of a rendered report from GET /v3/media/{file_id}.",
      method: "GET",
      path: "/v3/media/{file_id}",
      operationId: "download-report",
      inputSchema: fileIdInputSchema,
      handler: (input) =>
        run(
          fileIdInputSchema,
          input,
          async (parsed): Promise<BinaryResponse> => client.downloadReport(parsed.file_id),
          binaryResult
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
