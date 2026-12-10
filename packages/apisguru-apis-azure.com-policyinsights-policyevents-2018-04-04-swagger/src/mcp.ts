import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetadataDocument,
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

/** Semantic MCP server exposing every operation of the Azure Policy Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policyevents-2018-04-04-swagger";
const SERVER_VERSION = "2018-04-04";

const queryOptions = {
  policyEventsResource: z
    .literal("default")
    .optional()
    .describe('The name of the virtual resource under PolicyEvents resource type; only "default" is allowed.'),
  top: z.number().int().min(0).optional().describe("Maximum number of records to return."),
  orderBy: z.string().min(1).optional().describe("Ordering expression using OData notation."),
  select: z.string().min(1).optional().describe("Select expression using OData notation."),
  from: z.string().min(1).optional().describe("ISO 8601 timestamp specifying the start time of the interval."),
  to: z.string().min(1).optional().describe("ISO 8601 timestamp specifying the end time of the interval."),
  filter: z.string().min(1).optional().describe("OData filter expression."),
  apply: z.string().min(1).optional().describe("OData apply expression for aggregations."),
};

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Microsoft Azure subscription ID; falls back to the client default.");

const managementGroupSchema = z
  .object({
    managementGroupName: z.string().min(1).describe("Management group name."),
    managementGroupsNamespace: z
      .literal("Microsoft.Management")
      .optional()
      .describe('The namespace for Microsoft Management RP; only "Microsoft.Management" is allowed.'),
    ...queryOptions,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    ...queryOptions,
  })
  .strict();

const subscriptionLevelPolicyAssignmentSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    policyAssignmentName: z.string().min(1).describe("Policy assignment name."),
    authorizationNamespace: z
      .literal("Microsoft.Authorization")
      .optional()
      .describe('The namespace for Microsoft Authorization resource provider; only "Microsoft.Authorization" is allowed.'),
    ...queryOptions,
  })
  .strict();

const policyDefinitionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    policyDefinitionName: z.string().min(1).describe("Policy definition name."),
    authorizationNamespace: z
      .literal("Microsoft.Authorization")
      .optional()
      .describe('The namespace for Microsoft Authorization resource provider; only "Microsoft.Authorization" is allowed.'),
    ...queryOptions,
  })
  .strict();

const policySetDefinitionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    policySetDefinitionName: z.string().min(1).describe("Policy set definition name."),
    authorizationNamespace: z
      .literal("Microsoft.Authorization")
      .optional()
      .describe('The namespace for Microsoft Authorization resource provider; only "Microsoft.Authorization" is allowed.'),
    ...queryOptions,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: z.string().min(1).describe("Resource group name."),
    ...queryOptions,
  })
  .strict();

const resourceGroupLevelPolicyAssignmentSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: z.string().min(1).describe("Resource group name."),
    policyAssignmentName: z.string().min(1).describe("Policy assignment name."),
    authorizationNamespace: z
      .literal("Microsoft.Authorization")
      .optional()
      .describe('The namespace for Microsoft Authorization resource provider; only "Microsoft.Authorization" is allowed.'),
    ...queryOptions,
  })
  .strict();

const resourceSchema = z
  .object({
    resourceId: z.string().min(1).describe("Resource ID, without a leading slash."),
    ...queryOptions,
  })
  .strict();

const metadataSchema = z
  .object({
    scope: z
      .string()
      .min(1)
      .describe("A valid scope, i.e. management group, subscription, resource group, or resource ID."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_events_list_query_results_for_management_group",
      description:
        "Queries policy events for the resources under the management group (POST management group queryResults).",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(
          managementGroupSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForManagementGroup(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_subscription",
      description: "Queries policy events for the resources under the subscription (POST subscription queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForSubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForSubscription(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_subscription_level_policy_assignment",
      description:
        "Queries policy events for the subscription level policy assignment (POST subscription level policy assignment queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionLevelPolicyAssignmentSchema,
      handler: (input) =>
        run(
          subscriptionLevelPolicyAssignmentSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForSubscriptionLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_policy_definition",
      description:
        "Queries policy events for the subscription level policy definition (POST policy definition queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForPolicyDefinition",
      inputSchema: policyDefinitionSchema,
      handler: (input) =>
        run(
          policyDefinitionSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForPolicyDefinition(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_policy_set_definition",
      description:
        "Queries policy events for the subscription level policy set definition (POST policy set definition queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForPolicySetDefinition",
      inputSchema: policySetDefinitionSchema,
      handler: (input) =>
        run(
          policySetDefinitionSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForPolicySetDefinition(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_resource_group",
      description:
        "Queries policy events for the resources under the resource group (POST resource group queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForResourceGroup(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_resource_group_level_policy_assignment",
      description:
        "Queries policy events for the resource group level policy assignment (POST resource group level policy assignment queryResults).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupLevelPolicyAssignmentSchema,
      handler: (input) =>
        run(
          resourceGroupLevelPolicyAssignmentSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForResourceGroupLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_events_list_query_results_for_resource",
      description: "Queries policy events for a single resource (POST resource queryResults).",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResource",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(
          resourceSchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> => client.listQueryResultsForResource(parsed)
        ),
    },
    {
      name: "policy_events_get_metadata",
      description: "Gets the OData metadata XML document for the Policy Events provider (GET $metadata).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata",
      operationId: "PolicyEvents_GetMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed): Promise<MetadataDocument> => client.getMetadata(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
