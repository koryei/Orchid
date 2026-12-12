/**
 * Semantic MCP server of the Service Bus API: one tool per OpenAPI operation,
 * each bound to the SDK method of the same operation.
 *
 * The whole tool catalogue is derived from the route table of `./routes`: the
 * path parameters of a row become required schema fields, the row's method
 * decides whether the tool takes a JSON body, and the handler funnels into the
 * matching generated client method.
 */
import { z } from "zod";
import { OrchidClient } from "./client";
import { methodName } from "./method-table";
import { ROUTES, pathParamNames } from "./routes";
import {
  SERVER_NAME,
  SERVER_VERSION,
  apiVersionSchema,
  availabilityNameSchema,
  bodySchema,
  errorResult,
  keysBodySchema,
  pathParamSchema,
  rightsBodySchema,
  skipSchema,
  textResult,
  topSchema,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp-schemas";

export * from "./mcp-schemas";

/** Operations whose request carries a JSON body. */
const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "Namespaces_Update",
  "Namespaces_CreateOrUpdate",
  "Namespaces_CreateOrUpdateAuthorizationRule",
  "Namespaces_RegenerateKeys",
  "DisasterRecoveryConfigs_CreateOrUpdate",
  "Namespaces_Migrate",
  "MigrationConfigs_CreateAndStartMigration",
  "Namespaces_CreateOrUpdateNetworkRuleSet",
  "Queues_CreateOrUpdate",
  "Queues_CreateOrUpdateAuthorizationRule",
  "Queues_RegenerateKeys",
  "Topics_CreateOrUpdate",
  "Topics_CreateOrUpdateAuthorizationRule",
  "Topics_RegenerateKeys",
  "Subscriptions_CreateOrUpdate",
  "Rules_CreateOrUpdate",
]);

/** Operations supporting the `$skip` / `$top` paging query parameters. */
const PAGED_OPERATIONS: ReadonlySet<string> = new Set([
  "Queues_ListByNamespace",
  "Topics_ListByNamespace",
  "Subscriptions_ListByTopic",
  "Rules_ListBySubscriptions",
]);

/** `Namespaces_Get` becomes `namespaces_get`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `Namespaces_Get` becomes `Namespaces get`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

/** Body schema of one operation, chosen by its operation id. */
function bodySchemaFor(operationId: string, method: string): z.ZodTypeAny {
  if (operationId.includes("Regenerate")) {
    return keysBodySchema;
  }
  if (method === "PUT" && operationId.includes("AuthorizationRule")) {
    return rightsBodySchema;
  }
  return bodySchema;
}

interface ToolShape {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly hasBody: boolean;
  readonly hasName: boolean;
}

/** Build the schema of one operation from its route row. */
function shapeOf(row: string): ToolShape {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    fields[name] = pathParamSchema(name);
  }
  fields.apiVersion = apiVersionSchema;
  if (PAGED_OPERATIONS.has(operationId)) {
    fields.skip = skipSchema;
    fields.top = topSchema;
  }
  const hasName = operationId.endsWith("CheckNameAvailability");
  if (hasName) {
    fields.name = availabilityNameSchema;
  }
  const hasBody = BODY_OPERATIONS.has(operationId);
  if (hasBody) {
    fields.body = bodySchemaFor(operationId, method);
  }
  return {
    method,
    path,
    operationId,
    schema: z.object(fields).strict(),
    hasBody,
    hasName,
  };
}

type GeneratedMethod = (params: object, body?: unknown, options?: object) => Promise<unknown>;

/** Dispatch one parsed tool input through the generated client method. */
function invoke(client: OrchidClient, shape: ToolShape, input: unknown): Promise<unknown> {
  const parsed = input as Record<string, unknown>;
  const params: Record<string, unknown> = { apiVersion: parsed.apiVersion };
  for (const name of pathParamNames(shape.path)) {
    params[name] = parsed[name];
  }
  if (shape.hasName) {
    params.name = parsed.name;
  }
  if (parsed.skip !== undefined) {
    params.skip = parsed.skip;
  }
  if (parsed.top !== undefined) {
    params.top = parsed.top;
  }
  const target = client as unknown as Record<string, GeneratedMethod>;
  const fn = target[methodName(shape.operationId)];
  if (fn === undefined) {
    return Promise.reject(new Error(`Unknown operation: ${shape.operationId}`));
  }
  return fn.call(client, params, shape.hasBody ? parsed.body : undefined);
}

/** Build one MCP tool from a route row. */
function defineTool(client: OrchidClient, row: string): McpTool {
  const shape = shapeOf(row);
  const handler = async (input: unknown): Promise<McpToolResult> => {
    let parsed: unknown;
    try {
      parsed = shape.schema.parse(input);
    } catch (error) {
      return errorResult(error);
    }
    try {
      return textResult(await invoke(client, shape, parsed));
    } catch (error) {
      return errorResult(error);
    }
  };
  return {
    name: toolName(shape.operationId),
    description: `${humanize(shape.operationId)} (${shape.method} ${shape.path}).`,
    method: shape.method,
    path: shape.path,
    operationId: shape.operationId,
    inputSchema: shape.schema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => defineTool(client, row));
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
