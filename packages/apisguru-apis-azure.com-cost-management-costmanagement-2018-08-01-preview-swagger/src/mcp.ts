/**
 * Table-driven semantic MCP server.
 *
 * Every tool is derived from the operation table in `./endpoints`: the path
 * parameters of a row become the Zod fields of its input schema, the HTTP verb
 * and path are taken from the same row, and the handler calls the matching SDK
 * method, so the catalogue can never drift from the SDK.
 */
import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { ROWS, fill, methodName } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Convert an OpenAPI `operationId` such as `Alerts_ListByDepartment` to a tool name. */
function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

const listFields = {
  filter: z.string().optional().describe("OData filter, e.g. properties/category eq 'instanceId'"),
  skiptoken: z.string().optional().describe("Continuation token taken from a previous nextLink"),
  top: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
};

const dimensionFields = {
  ...listFields,
  expand: z.string().optional().describe("Expansion of nested properties, e.g. properties/data"),
};

/** Zod field describing one path parameter placeholder. */
const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  subscriptionId: z.string().min(1).describe("Azure Subscription ID"),
  resourceGroupName: z.string().min(1).describe("Azure Resource Group Name"),
  billingAccountId: z.string().min(1).describe("BillingAccount ID"),
  departmentId: z.string().min(1).describe("Department ID"),
  enrollmentAccountId: z.string().min(1).describe("Enrollment Account Id"),
  managementGroupId: z.string().min(1).describe("Management Group ID"),
  alertId: z.string().min(1).describe("Alert ID"),
  reportName: z.string().min(1).describe("Report Name"),
  connectorName: z.string().min(1).describe("Connector Name"),
};

const reportDefinitionSchema = z
  .object({
    type: z.enum(["Usage"]).optional(),
    timeframe: z.enum(["WeekToDate", "MonthToDate", "Custom"]).optional(),
    timePeriod: z.object({ from: z.string(), to: z.string() }).strict().optional(),
    dataset: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const reportSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({
        definition: reportDefinitionSchema.optional(),
        deliveryInfo: z
          .object({
            destination: z
              .object({
                resourceId: z.string(),
                container: z.string(),
                rootFolderPath: z.string().optional(),
              })
              .strict(),
          })
          .strict()
          .optional(),
        format: z.enum(["Csv"]).optional(),
        schedule: z
          .object({
            recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
            recurrencePeriod: z
              .object({ from: z.string(), to: z.string().optional() })
              .strict()
              .optional(),
            status: z.enum(["Active", "Inactive"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const alertSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        status: z.enum(["Active", "Overridden", "Resolved", "Dismissed"]).optional(),
        closeTime: z.string().optional(),
        modificationTime: z.string().optional(),
        modificationUsername: z.string().optional(),
        statusModificationTime: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectorSchema = z
  .object({
    kind: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({
        credentialsKey: z.string().optional(),
        credentialsSecret: z.string().optional(),
        displayName: z.string().optional(),
        reportId: z.string().optional(),
        status: z.enum(["active", "error", "suspended"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Body schema of the operations that accept a JSON payload. */
function bodySchema(path: string): z.ZodTypeAny | undefined {
  if (path.endsWith("/Query")) {
    return reportDefinitionSchema;
  }
  if (path.includes("/alerts/{alertId}")) {
    return alertSchema;
  }
  if (path.includes("/connectors/{connectorName}")) {
    return connectorSchema;
  }
  if (path.includes("/reports/{reportName}")) {
    return reportSchema;
  }
  return undefined;
}

interface ToolSpec {
  readonly operationId: string;
  readonly name: string;
  readonly methodName: string;
  readonly method: string;
  readonly path: string;
  readonly schema: z.ZodTypeAny;
  readonly hasBody: boolean;
  readonly hasParams: boolean;
  readonly hasDimensions: boolean;
}

const SPECS: readonly ToolSpec[] = ROWS.map(([method, path, operationId, kind]) => {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    shape[key] = PATH_FIELDS[key] ?? z.string().min(1);
  }
  const body = kind === 2 ? bodySchema(path) : undefined;
  if (body) {
    shape.body = body;
  }
  const params = kind === 1 || kind === 4;
  Object.assign(shape, kind === 4 ? dimensionFields : params ? listFields : {});
  return {
    operationId,
    name: toToolName(operationId),
    methodName: methodName(operationId),
    method,
    path,
    schema: z.object(shape).strict(),
    hasBody: body !== undefined,
    hasParams: params,
    hasDimensions: kind === 4,
  };
});

const ENDPOINT_BY_OPERATION = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

function bindTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const endpoint = ENDPOINT_BY_OPERATION.get(spec.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId in MCP tool catalogue: ${spec.operationId}`);
  }
  const callable = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const invoke = callable[spec.methodName];
  if (typeof invoke !== "function") {
    throw new Error(`Missing SDK method for operationId: ${spec.operationId}`);
  }
  const verb = spec.method === "GET" ? "Read" : spec.method === "DELETE" ? "Delete" : "Write";
  return {
    name: spec.name,
    description: `${verb} ${spec.path} (${spec.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: spec.schema,
    handler: async (input) => {
      const parsed = spec.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const fields = parsed.data as Record<string, unknown>;
      const scope: Record<string, unknown> = {};
      for (const key of Object.keys(PATH_FIELDS)) {
        if (fields[key] !== undefined) {
          scope[key] = fields[key];
        }
      }
      const params = spec.hasParams
        ? spec.hasDimensions
          ? { filter: fields.filter, skiptoken: fields.skiptoken, top: fields.top, expand: fields.expand }
          : { filter: fields.filter, skiptoken: fields.skiptoken, top: fields.top }
        : undefined;
      const args: unknown[] = [scope, spec.hasBody ? fields.body : params];
      if (!spec.hasBody) {
        args.push({});
      }
      try {
        return textResult(await invoke.apply(client, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SPECS.map((spec) => bindTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
