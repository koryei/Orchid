import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagementGroupsNamespace,
  type PolicyTrackedResourcesQueryResults,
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

/** Semantic MCP server exposing every operation of the provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const MANAGEMENT_GROUP_PATH =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults";
const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults";
const RESOURCE_PATH =
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-01-preview");

const filterSchema = z.string().optional().describe("OData filter expression ($filter)");

const topSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Maximum number of records to return ($top)");

const managementGroupsNamespaceSchema = z
  .enum(["Microsoft.Management"])
  .describe('The namespace for Microsoft Management RP; only "Microsoft.Management" is allowed');

const managementGroupNameSchema = z.string().min(1).describe("Management group name");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Microsoft Azure subscription ID");

const resourceGroupNameSchema = z.string().min(1).describe("Resource group name");

const resourceIdSchema = z
  .string()
  .min(1)
  .describe(
    "Resource ID, e.g. subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{namespace}/{type}/{name}"
  );

const managementGroupQuerySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    filter: filterSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceQuerySchema = z
  .object({
    resourceId: resourceIdSchema,
    filter: filterSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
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
      name: "policy_tracked_resources_list_query_results_for_management_group",
      description:
        "Queries policy tracked resources under the management group from POST " +
        `${MANAGEMENT_GROUP_PATH}.`,
      method: "POST",
      path: MANAGEMENT_GROUP_PATH,
      operationId: "PolicyTrackedResources_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(
          managementGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyTrackedResourcesQueryResults> =>
            client.listQueryResultsForManagementGroup({
              managementGroupsNamespace: parsed.managementGroupsNamespace as ManagementGroupsNamespace,
              managementGroupName: parsed.managementGroupName,
              filter: parsed.filter,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policy_tracked_resources_list_query_results_for_subscription",
      description:
        "Queries policy tracked resources under the subscription from POST " + `${SUBSCRIPTION_PATH}.`,
      method: "POST",
      path: SUBSCRIPTION_PATH,
      operationId: "PolicyTrackedResources_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed): Promise<PolicyTrackedResourcesQueryResults> =>
            client.listQueryResultsForSubscription({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policy_tracked_resources_list_query_results_for_resource_group",
      description:
        "Queries policy tracked resources under the resource group from POST " + `${RESOURCE_GROUP_PATH}.`,
      method: "POST",
      path: RESOURCE_GROUP_PATH,
      operationId: "PolicyTrackedResources_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(
          resourceGroupQuerySchema,
          input,
          async (parsed): Promise<PolicyTrackedResourcesQueryResults> =>
            client.listQueryResultsForResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              filter: parsed.filter,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policy_tracked_resources_list_query_results_for_resource",
      description: "Queries policy tracked resources under the resource from POST " + `${RESOURCE_PATH}.`,
      method: "POST",
      path: RESOURCE_PATH,
      operationId: "PolicyTrackedResources_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<PolicyTrackedResourcesQueryResults> =>
            client.listQueryResultsForResource({
              resourceId: parsed.resourceId,
              filter: parsed.filter,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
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

export type { ClientOptions };
