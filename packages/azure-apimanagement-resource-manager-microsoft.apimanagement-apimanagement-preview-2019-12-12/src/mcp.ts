/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Reports API (`2019-12-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementReportsClient}.
 */
import { z } from "zod";
import { ApiManagementReportsClient, REPORT_PATHS } from "./client";

/** A single MCP tool exposing one report operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementReportsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementReportsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementReportsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).max(128).describe("Azure resource group containing the service");
const serviceName = z.string().min(1).max(128).describe("API Management service instance name");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const filter = z
  .string()
  .min(1)
  .describe("OData `$filter` expression selecting the report fields and range, e.g. `timestamp ge datetime'2024-01-01T00:00:00Z'`");
const top = z.number().int().positive().optional().describe("Maximum number of records to return (`$top`)");
const skip = z.number().int().nonnegative().optional().describe("Number of records to skip (`$skip`)");
const orderby = z.string().min(1).optional().describe("OData `$orderby` expression");

const listShape = {
  ...scopeShape,
  filter,
  top,
  skip,
  orderby,
};

const listSchema = z.object(listShape).strict();

const byTimeSchema = z
  .object({
    ...listShape,
    interval: z
      .string()
      .min(1)
      .describe("ISO 8601 duration, a non-zero multiple of 15 minutes, e.g. PT1H"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "reports_list_by_api",
    description: "Lists API Management report records aggregated by API.",
    method: "GET",
    path: REPORT_PATHS.byApi,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByApi(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_user",
    description: "Lists API Management report records aggregated by user.",
    method: "GET",
    path: REPORT_PATHS.byUser,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByUser(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_operation",
    description: "Lists API Management report records aggregated by API operation.",
    method: "GET",
    path: REPORT_PATHS.byOperation,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByOperation(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_product",
    description: "Lists API Management report records aggregated by product.",
    method: "GET",
    path: REPORT_PATHS.byProduct,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByProduct(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_geo",
    description: "Lists API Management report records aggregated by geography.",
    method: "GET",
    path: REPORT_PATHS.byGeo,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByGeo(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_subscription",
    description: "Lists API Management report records aggregated by subscription.",
    method: "GET",
    path: REPORT_PATHS.bySubscription,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListBySubscription(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
  defineTool({
    name: "reports_list_by_time",
    description: "Lists API Management report records aggregated by time interval.",
    method: "GET",
    path: REPORT_PATHS.byTime,
    inputSchema: byTimeSchema,
    handler: (input, client) =>
      client.reportsListByTime(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        {
          filter: input.filter,
          top: input.top,
          skip: input.skip,
          orderby: input.orderby,
          interval: input.interval,
        }
      ),
  }),
  defineTool({
    name: "reports_list_by_request",
    description: "Lists API Management report records aggregated by request.",
    method: "GET",
    path: REPORT_PATHS.byRequest,
    inputSchema: listSchema,
    handler: (input, client) =>
      client.reportsListByRequest(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby }
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ApiManagementReportsClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
