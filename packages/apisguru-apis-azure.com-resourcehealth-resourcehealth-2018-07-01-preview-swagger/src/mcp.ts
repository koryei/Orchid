import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailabilityStatus,
  type AvailabilityStatusListResult,
  type ClientOptions,
  type EmergingIssueListResult,
  type EmergingIssuesGetResult,
  type EventsResult,
  type ImpactedResourceListResult,
  type MetadataEntity,
  type MetadataEntityListResult,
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

/** Summary of one registered tool, as returned by `listTools`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Resource Health API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-preview-swagger";
const SERVER_VERSION = "2018-07-01-preview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceUri = z
  .string()
  .min(1)
  .describe("Fully qualified ARM resource id, e.g. /subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/vm1");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const issueName = z.enum(["default"]).describe("The name of the emerging issue");
const metadataName = z.string().min(1).describe("Name of the metadata entity, e.g. 'types'");
const filter = z
  .string()
  .optional()
  .describe("OData $filter expression, e.g. service eq 'Virtual Machines' or region eq 'West US'");
const expand = z
  .string()
  .optional()
  .describe("Set to 'recommendedactions' to expand recommended actions in the response");

const listEmergingIssuesSchema = z.object({}).strict();
const getEmergingIssueSchema = z.object({ issueName }).strict();
const listMetadataSchema = z.object({}).strict();
const getMetadataSchema = z.object({ name: metadataName }).strict();
const listOperationsSchema = z.object({}).strict();
const listBySubscriptionSchema = z.object({ subscriptionId, filter, expand }).strict();
const listEventsBySubscriptionSchema = z.object({ subscriptionId, filter }).strict();
const listImpactedResourcesSchema = z.object({ subscriptionId, filter }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, filter, expand }).strict();
const listByResourceSchema = z.object({ resourceUri, filter, expand }).strict();
const getByResourceSchema = z.object({ resourceUri, filter, expand }).strict();
const listEventsByResourceSchema = z.object({ resourceUri, filter }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "emerging_issues_list",
      description: "List the Azure services' emerging issues from GET /providers/Microsoft.ResourceHealth/emergingIssues.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/emergingIssues",
      operationId: "EmergingIssues_List",
      inputSchema: listEmergingIssuesSchema,
      handler: (input) =>
        run(listEmergingIssuesSchema, input, async (): Promise<EmergingIssueListResult> => client.listEmergingIssues()),
    },
    {
      name: "emerging_issues_get",
      description: "Get one emerging issue with its status banners and active events by issue name.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}",
      operationId: "EmergingIssues_Get",
      inputSchema: getEmergingIssueSchema,
      handler: (input) =>
        run(
          getEmergingIssueSchema,
          input,
          async (parsed): Promise<EmergingIssuesGetResult> => client.getEmergingIssue(parsed.issueName)
        ),
    },
    {
      name: "metadata_list",
      description: "Gets the list of metadata entities from GET /providers/Microsoft.ResourceHealth/metadata.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/metadata",
      operationId: "Metadata_List",
      inputSchema: listMetadataSchema,
      handler: (input) =>
        run(listMetadataSchema, input, async (): Promise<MetadataEntityListResult> => client.listMetadata()),
    },
    {
      name: "metadata_get",
      description: "Gets one metadata entity by name from GET /providers/Microsoft.ResourceHealth/metadata/{name}.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/metadata/{name}",
      operationId: "Metadata_Get",
      inputSchema: getMetadataSchema,
      handler: (input) =>
        run(getMetadataSchema, input, async (parsed): Promise<MetadataEntity> => client.getMetadata(parsed.name)),
    },
    {
      name: "operations_list",
      description: "Lists the available operations of the resourcehealth resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "availability_statuses_list_by_subscription_id",
      description: "Lists the current availability status of every resource in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListBySubscriptionId",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatusesBySubscription({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "events_list_by_subscription_id",
      description: "Lists the current service health events in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events",
      operationId: "Events_ListBySubscriptionId",
      inputSchema: listEventsBySubscriptionSchema,
      handler: (input) =>
        run(
          listEventsBySubscriptionSchema,
          input,
          async (parsed): Promise<EventsResult> =>
            client.listEventsBySubscription({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        ),
    },
    {
      name: "impacted_resources_list_by_subscription_id",
      description: "Lists the current availability status of the impacted resources in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/impactedResources",
      operationId: "ImpactedResources_ListBySubscriptionId",
      inputSchema: listImpactedResourcesSchema,
      handler: (input) =>
        run(
          listImpactedResourcesSchema,
          input,
          async (parsed): Promise<ImpactedResourceListResult> =>
            client.listImpactedResourcesBySubscription({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "availability_statuses_list_by_resource_group",
      description: "Lists the current availability status of every resource in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatusesByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "availability_statuses_list",
      description: "Lists all historical availability transitions and impacting events for a single resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_List",
      inputSchema: listByResourceSchema,
      handler: (input) =>
        run(
          listByResourceSchema,
          input,
          async (parsed): Promise<AvailabilityStatusListResult> =>
            client.listAvailabilityStatuses({
              resourceUri: parsed.resourceUri,
              filter: parsed.filter,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "availability_statuses_get_by_resource",
      description: "Gets the current availability status for a single resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
      operationId: "AvailabilityStatuses_GetByResource",
      inputSchema: getByResourceSchema,
      handler: (input) =>
        run(
          getByResourceSchema,
          input,
          async (parsed): Promise<AvailabilityStatus> =>
            client.getAvailabilityStatus(parsed.resourceUri, { filter: parsed.filter, expand: parsed.expand })
        ),
    },
    {
      name: "events_list_by_single_resource",
      description: "Lists the current service health events for one resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/events",
      operationId: "Events_ListBySingleResource",
      inputSchema: listEventsByResourceSchema,
      handler: (input) =>
        run(
          listEventsByResourceSchema,
          input,
          async (parsed): Promise<EventsResult> =>
            client.listEventsByResource({ resourceUri: parsed.resourceUri, filter: parsed.filter })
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
