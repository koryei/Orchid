import { z } from "zod";
import {
  ApiError,
  ApimanagementClient,
  type ByTimeParams,
  type ClientOptions,
  type OrderedReportParams,
  type PagedReportCollection,
  type PagedRequestReportCollection,
  type ReportParams,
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

/** Semantic MCP server exposing every operation of the Reports provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-22";
const SERVER_VERSION = "0.0.1";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const filterSchema = z
  .string()
  .min(1)
  .describe("OData filter expression applied to the report records (timestamp ge/le is required)");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const orderbySchema = z.string().min(1).optional().describe("OData order by query option");

const intervalSchema = z
  .string()
  .min(1)
  .regex(/^P(?!$)(?:\d+Y)?(?:\d+M)?(?:\d+W)?(?:\d+D)?(?:T(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+S)?)?$/)
  .describe("ISO 8601 duration, a non-zero multiple of 15 minutes (for example PT15M)");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const baseShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  filter: filterSchema,
  top: topSchema,
  skip: skipSchema,
  apiVersion: apiVersionSchema,
};

const orderedShape = {
  ...baseShape,
  orderby: orderbySchema,
};

const listByApiSchema = z.object(orderedShape).strict();
const listByUserSchema = z.object(orderedShape).strict();
const listByOperationSchema = z.object(orderedShape).strict();
const listByProductSchema = z.object(orderedShape).strict();
const listByGeoSchema = z.object(baseShape).strict();
const listBySubscriptionSchema = z.object(orderedShape).strict();
const listByTimeSchema = z.object({ ...baseShape, interval: intervalSchema }).strict();
const listByRequestSchema = z.object(baseShape).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Shape shared by every parsed report input. */
interface ReportInput {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  filter: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

interface OrderedReportInput extends ReportInput {
  orderby?: string;
}

function plain(parsed: ReportInput): ReportParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
  };
}

function ordered(parsed: OrderedReportInput): OrderedReportParams {
  return { ...plain(parsed), orderby: parsed.orderby };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApimanagementClient): readonly McpTool[] {
  const apiPath = `${SERVICE_ROOT}/reports/byApi`;
  const userPath = `${SERVICE_ROOT}/reports/byUser`;
  const operationPath = `${SERVICE_ROOT}/reports/byOperation`;
  const productPath = `${SERVICE_ROOT}/reports/byProduct`;
  const geoPath = `${SERVICE_ROOT}/reports/byGeo`;
  const subscriptionPath = `${SERVICE_ROOT}/reports/bySubscription`;
  const timePath = `${SERVICE_ROOT}/reports/byTime`;
  const requestPath = `${SERVICE_ROOT}/reports/byRequest`;

  return [
    {
      name: "reports_list_by_api",
      description: `Lists report records by API for an API Management service (GET ${apiPath}).`,
      method: "GET",
      path: apiPath,
      operationId: "Reports_ListByApi",
      inputSchema: listByApiSchema,
      handler: (input) =>
        run(listByApiSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByApi(ordered(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_user",
      description: `Lists report records by user for an API Management service (GET ${userPath}).`,
      method: "GET",
      path: userPath,
      operationId: "Reports_ListByUser",
      inputSchema: listByUserSchema,
      handler: (input) =>
        run(listByUserSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByUser(ordered(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_operation",
      description: `Lists report records by API operations for an API Management service (GET ${operationPath}).`,
      method: "GET",
      path: operationPath,
      operationId: "Reports_ListByOperation",
      inputSchema: listByOperationSchema,
      handler: (input) =>
        run(listByOperationSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByOperation(ordered(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_product",
      description: `Lists report records by product for an API Management service (GET ${productPath}).`,
      method: "GET",
      path: productPath,
      operationId: "Reports_ListByProduct",
      inputSchema: listByProductSchema,
      handler: (input) =>
        run(listByProductSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByProduct(ordered(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_geo",
      description: `Lists report records by geography for an API Management service (GET ${geoPath}).`,
      method: "GET",
      path: geoPath,
      operationId: "Reports_ListByGeo",
      inputSchema: listByGeoSchema,
      handler: (input) =>
        run(listByGeoSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByGeo(plain(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_subscription",
      description: `Lists report records by subscription for an API Management service (GET ${subscriptionPath}).`,
      method: "GET",
      path: subscriptionPath,
      operationId: "Reports_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListBySubscription(ordered(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_time",
      description: `Lists report records aggregated by time interval for an API Management service (GET ${timePath}).`,
      method: "GET",
      path: timePath,
      operationId: "Reports_ListByTime",
      inputSchema: listByTimeSchema,
      handler: (input) =>
        run(listByTimeSchema, input, async (parsed): Promise<PagedReportCollection> =>
          client.reportsListByTime(
            { ...plain(parsed), interval: parsed.interval } satisfies ByTimeParams,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reports_list_by_request",
      description: `Lists report records by request for an API Management service (GET ${requestPath}).`,
      method: "GET",
      path: requestPath,
      operationId: "Reports_ListByRequest",
      inputSchema: listByRequestSchema,
      handler: (input) =>
        run(listByRequestSchema, input, async (parsed): Promise<PagedRequestReportCollection> =>
          client.reportsListByRequest(plain(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApimanagementClient): McpServer {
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

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApimanagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApimanagementClient());

export type { ClientOptions };
