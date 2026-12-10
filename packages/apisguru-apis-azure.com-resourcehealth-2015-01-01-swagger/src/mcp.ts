import { z } from "zod";
import {
  ApiError,
  ResourceHealthClient,
  type AvailabilityStatus,
  type AvailabilityStatusListResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Resource Health API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resourcehealth-2015-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const resourceUriSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the resource, including the resource name and resource type, e.g. /subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/vm1."
  );
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation, expressed as an OData filter expression.");
const expandSchema = z
  .string()
  .optional()
  .describe("Setting $expand=recommendedactions in the url query expands the recommended actions in the response.");

const listOperationsSchema = z.object({}).strict();

const subscriptionListSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema, expand: expandSchema }).strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    expand: expandSchema,
  })
  .strict();

const resourceQuerySchema = z
  .object({ resourceUri: resourceUriSchema, filter: filterSchema, expand: expandSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: ResourceHealthClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the resourcehealth resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "availability_statuses_list_by_subscription_id",
      description:
        "Lists the current availability status for all the resources in the subscription. Use nextLink to page.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListBySubscriptionId",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatusesBySubscription(parsed.subscriptionId, {
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "availability_statuses_list_by_resource_group",
      description:
        "Lists the current availability status for all the resources in the resource group. Use nextLink to page.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatusesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "availability_statuses_list",
      description:
        "Lists the historical availability statuses for a single resource. Use nextLink to page.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_List",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatuses(parsed.resourceUri, { filter: parsed.filter, expand: parsed.expand })
        ),
    },
    {
      name: "availability_statuses_get_by_resource",
      description: "Gets current availability status for a single resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
      operationId: "AvailabilityStatuses_GetByResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<AvailabilityStatus> =>
            client.getAvailabilityStatus(parsed.resourceUri, { filter: parsed.filter, expand: parsed.expand })
        ),
    },
    {
      name: "child_availability_statuses_list",
      description:
        "Lists the historical availability statuses for a single child resource. Use nextLink to page.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses",
      operationId: "ChildAvailabilityStatuses_List",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listChildAvailabilityStatuses(parsed.resourceUri, {
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "child_availability_statuses_get_by_resource",
      description: "Gets current availability status for a single child resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current",
      operationId: "ChildAvailabilityStatuses_GetByResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<AvailabilityStatus> =>
            client.getChildAvailabilityStatus(parsed.resourceUri, {
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "child_resources_list",
      description:
        "Lists all the children and their current health status for a parent resource. Use nextLink to page.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childResources",
      operationId: "ChildResources_List",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listChildResources(parsed.resourceUri, { filter: parsed.filter, expand: parsed.expand })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourceHealthClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourceHealthClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourceHealthClient());
