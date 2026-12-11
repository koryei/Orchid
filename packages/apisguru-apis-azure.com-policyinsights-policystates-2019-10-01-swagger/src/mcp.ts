/**
 * Semantic MCP server for Azure Policy Insights policy states.
 *
 * Every tool is generated from the operation table in `./endpoints`: the Zod
 * input schema is derived from the path parameters of the operation, so the
 * catalogue stays 100% in sync with the OpenAPI document.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonParams, type FetchLike } from "./client";
import { OPS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every policy states operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z.string().min(1).optional().describe("Client Api Version, e.g. 2019-10-01");
const top = z.number().int().min(0).optional().describe("Maximum number of records to return ($top)");
const orderBy = z.string().optional().describe("Ordering expression using OData notation ($orderby)");
const select = z.string().optional().describe("Select expression limiting the returned columns ($select)");
const from = z.string().optional().describe("ISO 8601 start of the queried interval ($from)");
const to = z.string().optional().describe("ISO 8601 end of the queried interval ($to)");
const filter = z.string().optional().describe("OData filter expression ($filter)");
const apply = z.string().optional().describe("OData apply expression for aggregations ($apply)");
const expand = z.string().optional().describe("The $expand query parameter, e.g. policyEvaluationDetails");

const queryShape = { top, orderBy, select, from, to, filter, apply, expand };
const summaryShape = { top, from, to, filter };

const POLICY_STATES_RESOURCE = z
  .enum(["default", "latest"])
  .describe("'latest' for the latest policy state(s), 'default' for all policy state(s)");
const POLICY_STATES_SUMMARY_RESOURCE = z
  .enum(["latest"])
  .describe("The virtual resource for summarize; 'latest' is the only allowed value");

/** Zod schema for one path parameter, keyed by its placeholder name. */
function pathParam(name: string): z.ZodTypeAny {
  if (name === "managementGroupsNamespace") {
    return z
      .literal("Microsoft.Management")
      .describe("The namespace for Microsoft Management RP; only 'Microsoft.Management' is allowed");
  }
  if (name === "authorizationNamespace") {
    return z
      .literal("Microsoft.Authorization")
      .describe("The namespace for Microsoft Authorization RP; only 'Microsoft.Authorization' is allowed");
  }
  if (name === "policyStatesResource") {
    return POLICY_STATES_RESOURCE;
  }
  if (name === "policyStatesSummaryResource") {
    return POLICY_STATES_SUMMARY_RESOURCE;
  }
  if (name === "resourceId") {
    return z
      .string()
      .min(1)
      .describe("Resource ID, e.g. subscriptions/{sub}/resourceGroups/{rg}/providers/{ns}/{type}/{name}");
  }
  if (name === "subscriptionId") {
    return z.string().min(1).describe("Microsoft Azure subscription ID");
  }
  if (name === "resourceGroupName") {
    return z.string().min(1).describe("Resource group name");
  }
  if (name === "managementGroupName") {
    return z.string().min(1).describe("Management group name");
  }
  if (name === "policyAssignmentName") {
    return z.string().min(1).describe("Policy assignment name");
  }
  if (name === "policyDefinitionName") {
    return z.string().min(1).describe("Policy definition name");
  }
  return z.string().min(1).describe("Policy set definition name");
}

/** Build the strict Zod schema of one operation from its path template. */
function schemaFor(operation: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of operation.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = pathParam(name);
  }
  const extra = operation.path.endsWith("/summarize")
    ? summaryShape
    : operation.path.endsWith("/queryResults")
      ? queryShape
      : {};
  return z.object({ ...extra, ...shape, apiVersion }).strict();
}

/** `PolicyStates_ListQueryResultsForResourceGroup` -> `policy_states_list_query_results_for_resource_group`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function buildTool(client: OrchidClient, operation: EndpointSpec): McpTool {
  const inputSchema = schemaFor(operation);
  return {
    name: toolName(operation.operationId),
    description: `${operation.operationId}: ${operation.method} ${operation.path}`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await client.invoke(operation, parsed.data as CommonParams));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return Object.values(OPS).map((operation) => buildTool(client, operation));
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

/** Options accepted by the MCP server factory (re-exported for convenience). */
export type McpClientOptions = ClientOptions & { fetch?: FetchLike };
