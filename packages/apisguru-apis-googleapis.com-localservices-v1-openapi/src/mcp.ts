import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountReportsSearchParams,
  type DetailedLeadReportsSearchParams,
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

/** Semantic MCP server exposing every operation of the Local Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-localservices-v1-openapi";
const SERVER_VERSION = "0.0.1";

const datePartsSchema = z
  .object({
    day: z
      .number()
      .int()
      .optional()
      .describe("Day of a month (1-31), 0 to specify a year by itself"),
    month: z.number().int().optional().describe("Month of a year (1-12), 0 to specify a year"),
    year: z.number().int().optional().describe("Year of the date (1-9999), 0 for no year"),
  })
  .strict();

const systemFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key of the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented, human readable response"),
  quotaUser: z.string().max(40).optional().describe("Quota-tracking string, max 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const reportSearchFields = {
  endDate: datePartsSchema.optional().describe("End of the requested date range"),
  pageSize: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Maximum number of reports to return (default 1000, max 10000)"),
  pageToken: z.string().min(1).optional().describe("nextPageToken from a previous response"),
  query: z
    .string()
    .min(1)
    .optional()
    .describe("Case-insensitive search expression, e.g. manager_customer_id:123"),
  startDate: datePartsSchema.optional().describe("Start of the requested date range"),
};

const accountReportsSchema = z.object({ ...systemFields, ...reportSearchFields }).strict();

const detailedLeadReportsSchema = z.object({ ...systemFields, ...reportSearchFields }).strict();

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

function toParams(parsed: z.infer<typeof accountReportsSchema>): AccountReportsSearchParams {
  return { ...parsed };
}

function toLeadParams(parsed: z.infer<typeof detailedLeadReportsSchema>): DetailedLeadReportsSearchParams {
  return { ...parsed };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "account_reports_search",
      description:
        "Get account reports with aggregate account data of all linked GLS accounts from GET /v1/accountReports:search. Requires a manager customer id and a credential with read access.",
      method: "GET",
      path: "/v1/accountReports:search",
      operationId: "localservices.accountReports.search",
      inputSchema: accountReportsSchema,
      handler: (input) =>
        run(accountReportsSchema, input, (parsed) => client.searchAccountReports(toParams(parsed))),
    },
    {
      name: "detailed_lead_reports_search",
      description:
        "Get detailed lead reports for leads received by all linked GLS accounts from GET /v1/detailedLeadReports:search. Requires a manager customer id and a credential with read access.",
      method: "GET",
      path: "/v1/detailedLeadReports:search",
      operationId: "localservices.detailedLeadReports.search",
      inputSchema: detailedLeadReportsSchema,
      handler: (input) =>
        run(detailedLeadReportsSchema, input, (parsed) =>
          client.searchDetailedLeadReports(toLeadParams(parsed))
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
