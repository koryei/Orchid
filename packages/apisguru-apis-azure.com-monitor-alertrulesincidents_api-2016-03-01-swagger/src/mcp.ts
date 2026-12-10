import { z } from "zod";
import {
  AlertRuleIncidentsClient,
  ApiError,
  type Incident,
  type IncidentListResult,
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

/** Semantic MCP server exposing every operation of the alert rules incidents API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-alertrulesincidents_api-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const ruleNameSchema = z.string().min(1).describe("The name of the alert rule.");
const incidentNameSchema = z.string().min(1).describe("The name of the incident to retrieve.");

const listByAlertRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
  })
  .strict();

const getIncidentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    incidentName: incidentNameSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlertRuleIncidentsClient): readonly McpTool[] {
  return [
    {
      name: "alert_rule_incidents_list_by_alert_rule",
      description: "Gets a list of incidents associated to an alert rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}/incidents",
      operationId: "AlertRuleIncidents_ListByAlertRule",
      inputSchema: listByAlertRuleSchema,
      handler: (input) =>
        run(
          listByAlertRuleSchema,
          input,
          async (parsed): Promise<IncidentListResult> =>
            client.listByAlertRule(parsed.subscriptionId, parsed.resourceGroupName, parsed.ruleName)
        ),
    },
    {
      name: "alert_rule_incidents_get",
      description: "Gets an incident associated to an alert rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}/incidents/{incidentName}",
      operationId: "AlertRuleIncidents_Get",
      inputSchema: getIncidentSchema,
      handler: (input) =>
        run(
          getIncidentSchema,
          input,
          async (parsed): Promise<Incident> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ruleName,
              parsed.incidentName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AlertRuleIncidentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlertRuleIncidentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlertRuleIncidentsClient());
