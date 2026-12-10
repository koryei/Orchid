import { z } from "zod";
import {
  ApiError,
  DEFAULT_MANAGEMENT_GROUPS_NAMESPACE,
  DEFAULT_POLICY_EVENTS_RESOURCE,
  PolicyEventsClient,
  type PolicyEventsQueryResults,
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

/** Semantic MCP server exposing every operation of the Policy Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policyevents-2017-08-09-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const managementGroupNameSchema = z.string().min(1).describe("Management group name.");
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Fully qualified Azure Resource Manager identifier of the resource.");

const queryOptionsShape = {
  top: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe("Maximum number of records to return."),
  orderBy: z
    .string()
    .optional()
    .describe('Ordering expression using OData notation, e.g. "Timestamp desc".'),
  select: z
    .string()
    .optional()
    .describe("Select expression limiting the columns on each record."),
  from: z
    .string()
    .optional()
    .describe("ISO 8601 timestamp specifying the start time of the queried interval."),
  to: z
    .string()
    .optional()
    .describe("ISO 8601 timestamp specifying the end time of the queried interval."),
  filter: z.string().optional().describe("OData filter expression."),
  apply: z.string().optional().describe("OData apply expression for aggregations."),
};

const managementGroupQuerySchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    ...queryOptionsShape,
  })
  .strict();

const subscriptionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ...queryOptionsShape,
  })
  .strict();

const resourceGroupQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...queryOptionsShape,
  })
  .strict();

const resourceQuerySchema = z
  .object({
    resourceId: resourceIdSchema,
    ...queryOptionsShape,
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
export function createMcpTools(client: PolicyEventsClient): readonly McpTool[] {
  return [
    {
      name: "policy_events_query_management_group",
      description:
        "Queries policy events for the resources under the management group, with OData paging, filtering, ordering, projection, time range and aggregation options.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(
          managementGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForManagementGroup(parsed.managementGroupName, parsed)
        ),
    },
    {
      name: "policy_events_query_subscription",
      description:
        "Queries policy events for the resources under the subscription, with OData paging, filtering, ordering, projection, time range and aggregation options.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForSubscription(parsed.subscriptionId, parsed)
        ),
    },
    {
      name: "policy_events_query_resource_group",
      description:
        "Queries policy events for the resources under the resource group, with OData paging, filtering, ordering, projection, time range and aggregation options.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(
          resourceGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed)
        ),
    },
    {
      name: "policy_events_query_resource",
      description:
        "Queries policy events for a single resource identified by its Azure Resource Manager ID, with OData paging, filtering, ordering, projection, time range and aggregation options.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForResource(parsed.resourceId, parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyEventsClient): McpServer {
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

/** Constants mirrored from the OpenAPI document for MCP callers. */
export const MCP_PATH_CONSTANTS = {
  managementGroupsNamespace: DEFAULT_MANAGEMENT_GROUPS_NAMESPACE,
  policyEventsResource: DEFAULT_POLICY_EVENTS_RESOURCE,
} as const;

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyEventsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyEventsClient());
