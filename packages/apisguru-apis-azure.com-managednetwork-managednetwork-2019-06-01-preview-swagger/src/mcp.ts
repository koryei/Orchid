import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ManagedNetwork,
  type ManagedNetworkGroup,
  type ManagedNetworkGroupListResult,
  type ManagedNetworkListResult,
  type ManagedNetworkPeeringPolicy,
  type ManagedNetworkPeeringPolicyListResult,
  type ManagedNetworkUpdate,
  type OperationListResult,
  type ScopeAssignment,
  type ScopeAssignmentListResult,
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

/** Semantic MCP server exposing every operation of the Managed Network RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ManagedNetwork/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const NETWORKS_SUBSCRIPTION_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.ManagedNetwork/managedNetworks`;
const NETWORKS_RESOURCE_GROUP_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.ManagedNetwork/managedNetworks`;
const NETWORK_PATH = `${NETWORKS_RESOURCE_GROUP_PATH}/{managedNetworkName}`;
const GROUPS_PATH = `${NETWORK_PATH}/managedNetworkGroups`;
const GROUP_PATH = `${GROUPS_PATH}/{managedNetworkGroupName}`;
const PEERINGS_PATH = `${NETWORK_PATH}/managedNetworkPeeringPolicies`;
const PEERING_PATH = `${PEERINGS_PATH}/{managedNetworkPeeringPolicyName}`;
const SCOPES_PATH = "/{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments";
const SCOPE_PATH = `${SCOPES_PATH}/{scopeAssignmentName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const managedNetworkNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Managed Network");

const managedNetworkGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Managed Network Group");

const peeringPolicyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Managed Network Peering Policy");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The base resource of the scope assignment, e.g. subscriptions/{subscription-id} or " +
      "subscriptions/{subscription-id}/resourceGroups/{resource-group-name}"
  );

const scopeAssignmentNameSchema = z.string().min(1).describe("The name of the scope assignment");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .optional()
  .describe("May be used to limit the number of results in a page for list queries");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Skiptoken from a previous nextLink response, to continue a partial result");

const resourceIdSchema = z.object({ id: z.string().optional() });

const tagsSchema = z.record(z.string());

const managedNetworkSchema = z.object({
  location: z.string().min(1),
  tags: tagsSchema.optional(),
  properties: z
    .object({
      scope: z
        .object({
          managementGroups: z.array(resourceIdSchema).optional(),
          subnets: z.array(resourceIdSchema).optional(),
          subscriptions: z.array(resourceIdSchema).optional(),
          virtualNetworks: z.array(resourceIdSchema).optional(),
        })
        .optional(),
    })
    .optional(),
});

const managedNetworkUpdateSchema = z.object({ tags: tagsSchema.optional() });

const managedNetworkGroupSchema = z.object({
  kind: z.enum(["Connectivity"]).optional(),
  properties: z
    .object({
      managementGroups: z.array(resourceIdSchema).optional(),
      subnets: z.array(resourceIdSchema).optional(),
      subscriptions: z.array(resourceIdSchema).optional(),
      virtualNetworks: z.array(resourceIdSchema).optional(),
    })
    .optional(),
});

const peeringPolicySchema = z.object({
  properties: z.object({
    type: z.enum(["HubAndSpokeTopology", "MeshTopology"]),
    hub: resourceIdSchema.optional(),
    mesh: z.array(resourceIdSchema).optional(),
    spokes: z.array(resourceIdSchema).optional(),
  }),
});

const scopeAssignmentSchema = z.object({
  properties: z
    .object({ assignedManagedNetwork: z.string().optional() })
    .optional(),
});

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    top: topSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const networkSchema = resourceGroupSchema
  .extend({ managedNetworkName: managedNetworkNameSchema })
  .strict();

const groupSchema = networkSchema.extend({ managedNetworkGroupName: managedNetworkGroupNameSchema }).strict();

const peeringSchema = networkSchema
  .extend({ managedNetworkPeeringPolicyName: peeringPolicyNameSchema })
  .strict();

const scopeSchemaObject = z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict();

const scopeAssignmentSchemaObject = z
  .object({ scope: scopeSchema, scopeAssignmentName: scopeAssignmentNameSchema, apiVersion: apiVersionSchema })
  .strict();

const scopeListSchema = scopeSchemaObject.extend({ top: topSchema, skiptoken: skiptokenSchema }).strict();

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
      name: "operations_list",
      description: `Lists all of the available MNC operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_networks_list_by_subscription",
      description:
        "Retrieves all the Managed Network resources in the current subscription in a paginated " +
        `format from GET ${NETWORKS_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: NETWORKS_SUBSCRIPTION_PATH,
      operationId: "ManagedNetworks_ListBySubscription",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ManagedNetworkListResult> =>
          client.managedNetworksListBySubscription({
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_networks_list_by_resource_group",
      description:
        "Retrieves all the Managed Network resources in a resource group in a paginated format " +
        `from GET ${NETWORKS_RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: NETWORKS_RESOURCE_GROUP_PATH,
      operationId: "ManagedNetworks_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<ManagedNetworkListResult> =>
          client.managedNetworksListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "managed_networks_get",
      description: `Gets a Managed Network Resource from GET ${NETWORK_PATH}.`,
      method: "GET",
      path: NETWORK_PATH,
      operationId: "ManagedNetworks_Get",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, async (parsed): Promise<ManagedNetwork> =>
          client.managedNetworksGet(parsed)
        ),
    },
    {
      name: "managed_networks_create_or_update",
      description: `Creates or updates a Managed Network Resource via PUT ${NETWORK_PATH}.`,
      method: "PUT",
      path: NETWORK_PATH,
      operationId: "ManagedNetworks_CreateOrUpdate",
      inputSchema: networkSchema.extend({ body: managedNetworkSchema }).strict(),
      handler: (input) =>
        run(
          networkSchema.extend({ body: managedNetworkSchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetwork> =>
            client.managedNetworksCreateOrUpdate(
              parsed,
              parsed.body as ManagedNetwork
            )
        ),
    },
    {
      name: "managed_networks_update",
      description: `Updates the specified Managed Network resource tags via PATCH ${NETWORK_PATH}.`,
      method: "PATCH",
      path: NETWORK_PATH,
      operationId: "ManagedNetworks_Update",
      inputSchema: networkSchema.extend({ body: managedNetworkUpdateSchema }).strict(),
      handler: (input) =>
        run(
          networkSchema.extend({ body: managedNetworkUpdateSchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetwork> =>
            client.managedNetworksUpdate(parsed, parsed.body as ManagedNetworkUpdate)
        ),
    },
    {
      name: "managed_networks_delete",
      description: `Deletes a Managed Network Resource via DELETE ${NETWORK_PATH}.`,
      method: "DELETE",
      path: NETWORK_PATH,
      operationId: "ManagedNetworks_Delete",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, async (parsed): Promise<undefined> =>
          client.managedNetworksDelete(parsed)
        ),
    },
    {
      name: "managed_network_groups_list_by_managed_network",
      description:
        "Retrieves all the Managed Network Groups in a specified Managed Network in a paginated " +
        `format from GET ${GROUPS_PATH}.`,
      method: "GET",
      path: GROUPS_PATH,
      operationId: "ManagedNetworkGroups_ListByManagedNetwork",
      inputSchema: networkSchema.extend({ top: topSchema, skiptoken: skiptokenSchema }).strict(),
      handler: (input) =>
        run(
          networkSchema.extend({ top: topSchema, skiptoken: skiptokenSchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetworkGroupListResult> =>
            client.managedNetworkGroupsListByManagedNetwork(parsed)
        ),
    },
    {
      name: "managed_network_groups_get",
      description: `Gets a Managed Network Group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ManagedNetworkGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ManagedNetworkGroup> =>
          client.managedNetworkGroupsGet(parsed)
        ),
    },
    {
      name: "managed_network_groups_create_or_update",
      description: `Creates or updates a Managed Network Group via PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ManagedNetworkGroups_CreateOrUpdate",
      inputSchema: groupSchema.extend({ body: managedNetworkGroupSchema }).strict(),
      handler: (input) =>
        run(
          groupSchema.extend({ body: managedNetworkGroupSchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetworkGroup> =>
            client.managedNetworkGroupsCreateOrUpdate(parsed, parsed.body as ManagedNetworkGroup)
        ),
    },
    {
      name: "managed_network_groups_delete",
      description: `Deletes a Managed Network Group via DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ManagedNetworkGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<undefined> =>
          client.managedNetworkGroupsDelete(parsed)
        ),
    },
    {
      name: "managed_network_peering_policies_list_by_managed_network",
      description:
        "Retrieves all the Managed Network Peering Policies in a specified Managed Network in a " +
        `paginated format from GET ${PEERINGS_PATH}.`,
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "ManagedNetworkPeeringPolicies_ListByManagedNetwork",
      inputSchema: networkSchema.extend({ top: topSchema, skiptoken: skiptokenSchema }).strict(),
      handler: (input) =>
        run(
          networkSchema.extend({ top: topSchema, skiptoken: skiptokenSchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetworkPeeringPolicyListResult> =>
            client.managedNetworkPeeringPoliciesListByManagedNetwork(parsed)
        ),
    },
    {
      name: "managed_network_peering_policies_get",
      description: `Gets a Managed Network Peering Policy from GET ${PEERING_PATH}.`,
      method: "GET",
      path: PEERING_PATH,
      operationId: "ManagedNetworkPeeringPolicies_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ManagedNetworkPeeringPolicy> =>
          client.managedNetworkPeeringPoliciesGet(parsed)
        ),
    },
    {
      name: "managed_network_peering_policies_create_or_update",
      description: `Creates or updates a Managed Network Peering Policy via PUT ${PEERING_PATH}.`,
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ManagedNetworkPeeringPolicies_CreateOrUpdate",
      inputSchema: peeringSchema.extend({ body: peeringPolicySchema }).strict(),
      handler: (input) =>
        run(
          peeringSchema.extend({ body: peeringPolicySchema }).strict(),
          input,
          async (parsed): Promise<ManagedNetworkPeeringPolicy> =>
            client.managedNetworkPeeringPoliciesCreateOrUpdate(
              parsed,
              parsed.body as ManagedNetworkPeeringPolicy
            )
        ),
    },
    {
      name: "managed_network_peering_policies_delete",
      description: `Deletes a Managed Network Peering Policy via DELETE ${PEERING_PATH}.`,
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "ManagedNetworkPeeringPolicies_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<undefined> =>
          client.managedNetworkPeeringPoliciesDelete(parsed)
        ),
    },
    {
      name: "scope_assignments_list",
      description: `Gets the scope assignments of a scope from GET ${SCOPES_PATH}.`,
      method: "GET",
      path: SCOPES_PATH,
      operationId: "ScopeAssignments_List",
      inputSchema: scopeListSchema,
      handler: (input) =>
        run(scopeListSchema, input, async (parsed): Promise<ScopeAssignmentListResult> =>
          client.scopeAssignmentsList(parsed)
        ),
    },
    {
      name: "scope_assignments_get",
      description: `Gets the specified scope assignment from GET ${SCOPE_PATH}.`,
      method: "GET",
      path: SCOPE_PATH,
      operationId: "ScopeAssignments_Get",
      inputSchema: scopeAssignmentSchemaObject,
      handler: (input) =>
        run(scopeAssignmentSchemaObject, input, async (parsed): Promise<ScopeAssignment> =>
          client.scopeAssignmentsGet(parsed)
        ),
    },
    {
      name: "scope_assignments_create_or_update",
      description: `Creates a scope assignment via PUT ${SCOPE_PATH}.`,
      method: "PUT",
      path: SCOPE_PATH,
      operationId: "ScopeAssignments_CreateOrUpdate",
      inputSchema: scopeAssignmentSchemaObject.extend({ body: scopeAssignmentSchema }).strict(),
      handler: (input) =>
        run(
          scopeAssignmentSchemaObject.extend({ body: scopeAssignmentSchema }).strict(),
          input,
          async (parsed): Promise<ScopeAssignment> =>
            client.scopeAssignmentsCreateOrUpdate(parsed, parsed.body as ScopeAssignment)
        ),
    },
    {
      name: "scope_assignments_delete",
      description: `Deletes a scope assignment via DELETE ${SCOPE_PATH}.`,
      method: "DELETE",
      path: SCOPE_PATH,
      operationId: "ScopeAssignments_Delete",
      inputSchema: scopeAssignmentSchemaObject,
      handler: (input) =>
        run(scopeAssignmentSchemaObject, input, async (parsed): Promise<undefined> =>
          client.scopeAssignmentsDelete(parsed)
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
