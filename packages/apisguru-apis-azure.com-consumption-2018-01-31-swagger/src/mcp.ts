import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, operationName } from "./client";
import type { ClientOptions, OperationName } from "./types";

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

/** Semantic MCP server exposing every operation of the Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-01-31-swagger";
const SERVER_VERSION = "0.0.1";

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Azure Subscription ID used as the ARM scope of the request",
  resourceGroupName: "Azure resource group name used as the ARM scope of the request",
  billingPeriodName: "Billing period name, for example 201801",
  budgetName: "Name of the budget resource",
  reservationOrderId: "Order Id of the reservation",
  reservationId: "Id of the reservation",
};

const apiVersionSchema = z.string().min(1).optional().describe("API version query parameter, e.g. 2018-01-31");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression, e.g. properties/usageDate ge '2017-10-01'");

const grainSchema = z.enum(["daily", "monthly"]).describe("Granularity of the reservation summaries");

const budgetBodySchema = z
  .object({
    eTag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        amount: z.number().optional(),
        category: z.enum(["Cost", "Usage"]).optional(),
        currentSpend: z.object({ amount: z.number().optional(), unit: z.string().optional() }).optional(),
        filters: z
          .object({
            meters: z.array(z.string()).optional(),
            resourceGroups: z.array(z.string()).optional(),
            resources: z.array(z.string()).optional(),
          })
          .optional(),
        notifications: z
          .record(
            z.object({
              contactEmails: z.array(z.string()).optional(),
              contactGroups: z.array(z.string()).optional(),
              contactRoles: z.array(z.string()).optional(),
              enabled: z.boolean().optional(),
              operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]).optional(),
              threshold: z.number().optional(),
            })
          )
          .optional(),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]).optional(),
        timePeriod: z.object({ endDate: z.string().optional(), startDate: z.string().optional() }).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Budget payload sent in the request body");

/** Derive the strict Zod shape of one operation from its path and method. */
function shapeFor(path: string, method: string): z.ZodRawShape {
  const shape: z.ZodRawShape = {
    apiVersion: apiVersionSchema,
    filter: filterSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated list of properties to expand in the response"),
    top: z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return"),
    skiptoken: z
      .string()
      .min(1)
      .optional()
      .describe("Continuation token taken from a previous response nextLink"),
  };
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    const schema = z.string().min(1).describe(PARAM_DESCRIPTIONS[name] ?? name);
    shape[name] = name === "reservationId" ? schema.optional() : schema;
  }
  if (path.includes("reservationSummaries")) {
    shape.grain = grainSchema;
  }
  if (path.includes("reservationDetails")) {
    shape.filter = z
      .string()
      .min(1)
      .describe(
        "Required date range filter on properties/UsageDate supporting 'le' and 'ge', e.g. properties/usageDate ge '2017-10-01' AND properties/usageDate le '2017-12-05'"
      );
  }
  if (method === "PUT") {
    shape.body = budgetBodySchema;
  }
  return shape;
}

/** MCP tool name of an operation (`Budgets_GetByResourceGroupName` -> `budgets_get_by_resource_group_name`). */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const schema = z.object(shapeFor(endpoint.path, endpoint.method)).strict();
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input) => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const params = parsed.data as Record<string, unknown>;
          return textResult(
            await client.call(operationName(endpoint.operationId) as OperationName, params)
          );
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
