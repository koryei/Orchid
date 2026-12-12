/**
 * Semantic MCP server for the Azure Consumption SDK.
 *
 * Every tool is derived from the same route table as the SDK: the tool name is
 * the snake-cased operationId, the input schema is generated from the path
 * placeholders plus the parameter shape of that operation, and the handler
 * calls the matching SDK method. No endpoint is written by hand twice.
 */

import { z } from "zod";
import { ApiError, ConsumptionClient } from "./engine";
import { isUnsafeKey, redactSecrets } from "./security";
import { methodName, ROUTES } from "./routes";
import {
  applySchema,
  billingAccountIdSchema,
  billingPeriodNameSchema,
  budgetBodySchema,
  budgetNameSchema,
  costTagsBodySchema,
  dateFilterSchema,
  departmentIdSchema,
  enrollmentAccountIdSchema,
  expandSchema,
  filterSchema,
  grainSchema,
  listShape,
  objectSchema,
  priceSheetShape,
  recommendationsFilterSchema,
  reservationFilterSchema,
  reservationIdSchema,
  reservationOrderIdSchema,
  resourceGroupNameSchema,
  skiptokenSchema,
  subscriptionIdSchema,
  topSchema,
  usageShape,
} from "./schemas";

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

/** Semantic MCP server exposing every operation of Azure Consumption. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-03-31-swagger";
const SERVER_VERSION = "0.0.1";

/** Deepest accepted input nesting. */
const INPUT_DEPTH_MAX = 16;
/** Most accepted values inside a single MCP input document. */
const INPUT_NODES_MAX = 5_000;
/** Longest accepted single string inside an MCP input document. */
const INPUT_STRING_MAX = 16_384;

interface WalkState {
  nodes: number;
}

/**
 * Refuse hostile MCP input documents before Zod ever walks them: bounded depth,
 * bounded node count, bounded strings, and no prototype-pollution keys.
 */
export function inspectInput(value: unknown, depth = 0, state: WalkState = { nodes: 0 }): string | undefined {
  if (depth > INPUT_DEPTH_MAX) {
    return "input nested too deeply";
  }
  state.nodes += 1;
  if (state.nodes > INPUT_NODES_MAX) {
    return "input too large";
  }
  if (typeof value === "string") {
    return value.length > INPUT_STRING_MAX ? "string value too long" : undefined;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const reason = inspectInput(entry, depth + 1, state);
      if (reason !== undefined) {
        return reason;
      }
    }
    return undefined;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isUnsafeKey(key)) {
        return `unsafe key: ${key}`;
      }
      const reason = inspectInput(record[key], depth + 1, state);
      if (reason !== undefined) {
        return reason;
      }
    }
  }
  return undefined;
}

const apiVersionSchema = listShape.apiVersion;

/** Zod schema of each path placeholder that appears in the route table. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  billingAccountId: billingAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  departmentId: departmentIdSchema,
  enrollmentAccountId: enrollmentAccountIdSchema,
  reservationOrderId: reservationOrderIdSchema,
  reservationId: reservationIdSchema,
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  budgetName: budgetNameSchema,
};

/** Extra input fields of an operation, keyed by the shape of its path. */
function shapeFields(method: string, path: string): Record<string, z.ZodTypeAny> {
  if (path.includes("reservationDetails")) {
    return { filter: reservationFilterSchema, apiVersion: apiVersionSchema };
  }
  if (path.includes("reservationSummaries")) {
    return { grain: grainSchema, filter: dateFilterSchema, apiVersion: apiVersionSchema };
  }
  if (path.includes("usageDetails")) {
    return { ...usageShape };
  }
  if (path.includes("pricesheets")) {
    return { ...priceSheetShape };
  }
  if (path.includes("reservationRecommendations")) {
    return { filter: recommendationsFilterSchema, apiVersion: apiVersionSchema };
  }
  if (path.includes("marketplaces")) {
    return { ...listShape };
  }
  if (path.endsWith("/costTags")) {
    return method === "PUT"
      ? { body: costTagsBodySchema.optional(), apiVersion: apiVersionSchema }
      : { apiVersion: apiVersionSchema };
  }
  if (path.includes("/budgets")) {
    return method === "PUT"
      ? { body: budgetBodySchema.optional(), apiVersion: apiVersionSchema }
      : { apiVersion: apiVersionSchema };
  }
  return { apiVersion: apiVersionSchema };
}

/** Build the strict Zod input schema of one route from its path placeholders. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1];
    const schema = name === undefined ? undefined : PATH_SCHEMAS[name];
    if (name !== undefined && schema !== undefined && shape[name] === undefined) {
      shape[name] = schema;
    }
  }
  return objectSchema({ ...shape, ...shapeFields(method, path) });
}

/** `Marketplaces_List` -> `marketplaces_list` (CamelCase runs split per word). */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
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
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
  const unsafe = inspectInput(input);
  if (unsafe !== undefined) {
    return { content: [{ type: "text", text: `Invalid input: input: ${unsafe}` }], isError: true };
  }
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

/** One SDK method as seen by the dispatcher (all params in one object). */
type Dispatch = (params: Record<string, unknown>) => Promise<unknown>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  const dispatch = client as unknown as Record<string, Dispatch | undefined>;
  return ROUTES.map(([method, path, operationId]) => {
    const schema = schemaFor(method, path);
    const name = methodName(operationId);
    const call: Dispatch =
      dispatch[name] ?? (() => Promise.reject(new Error(`Unrouted operation: ${operationId}`)));
    return {
      name: toolName(operationId),
      description: `${operationId}: ${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, (parsed) => call(parsed as Record<string, unknown>)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ConsumptionClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConsumptionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConsumptionClient());
