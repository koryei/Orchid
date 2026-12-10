import { z } from "zod";
import {
  ApiError,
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

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policyevents-2017-10-17-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = "2017-10-17-preview";

const queryOptionsShape = {
  apply: z.string().optional().describe("OData apply expression for aggregations."),
  filter: z.string().optional().describe("OData filter expression."),
  from: z
    .string()
    .optional()
    .describe(
      "ISO 8601 formatted timestamp specifying the start time of the interval to query. When not specified, the service uses ($to - 1-day)."
    ),
  orderBy: z.string().optional().describe("Ordering expression using OData notation."),
  select: z
    .string()
    .optional()
    .describe('Select expression using OData notation, e.g. "$select=PolicyAssignmentId, ResourceId".'),
  to: z
    .string()
    .optional()
    .describe("ISO 8601 formatted timestamp specifying the end time of the interval to query."),
  top: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum number of records to return."),
};

const managementGroupsNamespaceSchema = z
  .string()
  .min(1)
  .describe('The namespace for Microsoft Management resource provider; only "Microsoft.Management" is allowed.');

const managementGroupNameSchema = z.string().min(1).describe("Management group name.");

const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");

const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");

const resourceIdSchema = z.string().min(1).describe("Resource ID.");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "A valid scope, i.e. management group, subscription, resource group, or resource ID. Scope used has no effect on metadata returned."
  );

const managementGroupQuerySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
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

function toQueryOptions(parsed: {
  apply?: string;
  filter?: string;
  from?: string;
  orderBy?: string;
  select?: string;
  to?: string;
  top?: number;
}): {
  apply?: string;
  filter?: string;
  from?: string;
  orderBy?: string;
  select?: string;
  to?: string;
  top?: number;
} {
  return {
    apply: parsed.apply,
    filter: parsed.filter,
    from: parsed.from,
    orderBy: parsed.orderBy,
    select: parsed.select,
    to: parsed.to,
    top: parsed.top,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyEventsClient): readonly McpTool[] {
  return [
    {
      name: "policy_events_list_query_results_for_management_group",
      description: "Queries policy events for the resources under the management group.",
      method: "POST",
      path: `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`,
      operationId: "PolicyEvents_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(
          managementGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForManagementGroup(
              parsed.managementGroupsNamespace,
              parsed.managementGroupName,
              toQueryOptions(parsed)
            )
        ),
    },
    {
      name: "policy_events_list_query_results_for_subscription",
      description: "Queries policy events for the resources under the subscription.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`,
      operationId: "PolicyEvents_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForSubscription(parsed.subscriptionId, toQueryOptions(parsed))
        ),
    },
    {
      name: "policy_events_list_query_results_for_resource_group",
      description: "Queries policy events for the resources under the resource group.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`,
      operationId: "PolicyEvents_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(
          resourceGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              toQueryOptions(parsed)
            )
        ),
    },
    {
      name: "policy_events_list_query_results_for_resource",
      description: "Queries policy events for the resource.",
      method: "POST",
      path: `/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`,
      operationId: "PolicyEvents_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyEventsQueryResults> =>
            client.listQueryResultsForResource(parsed.resourceId, toQueryOptions(parsed))
        ),
    },
    {
      name: "policy_events_get_metadata",
      description: "Gets OData metadata XML document.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata",
      operationId: "PolicyEvents_GetMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed): Promise<string> => client.getMetadata(parsed.scope)),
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

/** Default API version used by every tool of this server. */
export const API_VERSION = apiVersion;

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyEventsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyEventsClient());
