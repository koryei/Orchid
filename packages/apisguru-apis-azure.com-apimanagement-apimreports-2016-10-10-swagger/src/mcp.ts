import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  REPORT_AGGREGATIONS,
  REPORTS_PATH_TEMPLATE,
  SERVICE_PATH_TEMPLATE,
  type ReportAggregation,
  type ReportCollection,
  type ReportRecordContract,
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

/** Semantic MCP server exposing every operation of the Reports service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimreports-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";
const DEFAULT_API_VERSION = "2016-10-10";
const AGGREGATION_VALUES = [
  "byApi",
  "byGeo",
  "byOperation",
  "byProduct",
  "bySubscription",
  "byTime",
  "byUser",
] as const;

const aggregationSchema = z
  .enum(AGGREGATION_VALUES)
  .describe(`Report aggregation dimension, one of: ${REPORT_AGGREGATIONS.join(", ")}`);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const filterSchema = z.string().max(2000).optional().describe("The filter to apply on the operation ($filter)");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return ($top)");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip ($skip)");
const intervalSchema = z
  .string()
  .max(64)
  .regex(/^P(?=\d|T)(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+(\.\d+)?S)?)?$/)
  .optional()
  .describe(
    "By time interval as an ISO 8601 duration; only applicable to the byTime aggregation and must be a non-zero multiple of 15 minutes"
  );

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const listFields = {
  filter: filterSchema,
  top: topSchema,
  skip: skipSchema,
  interval: intervalSchema,
};

const reportsListSchema = z
  .object({ ...serviceFields, aggregation: aggregationSchema, ...listFields })
  .strict();

const reportsAllSchema = z
  .object({
    ...serviceFields,
    aggregation: aggregationSchema,
    ...listFields,
    maxPages: z.number().int().min(1).max(1000).optional().describe("Maximum number of pages to follow"),
  })
  .strict();

const reportsValidateSchema = z
  .object({ ...serviceFields, aggregation: aggregationSchema })
  .strict();

const serviceSchema = z.object(serviceFields).strict();

const nextLinkSchema = z
  .object({ nextLink: z.string().min(1).max(4000).describe("Paging nextLink to validate") })
  .strict();

const recordSchema = z
  .object({
    apiId: z.string().optional(),
    apiRegion: z.string().optional(),
    apiTimeAvg: z.number().optional(),
    apiTimeMax: z.number().optional(),
    apiTimeMin: z.number().optional(),
    bandwidth: z.number().optional(),
    cacheHitCount: z.number().optional(),
    cacheMissCount: z.number().optional(),
    callCountBlocked: z.number().optional(),
    callCountFailed: z.number().optional(),
    callCountOther: z.number().optional(),
    callCountSuccess: z.number().optional(),
    callCountTotal: z.number().optional(),
    country: z.string().optional(),
    interval: z.number().optional(),
    name: z.string().optional(),
    operationId: z.string().optional(),
    productId: z.string().optional(),
    region: z.string().optional(),
    serviceTimeAvg: z.number().optional(),
    serviceTimeMax: z.number().optional(),
    serviceTimeMin: z.number().optional(),
    subscriptionId: z.string().optional(),
    timestamp: z.string().optional(),
    userId: z.string().optional(),
    zip: z.string().optional(),
  })
  .strict();

const collectionSchema = z
  .object({
    count: z.number().optional(),
    nextLink: z.string().optional(),
    value: z.array(recordSchema).optional(),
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

interface ReportArgs {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly aggregation: ReportAggregation;
}

interface ListArgs {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly interval?: string;
}

function reportArgs(parsed: ReportArgs): ReportArgs {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    aggregation: parsed.aggregation,
  };
}

function listArgs(parsed: ListArgs): ListArgs {
  return {
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    interval: parsed.interval,
  };
}

/** Path parameters of the report route as a plain string map. */
function reportPathValues(parsed: ReportArgs): Record<string, string> {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    aggregation: parsed.aggregation,
  };
}

/** Aggregate counters derived from a report collection page. */
export interface ReportSummary {
  readonly records: number;
  readonly hasNextLink: boolean;
  readonly count?: number;
  readonly callCountTotal: number;
  readonly callCountSuccess: number;
  readonly callCountFailed: number;
  readonly callCountBlocked: number;
  readonly bandwidth: number;
}

