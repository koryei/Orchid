import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetadataDocument,
  type OperationsListResults,
  type PolicyStatesQueryResults,
  type QueryOptions,
  type SummarizeResults,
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

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2018-07-01-preview-swagger";
const SERVER_VERSION = "2018-07-01-preview";

/** Maximum accepted length for any free-form string field (DoS guard). */
const MAX_STRING_LENGTH = 2048;
/** Maximum accepted length for OData expressions (ReDoS / oversized payload guard). */
const MAX_EXPRESSION_LENGTH = 1024;
/** Maximum accepted nesting depth for MCP tool input objects. */
export const MAX_INPUT_DEPTH = 8;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const CRLF = /[\r\n]/;

/** Bounded string that rejects control characters, CRLF and absurd payloads. */
const boundedText = z
  .string()
  .min(1)
  .max(MAX_STRING_LENGTH)
  .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed")
  .refine((value) => !CRLF.test(value), "CRLF sequences are not allowed");

/** Bounded identifier that additionally rejects path traversal sequences. */
const safeIdentifier = boundedText.refine(
  (value) => !value.includes("..") && !value.includes("\\") && !value.includes("/"),
  "Unsafe path parameter"
);

/** Bounded ARM scope / resource id: slashes allowed, traversal is not. */
const safeScope = boundedText.refine(
  (value) => !value.includes("..") && !value.includes("\\"),
  "Unsafe path parameter"
);

/** Bounded OData expression (ReDoS and oversized payload guard). */
const odataExpression = z.string().max(MAX_EXPRESSION_LENGTH);

const subscriptionId = safeIdentifier.optional().describe("Azure subscription id (defaults to the client one)");
const managementGroupsNamespace = z
  .literal("Microsoft.Management")
  .describe("Namespace of the management resource provider; only Microsoft.Management is allowed");
const authorizationNamespace = z
  .literal("Microsoft.Authorization")
  .describe("Namespace of the authorization resource provider; only Microsoft.Authorization is allowed");
const managementGroupName = safeIdentifier.describe("Management group name");
const policyAssignmentName = safeIdentifier.describe("Policy assignment name");
const policyDefinitionName = safeIdentifier.describe("Policy definition name");
const policySetDefinitionName = safeIdentifier.describe("Policy set definition name");
const resourceGroupName = safeIdentifier.describe("Resource group name");
const resourceId = safeScope.describe(
  "Fully qualified ARM resource id, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/{ns}/{type}/{name}"
);
const scope = safeScope.describe("A valid scope: management group, subscription, resource group or resource id");
const policyStatesResource = z
  .enum(["default", "latest"])
  .describe("'latest' returns the latest policy states, 'default' returns every policy state in the time range");
const policyStatesSummaryResource = z.literal("latest").describe("The only allowed summarize resource");

const top = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("Maximum number of records to return ($top)");
const orderBy = odataExpression.optional().describe("OData ordering expression ($orderby)");
const select = odataExpression.optional().describe("OData column projection ($select)");
const from = odataExpression.optional().describe("ISO 8601 start of the queried interval ($from)");
const to = odataExpression.optional().describe("ISO 8601 end of the queried interval ($to)");
const filter = odataExpression.optional().describe("OData filter expression ($filter)");
const apply = odataExpression.optional().describe("OData aggregation expression ($apply)");
const expand = odataExpression.optional().describe("OData expand expression ($expand)");

/** Reject prototype-polluting keys and over-deep payloads before Zod sees them. */
function hardened<T extends z.ZodTypeAny>(schema: T): z.ZodType<z.output<T>, z.ZodTypeDef, unknown> {
  return z.preprocess((value) => {
    let depth = 0;
    let current: unknown = value;
    while (current !== null && typeof current === "object" && depth <= MAX_INPUT_DEPTH) {
      if (Array.isArray(current)) {
        return value;
      }
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return null;
        }
      }
      current = (current as Record<string, unknown>)[Object.keys(current as Record<string, unknown>)[0] ?? ""];
      depth += 1;
    }
    if (depth > MAX_INPUT_DEPTH) {
      return null;
    }
    return value;
  }, schema);
}

/** All OData query options supported by the `queryResults` operations. */
const queryObject = z
  .object({ top, orderBy, select, from, to, filter, apply, expand })
  .strict();

/** The OData query options supported by the `summarize` operations. */
const summarizeObject = z.object({ top, from, to, filter }).strict();

