/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management quota counter API (`2021-01-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().uuid().describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Azure resource group name");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("API Management service instance name");
const quotaCounterKey = z.string().min(1).max(256).describe("Quota counter key configured in the policy");
const quotaPeriodKey = z.string().min(1).max(256).describe("Quota counter period key, e.g. an ISO-8601 timestamp");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
  quotaCounterKey,
};

const periodShape = {
  ...scopeShape,
  quotaPeriodKey,
};

const counterValueSchema = z
  .object({
    callsCount: z.number().min(0).optional().describe("Number of calls made in the period"),
    kbTransferred: z.number().min(0).optional().describe("Kilo-bytes transferred in the period"),
  })
  .strict()
  .describe("Quota counter values to apply");

const updateBodySchema = z
  .object({ properties: counterValueSchema.optional() })
  .strict()
  .describe("Quota counter update contract");

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "quota_by_counter_keys_list_by_service",
    description:
      "Lists the current quota counter periods for a quota counter key configured in the policy of an API Management service instance.",
    method: "GET",
    path: QUOTA_PATH,
    inputSchema: z.object(scopeShape).strict(),
    handler: (input, client) => client.listQuotaByCounterKeys(input),
  }),
  defineTool({
    name: "quota_by_counter_keys_update",
    description:
      "Updates every quota counter period of an existing quota counter key to the supplied value, typically to reset the counter.",
    method: "PATCH",
    path: QUOTA_PATH,
    inputSchema: z.object({ ...scopeShape, body: updateBodySchema }).strict(),
    handler: (input, client) => client.updateQuotaByCounterKeys(input, input.body),
  }),
  defineTool({
    name: "quota_by_period_keys_get",
    description:
      "Gets the value of the quota counter associated with a counter key for one specific period of an API Management service instance.",
    method: "GET",
    path: QUOTA_PERIOD_PATH,
    inputSchema: z.object(periodShape).strict(),
    handler: (input, client) => client.getQuotaByPeriodKeys(input),
  }),
  defineTool({
    name: "quota_by_period_keys_update",
    description: "Updates an existing quota counter value for one specific period of an API Management service instance.",
    method: "PATCH",
    path: QUOTA_PERIOD_PATH,
    inputSchema: z.object({ ...periodShape, body: updateBodySchema }).strict(),
    handler: (input, client) => client.updateQuotaByPeriodKeys(input, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
