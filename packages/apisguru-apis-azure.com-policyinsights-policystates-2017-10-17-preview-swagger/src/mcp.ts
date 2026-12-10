import { z } from "zod";
import {
  ApiError,
  PolicyStatesClient,
  type OperationsListResults,
  type PolicyStatesQueryResults,
  type PolicyStatesResource,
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

/** Semantic MCP server exposing every operation of the Policy States API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger";
const SERVER_VERSION = "0.0.1";

const policyStatesResourceSchema = z
  .enum(["default", "latest"])
  .describe(
    "The virtual resource under the policyStates resource type. 'latest' represents the latest policy state(s), 'default' represents all policy state(s)."
  );

const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const managementGroupNameSchema = z.string().min(1).describe("Management group name.");
const managementGroupsNamespaceSchema = z
  .string()
  .min(1)
  .describe('The namespace for the Microsoft Management resource provider; only "Microsoft.Management" is allowed.');
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Fully qualified Azure Resource Manager identifier of the resource.");
const scopeSchema = z
  .string()
  .min(1)
  .describe("A valid scope: management group, subscription, resource group, or resource ID.");
const timestampSchema = z
  .string()
  .min(1)
  .describe("ISO 8601 formatted timestamp.");

const queryOptionsShape = {
  top: z.number().int().min(0).optional().describe("Maximum number of records to return ($top)."),
  orderBy: z
    .string()
    .optional()
    .describe("Ordering expression using OData notation, e.g. 'Timestamp desc, PolicyAssignmentId' ($orderby)."),
  select: z
    .string()
    .optional()
    .describe("Select expression using OData notation limiting columns per record ($select)."),
  from: timestampSchema.optional().describe("Start of the interval to query ($from)."),
  to: timestampSchema.optional().describe("End of the interval to query ($to)."),
  filter: z.string().optional().describe("OData filter expression ($filter)."),
  apply: z.string().optional().describe("OData apply expression for aggregations ($apply)."),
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

const metadataSchema = z.object({ scope: scopeSchema }).strict();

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

function pickQuery(parsed: {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
}): {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
} {
  return {
    top: parsed.top,
    orderBy: parsed.orderBy,
    select: parsed.select,
    from: parsed.from,
    to: parsed.to,
    filter: parsed.filter,
    apply: parsed.apply,
  };
}

function asResource(value: string): PolicyStatesResource {
  return value === "latest" ? "latest" : "default";
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyStatesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the available operations of the Microsoft Policy Insights provider.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationsListResults> => client.listOperations()
        ),
    },
    {
      name: "policy_states_list_query_results_for_management_group",
      description: "Queries policy states for the resources under a management group.",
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
              asResource(parsed.policyStatesResource),
              pickQuery(parsed)
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription",
      description: "Queries policy states for the resources under a subscription.",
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
              asResource(parsed.policyStatesResource),
              parsed.subscriptionId,
              pickQuery(parsed)
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group",
      description: "Queries policy states for the resources under a resource group.",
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
              asResource(parsed.policyStatesResource),
              parsed.subscriptionId,
              parsed.resourceGroupName,
              pickQuery(parsed)
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource",
      description: "Queries policy states for a single resource.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResource(
              parsed.resourceId,
              asResource(parsed.policyStatesResource),
              pickQuery(parsed)
            )
        ),
    },
    {
      name: "policy_states_get_metadata",
      description: "Gets the OData metadata XML document describing policy states.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
      operationId: "PolicyStates_GetMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed): Promise<string> => client.getMetadata(parsed.scope)),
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