const operationsListSchema = hardened(z.object({}).strict());
const metadataSchema = hardened(z.object({ scope }).strict());
const managementGroupQuerySchema = hardened(
  queryObject.extend({ managementGroupsNamespace, managementGroupName, policyStatesResource }).strict()
);
const managementGroupSummarizeSchema = hardened(
  summarizeObject.extend({ managementGroupsNamespace, managementGroupName, policyStatesSummaryResource }).strict()
);
const subscriptionQuerySchema = hardened(queryObject.extend({ subscriptionId, policyStatesResource }).strict());
const subscriptionSummarizeSchema = hardened(
  summarizeObject.extend({ subscriptionId, policyStatesSummaryResource }).strict()
);
const subscriptionAssignmentQuerySchema = hardened(
  queryObject.extend({ subscriptionId, authorizationNamespace, policyAssignmentName, policyStatesResource }).strict()
);
const subscriptionAssignmentSummarizeSchema = hardened(
  summarizeObject
    .extend({ subscriptionId, authorizationNamespace, policyAssignmentName, policyStatesSummaryResource })
    .strict()
);
const policyDefinitionQuerySchema = hardened(
  queryObject.extend({ subscriptionId, authorizationNamespace, policyDefinitionName, policyStatesResource }).strict()
);
const policyDefinitionSummarizeSchema = hardened(
  summarizeObject
    .extend({ subscriptionId, authorizationNamespace, policyDefinitionName, policyStatesSummaryResource })
    .strict()
);
const policySetDefinitionQuerySchema = hardened(
  queryObject
    .extend({ subscriptionId, authorizationNamespace, policySetDefinitionName, policyStatesResource })
    .strict()
);
const policySetDefinitionSummarizeSchema = hardened(
  summarizeObject
    .extend({ subscriptionId, authorizationNamespace, policySetDefinitionName, policyStatesSummaryResource })
    .strict()
);
const resourceGroupQuerySchema = hardened(
  queryObject.extend({ subscriptionId, resourceGroupName, policyStatesResource }).strict()
);
const resourceGroupSummarizeSchema = hardened(
  summarizeObject.extend({ subscriptionId, resourceGroupName, policyStatesSummaryResource }).strict()
);
const resourceGroupAssignmentQuerySchema = hardened(
  queryObject
    .extend({ subscriptionId, resourceGroupName, authorizationNamespace, policyAssignmentName, policyStatesResource })
    .strict()
);
const resourceGroupAssignmentSummarizeSchema = hardened(
  summarizeObject
    .extend({
      subscriptionId,
      resourceGroupName,
      authorizationNamespace,
      policyAssignmentName,
      policyStatesSummaryResource,
    })
    .strict()
);
const resourceQuerySchema = hardened(queryObject.extend({ resourceId, policyStatesResource }).strict());
const resourceSummarizeSchema = hardened(
  summarizeObject.extend({ resourceId, policyStatesSummaryResource }).strict()
);

/** Structural view of a parsed tool input that may carry OData query options. */
interface QueryLike {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
  expand?: string;
}

