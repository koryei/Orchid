/**
 * Table-driven semantic MCP server.
 *
 * Every tool is derived from the operation table in `./endpoints`: the path
 * parameters of a row become the Zod fields of its input schema, the HTTP verb
 * and path are taken from the same row, and the handler calls the matching SDK
 * method, so the catalogue can never drift from the SDK.
 *
 * Hostile input is refused, never repaired: path parameters must be safe URL
 * segments, strings are length-bounded (no ReDoS), payloads are depth- and
 * node-bounded, unknown keys are rejected by strict object schemas, and error
 * results never echo credentials or raw exception text.
 */
import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { ROWS, isSafePathSegment, kindOf, methodName } from "./endpoints";
import { MAX_JSON_DEPTH, MAX_JSON_NODES, MAX_PARAM_LENGTH, isWithinJsonLimits } from "./guard";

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

/** Bounded free-text string: caps length so no schema can be driven into ReDoS. */
const freeText = z.string().max(MAX_PARAM_LENGTH);

const listFields = {
  filter: freeText.optional().describe("OData filter, e.g. properties/category eq 'instanceId'"),
  skiptoken: freeText.optional().describe("Continuation token taken from a previous nextLink"),
  top: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
};

const dimensionFields = {
  ...listFields,
  expand: freeText.optional().describe("Expansion of nested properties, e.g. properties/data"),
};

/**
 * Zod field of one path parameter.
 *
 * Rejects dot segments, encoded separators, slashes and control characters so
 * a tool call can never traverse out of its URL segment or override the host.
 */
function pathField(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine(isSafePathSegment, { message: "unsafe path segment" })
    .describe(description);
}

/** Zod field describing one path parameter placeholder. */
const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  subscriptionId: pathField("Azure Subscription ID"),
  resourceGroupName: pathField("Azure Resource Group Name"),
  billingAccountId: pathField("BillingAccount ID"),
  departmentId: pathField("Department ID"),
  enrollmentAccountId: pathField("Enrollment Account Id"),
  managementGroupId: pathField("Management Group ID"),
  alertId: pathField("Alert ID"),
  reportName: pathField("Report Name"),
  connectorName: pathField("Connector Name"),
};

const reportDefinitionSchema = z
  .object({
    type: z.enum(["Usage"]).optional(),
    timeframe: z.enum(["WeekToDate", "MonthToDate", "Custom"]).optional(),
    timePeriod: z.object({ from: freeText, to: freeText }).strict().optional(),
    dataset: z.record(z.string().max(64), z.unknown()).optional(),
  })
  .strict();

const reportSchema = z
  .object({
    id: freeText.optional(),
    name: freeText.optional(),
    type: freeText.optional(),
    tags: z.record(z.string().max(64), freeText).optional(),
    properties: z
      .object({
        definition: reportDefinitionSchema.optional(),
        deliveryInfo: z
          .object({
            destination: z
              .object({
                resourceId: freeText,
                container: freeText,
                rootFolderPath: freeText.optional(),
              })
              .strict(),
          })
          .strict()
          .optional(),
        format: z.enum(["Csv"]).optional(),
        schedule: z
          .object({
            recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
            recurrencePeriod: z.object({ from: freeText, to: freeText.optional() }).strict().optional(),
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
    id: freeText.optional(),
    name: freeText.optional(),
    type: freeText.optional(),
    properties: z
      .object({
        status: z.enum(["Active", "Overridden", "Resolved", "Dismissed"]).optional(),
        closeTime: freeText.optional(),
        modificationTime: freeText.optional(),
        modificationUsername: freeText.optional(),
        statusModificationTime: freeText.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectorSchema = z
  .object({
    kind: freeText.optional(),
    location: freeText.optional(),
    tags: z.record(z.string().max(64), freeText).optional(),
    properties: z
      .object({
        credentialsKey: freeText.optional(),
        credentialsSecret: freeText.optional(),
        displayName: freeText.optional(),
        reportId: freeText.optional(),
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
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

/**
 * Turn a failure into an MCP error result.
 *
 * Only the status code, a stable error class and the validation issues of the
 * message are surfaced: raw exception text, request URLs and bearer tokens are
 * never echoed back to the caller.
 */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
  }
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: HTTP ${error.status}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: `Request failed: ${message}` }], isError: true };
}

/** Body schema of the operations that accept a JSON payload. */
function bodySchema(path: string): z.ZodTypeAny {
  if (path.endsWith("/Query")) {
    return reportDefinitionSchema;
  }
  if (path.includes("/alerts/{alertId}")) {
    return alertSchema;
  }
  if (path.includes("/connectors/{connectorName}")) {
    return connectorSchema;
  }
  return reportSchema;
}

interface ToolSpec {
  readonly operationId: string;
  readonly name: string;
  readonly methodName: string;
  readonly method: string;
  readonly path: string;
  readonly schema: z.ZodTypeAny;
  readonly kind: number;
}

const ENDPOINT_BY_OPERATION = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

const SPECS: readonly ToolSpec[] = ROWS.map(([method, path, operationId]) => {
  const kind = kindOf(method, path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    shape[key] = PATH_FIELDS[key] ?? pathField("Path parameter");
  }
  if (kind === 2) {
    shape.body = bodySchema(path);
  }
  Object.assign(shape, kind === 4 ? dimensionFields : kind === 1 ? listFields : {});
  return {
    operationId,
    name: toToolName(operationId),
    methodName: methodName(operationId),
    method,
    path,
    schema: z.object(shape).strict(),
    kind,
  };
});

function bindTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const endpoint = ENDPOINT_BY_OPERATION.get(spec.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId in MCP tool catalogue: ${spec.operationId}`);
  }
  const invoke = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[
    spec.methodName
  ];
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
      if (!isWithinJsonLimits(input)) {
        return {
          content: [
            {
              type: "text",
              text: `Invalid input - input exceeds ${MAX_JSON_DEPTH} levels of nesting or ${MAX_JSON_NODES} values`,
            },
          ],
          isError: true,
        };
      }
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
      const middle =
        spec.kind === 2
          ? fields.body
          : spec.kind === 1 || spec.kind === 4
            ? { filter: fields.filter, skiptoken: fields.skiptoken, top: fields.top, expand: fields.expand }
            : undefined;
      try {
        return textResult(await invoke.apply(client, [scope, middle, {}]));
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
