import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PropertyMortgageResults,
  type ReceivershipCaseResults,
  type ReportingParams,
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

/** Semantic MCP server exposing every operation of the LetMC V3 reporting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-reporting-v3-reporting-swagger";
const SERVER_VERSION = "v3-reporting";

const reportingFields = {
  shortName: z.string().min(1).describe("The unique client short-name"),
  branchID: z.string().min(1).describe("The unique ID of the Branch"),
  startDate: z.string().min(1).describe("The date to search from (ISO-8601 date-time)"),
  offset: z.number().int().min(0).describe("The index of the first item to return"),
  count: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .describe("The maximum number of items to return (up to 1000 per request)"),
};

const mortgagesByCreatedDateSchema = z.object(reportingFields).strict();
const mortgagesByUpdatedDateSchema = z.object(reportingFields).strict();
const repossessionsByCreatedDateSchema = z.object(reportingFields).strict();
const repossessionsByUpdatedDateSchema = z.object(reportingFields).strict();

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

function toReportingParams(parsed: z.infer<typeof mortgagesByCreatedDateSchema>): ReportingParams {
  return {
    shortName: parsed.shortName,
    branchID: parsed.branchID,
    startDate: parsed.startDate,
    offset: parsed.offset,
    count: parsed.count,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "mortgages_by_created_date",
      description:
        "Return a collection of mortgages by created date from a specific date " +
        "(GET /v3/reporting/{shortName}/mortgagesbycreateddate).",
      method: "GET",
      path: "/v3/reporting/{shortName}/mortgagesbycreateddate",
      operationId: "ReportingController_MortgagesByCreatedDate",
      inputSchema: mortgagesByCreatedDateSchema,
      handler: (input) =>
        run(
          mortgagesByCreatedDateSchema,
          input,
          async (parsed): Promise<PropertyMortgageResults> =>
            client.mortgagesByCreatedDate(toReportingParams(parsed))
        ),
    },
    {
      name: "mortgages_by_updated_date",
      description:
        "Return a collection of all mortgages updated from a specific date " +
        "(GET /v3/reporting/{shortName}/mortgagesbyupdateddate).",
      method: "GET",
      path: "/v3/reporting/{shortName}/mortgagesbyupdateddate",
      operationId: "ReportingController_MortgagesByUpdatedDate",
      inputSchema: mortgagesByUpdatedDateSchema,
      handler: (input) =>
        run(
          mortgagesByUpdatedDateSchema,
          input,
          async (parsed): Promise<PropertyMortgageResults> =>
            client.mortgagesByUpdatedDate(toReportingParams(parsed))
        ),
    },
    {
      name: "repossessions_by_created_date",
      description:
        "Return a collection of repossessions by created date from a specific date " +
        "(GET /v3/reporting/{shortName}/repossesionsbycreateddate).",
      method: "GET",
      path: "/v3/reporting/{shortName}/repossesionsbycreateddate",
      operationId: "ReportingController_RepossessionsByCreatedDate",
      inputSchema: repossessionsByCreatedDateSchema,
      handler: (input) =>
        run(
          repossessionsByCreatedDateSchema,
          input,
          async (parsed): Promise<ReceivershipCaseResults> =>
            client.repossessionsByCreatedDate(toReportingParams(parsed))
        ),
    },
    {
      name: "repossessions_by_updated_date",
      description:
        "Return a collection of all reposessions updated from a specific date " +
        "(GET /v3/reporting/{shortName}/repossesionsbyupdateddate).",
      method: "GET",
      path: "/v3/reporting/{shortName}/repossesionsbyupdateddate",
      operationId: "ReportingController_RepossessionsByUpdatedDate",
      inputSchema: repossessionsByUpdatedDateSchema,
      handler: (input) =>
        run(
          repossessionsByUpdatedDateSchema,
          input,
          async (parsed): Promise<ReceivershipCaseResults> =>
            client.repossessionsByUpdatedDate(toReportingParams(parsed))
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
