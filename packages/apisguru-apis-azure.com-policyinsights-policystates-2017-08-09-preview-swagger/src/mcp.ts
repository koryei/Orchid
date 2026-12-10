import { z } from "zod";
import {
  ApiError,
  PolicyStatesClient,
  type OperationsListResults,
  type PolicyStatesQueryResults,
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

/** Semantic MCP server exposing every operation of the policy states API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2017-08-09-preview-swagger";
const SERVER_VERSION = "0.0.1";

const managementGroupsNamespaceSchema = z
  .enum(["Microsoft.Management"])
  .describe("The namespace for the Microsoft Management resource provider.");
const managementGroupNameSchema = z.string().min(1).describe("Management group name.");
const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Resource ID, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Network/virtualNetworks/{name}.");
const policyStatesResourceSchema = z
  .enum(["default", "latest"])
  .describe(
    "The virtual resource under the policyStates resource type: 'latest' for the latest policy state(s), 'default' for all policy state(s)."
  );

const queryOptionsShape = {
  top: z.number().int().min(0).optional().describe("Maximum number of records to return."),
  orderBy: z
    .string()
    .optional()
    .describe("Ordering expression using OData notation, e.g. 'PolicyAssignmentId, ResourceId asc'."),
  select: z
    .string()
    .optional()
    .describe("Select expression using OData notation limiting the columns on each record."),
  from: z
    .string()
    .optional()
    .describe("ISO 8601 timestamp specifying the start time of the interval to query."),
  to: z.string().optional().describe("ISO 8601 timestamp specifying the end time of the interval to query."),
  filter: z.string().optional().describe("OData filter expression."),
  apply: z.string().optional().describe("OData apply expression for aggregations."),
};

const listOperationsSchema = z.object({}).strict();

const managementGroupQuerySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryOptionsShape,
  })
  .strict();

const subscriptionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryOptionsShape,
  })
  .strict();

const resourceGroupQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryOptionsShape,
  })
  .strict();

const resourceQuerySchema = z
  .object({
    resourceId: resourceIdSchema,
    policyStatesResource: policyStatesResourceSchema,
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
export function createMcpTools(client: PolicyStatesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the available Policy Insights operations.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationsListResults> => client.listOperations()),
    },
    {
      name: "policy_states_list_query_results_for_management_group",
      description: "Queries policy states for the resources under the management group.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(
          managementGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForManagementGroup(
              parsed.managementGroupsNamespace,
              parsed.managementGroupName,
              parsed.policyStatesResource,
              parsed
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription",
      description: "Queries policy states for the resources under the subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForSubscription(
              parsed.subscriptionId,
              parsed.policyStatesResource,
              parsed
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group",
      description: "Queries policy states for the resources under the resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(
          resourceGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.policyStatesResource,
              parsed
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource",
      description: "Queries policy states for the resource.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResource(parsed.resourceId, parsed.policyStatesResource, parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyStatesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyStatesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyStatesClient());