/** Strip bearer credentials from text that leaves the process. */
function redact(text: string): string {
  return text.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redact(error.message) : "Unknown error";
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

/** Extract the OData query options from a parsed tool input. */
function queryOf(parsed: QueryLike): QueryOptions {
  return {
    top: parsed.top,
    orderBy: parsed.orderBy,
    select: parsed.select,
    from: parsed.from,
    to: parsed.to,
    filter: parsed.filter,
    apply: parsed.apply,
    expand: parsed.expand,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List the Policy Insights operations from GET /providers/Microsoft.PolicyInsights/operations.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationsListResults> => client.listOperations()),
    },
    {
      name: "policy_states_list_query_results_for_management_group",
      description: "Query policy states for the resources under a management group.",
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
              queryOf(parsed)
            )
        ),
    },
    {
      name: "policy_states_summarize_for_management_group",
      description: "Summarize policy states for the resources under a management group.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForManagementGroup",
      inputSchema: managementGroupSummarizeSchema,
      handler: (input) =>
        run(
          managementGroupSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForManagementGroup(
              parsed.managementGroupsNamespace,
              parsed.managementGroupName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed)
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription",
      description: "Query policy states for the resources under a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForSubscription(parsed.policyStatesResource, queryOf(parsed), parsed.subscriptionId)
        ),
    },
    {
      name: "policy_states_summarize_for_subscription",
      description: "Summarize policy states for the resources under a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForSubscription",
      inputSchema: subscriptionSummarizeSchema,
      handler: (input) =>
        run(
          subscriptionSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForSubscription(parsed.policyStatesSummaryResource, queryOf(parsed), parsed.subscriptionId)
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription_level_policy_assignment",
      description: "Query policy states for a subscription level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentQuerySchema,
      handler: (input) =>
        run(
          subscriptionAssignmentQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForSubscriptionLevelPolicyAssignment(
              parsed.authorizationNamespace,
              parsed.policyAssignmentName,
              parsed.policyStatesResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_summarize_for_subscription_level_policy_assignment",
      description: "Summarize policy states for a subscription level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentSummarizeSchema,
      handler: (input) =>
        run(
          subscriptionAssignmentSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForSubscriptionLevelPolicyAssignment(
              parsed.authorizationNamespace,
              parsed.policyAssignmentName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_definition",
      description: "Query policy states for a subscription level policy definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
      inputSchema: policyDefinitionQuerySchema,
      handler: (input) =>
        run(
          policyDefinitionQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForPolicyDefinition(
              parsed.authorizationNamespace,
              parsed.policyDefinitionName,
              parsed.policyStatesResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_summarize_for_policy_definition",
      description: "Summarize policy states for a subscription level policy definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForPolicyDefinition",
      inputSchema: policyDefinitionSummarizeSchema,
      handler: (input) =>
        run(
          policyDefinitionSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForPolicyDefinition(
              parsed.authorizationNamespace,
              parsed.policyDefinitionName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_set_definition",
      description: "Query policy states for a subscription level policy set definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
      inputSchema: policySetDefinitionQuerySchema,
      handler: (input) =>
        run(
          policySetDefinitionQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForPolicySetDefinition(
              parsed.authorizationNamespace,
              parsed.policySetDefinitionName,
              parsed.policyStatesResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_summarize_for_policy_set_definition",
      description: "Summarize policy states for a subscription level policy set definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForPolicySetDefinition",
      inputSchema: policySetDefinitionSummarizeSchema,
      handler: (input) =>
        run(
          policySetDefinitionSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForPolicySetDefinition(
              parsed.authorizationNamespace,
              parsed.policySetDefinitionName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group",
      description: "Query policy states for the resources under a resource group.",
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
              parsed.resourceGroupName,
              parsed.policyStatesResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group",
      description: "Summarize policy states for the resources under a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForResourceGroup",
      inputSchema: resourceGroupSummarizeSchema,
      handler: (input) =>
        run(
          resourceGroupSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForResourceGroup(
              parsed.resourceGroupName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group_level_policy_assignment",
      description: "Query policy states for a resource group level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentQuerySchema,
      handler: (input) =>
        run(
          resourceGroupAssignmentQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResourceGroupLevelPolicyAssignment(
              parsed.resourceGroupName,
              parsed.authorizationNamespace,
              parsed.policyAssignmentName,
              parsed.policyStatesResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group_level_policy_assignment",
      description: "Summarize policy states for a resource group level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentSummarizeSchema,
      handler: (input) =>
        run(
          resourceGroupAssignmentSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForResourceGroupLevelPolicyAssignment(
              parsed.resourceGroupName,
              parsed.authorizationNamespace,
              parsed.policyAssignmentName,
              parsed.policyStatesSummaryResource,
              queryOf(parsed),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource",
      description: "Query policy states for a single resource.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResource(parsed.resourceId, parsed.policyStatesResource, queryOf(parsed))
        ),
    },
    {
      name: "policy_states_summarize_for_resource",
      description: "Summarize policy states for a single resource.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      operationId: "PolicyStates_SummarizeForResource",
      inputSchema: resourceSummarizeSchema,
      handler: (input) =>
        run(
          resourceSummarizeSchema,
          input,
          async (parsed): Promise<SummarizeResults> =>
            client.summarizeForResource(parsed.resourceId, parsed.policyStatesSummaryResource, queryOf(parsed))
        ),
    },
    {
      name: "policy_states_get_metadata",
      description: "Get the OData metadata XML document for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
      operationId: "PolicyStates_GetMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed): Promise<MetadataDocument> => client.getMetadata(parsed.scope)),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(String(name))}` }], isError: true };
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