/** Summarize a report collection: record count plus aggregate counters. */
export function summarizeReport(collection: ReportCollection): ReportSummary {
  const records = collection.value ?? [];
  let callCountTotal = 0;
  let callCountSuccess = 0;
  let callCountFailed = 0;
  let callCountBlocked = 0;
  let bandwidth = 0;
  for (const record of records) {
    callCountTotal += record.callCountTotal ?? 0;
    callCountSuccess += record.callCountSuccess ?? 0;
    callCountFailed += record.callCountFailed ?? 0;
    callCountBlocked += record.callCountBlocked ?? 0;
    bandwidth += record.bandwidth ?? 0;
  }
  return {
    records: records.length,
    hasNextLink: collection.nextLink !== undefined,
    count: collection.count,
    callCountTotal,
    callCountSuccess,
    callCountFailed,
    callCountBlocked,
    bandwidth,
  };
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 * Every tool maps to `Reports_ListByService` (`GET .../reports/{aggregation}`).
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_service",
      description:
        "Lists report records for the API Management service: GET .../service/{serviceName}/reports/{aggregation}. Aggregation is one of byApi, byGeo, byOperation, byProduct, bySubscription, byTime or byUser; supports $filter, $top, $skip and interval.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: reportsListSchema,
      handler: (input) =>
        run(reportsListSchema, input, async (parsed): Promise<ReportCollection> =>
          client.reportsListByService(reportArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "reports_list_all_records",
      description:
        "Follows nextLink paging and returns every report record for an aggregation: GET .../reports/{aggregation} across all pages.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: reportsAllSchema,
      handler: (input) =>
        run(reportsAllSchema, input, async (parsed): Promise<readonly ReportRecordContract[]> =>
          client.reportsListByServiceAll(
            reportArgs(parsed),
            listArgs(parsed),
            { apiVersion: parsed.apiVersion },
            parsed.maxPages
          )
        ),
    },
    {
      name: "reports_summary",
      description:
        "Aggregates the first page of report records into total, successful, failed and blocked call counters plus consumed bandwidth: GET .../reports/{aggregation} summarized.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: reportsListSchema,
      handler: (input) =>
        run(reportsListSchema, input, async (parsed): Promise<ReportSummary> =>
          summarizeReport(
            await client.reportsListByService(reportArgs(parsed), listArgs(parsed), {
              apiVersion: parsed.apiVersion,
            })
          )
        ),
    },
    {
      name: "reports_validate_aggregation",
      description:
        "Validates service identifiers and an aggregation value, then returns the canonical request path without performing an HTTP call.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: reportsValidateSchema,
      handler: (input) =>
        run(
          reportsValidateSchema,
          input,
          async (parsed): Promise<{ path: string; aggregation: ReportAggregation }> => {
            const url = client.buildUrl(REPORTS_PATH_TEMPLATE, reportPathValues(parsed), {
              "api-version": parsed.apiVersion ?? DEFAULT_API_VERSION,
            });
            return { path: url.pathname, aggregation: parsed.aggregation };
          }
        ),
    },
    {
      name: "reports_describe",
      description:
        "Describes the Reports service without an HTTP call: canonical service path, supported aggregations and the strict record/collection field names.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<unknown> => {
          const serviceUrl = client.buildUrl(SERVICE_PATH_TEMPLATE, {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
          });
          return {
            service: serviceUrl.pathname,
            apiVersion: parsed.apiVersion ?? DEFAULT_API_VERSION,
            aggregations: REPORT_AGGREGATIONS,
            recordFields: Object.keys(recordSchema.shape),
            collectionFields: Object.keys(collectionSchema.shape),
          };
        }),
    },
    {
      name: "reports_check_next_link",
      description:
        "Validates a paging nextLink against the configured API origin (SSRF guard) and returns its normalized URL without an HTTP call.",
      method: "GET",
      path: REPORTS_PATH_TEMPLATE,
      operationId: "Reports_ListByService",
      inputSchema: nextLinkSchema,
      handler: (input) =>
        run(nextLinkSchema, input, async (parsed): Promise<{ url: string; origin: string }> => {
          const url = client.resolveNextLink(parsed.nextLink);
          return { url: url.toString(), origin: url.origin };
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

/** Tool catalogue of the default server instance covering every OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
