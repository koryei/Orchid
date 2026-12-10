import { z } from "zod";
import {
  ApiError,
  ResourcesClient,
  type Deployment,
  type DeploymentExtended,
  type DeploymentListResult,
  type DeploymentOperation,
  type DeploymentOperationsListResult,
  type DeploymentValidateResult,
  type GenericResource,
  type PolicyAssignment,
  type PolicyAssignmentListResult,
  type PolicyDefinition,
  type Provider,
  type ProviderListResult,
  type ResourceGroup,
  type ResourceGroupListResult,
  type ResourceListResult,
  type ResourceProviderOperationDetailListResult,
  type ResourcesMoveInfo,
  type TagDetails,
  type TagValue,
  type TagsListResult,
  type TemplateHashResult,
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

/** Semantic MCP server exposing every operation of the Resource Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const sub = z.string().min(1).describe("The ID of the target subscription.");
const rg = z.string().min(1).describe("The name of the resource group (case insensitive).");
const ns = z.string().min(1).describe("Namespace of the resource provider.");
const filter = z.string().optional().describe("OData filter applied to the operation.");
const topParam = z.number().int().optional().describe("Maximum number of results to return.");
const dep = z.string().min(1).describe("The name of the deployment.");
const opId = z.string().min(1).describe("The ID of the deployment operation.");
const parentPath = z.string().min(1).describe("The parent resource identity.");
const resType = z.string().min(1).describe("The resource type of the resource.");
const resName = z.string().min(1).describe("The name of the resource.");
const tagName = z.string().min(1).describe("The name of the tag.");
const tagValue = z.string().min(1).describe("The value of the tag.");
const scope = z.string().min(1).describe("The scope, such as /subscriptions/{id}.");
const paName = z.string().min(1).describe("The name of the policy assignment.");
const pdName = z.string().min(1).describe("The name of the policy definition.");
const paId = z.string().min(1).describe("The fully qualified ID of the policy assignment.");
const json = z.record(z.unknown());

const templateHashSchema = z.object({ template: json.describe("The template provided to calculate hash.") }).strict();
const providerNsSchema = z.object({ resourceProviderNamespace: ns }).strict();
const listProvidersSchema = z.object({ subscriptionId: sub, top: topParam }).strict();
const subFilterSchema = z.object({ subscriptionId: sub, filter }).strict();
const pdKeySchema = z.object({ subscriptionId: sub, policyDefinitionName: pdName }).strict();
const pdBodySchema = pdKeySchema.extend({ body: json.describe("The policy definition properties.") }).strict();
const providerKeySchema = z.object({ subscriptionId: sub, resourceProviderNamespace: ns }).strict();
const rgFilterSchema = z.object({ subscriptionId: sub, resourceGroupName: rg, filter }).strict();
const rgTopSchema = z.object({ subscriptionId: sub, resourceGroupName: rg, filter, top: topParam }).strict();
const rgKeySchema = z.object({ subscriptionId: sub, resourceGroupName: rg }).strict();
const rgBodySchema = rgKeySchema.extend({ body: json.describe("The resource group parameters.") }).strict();
const moveSchema = z
  .object({
    subscriptionId: sub,
    sourceResourceGroupName: rg,
    body: json.describe("The parameters of move resources."),
  })
  .strict();
const listRgSchema = z.object({ subscriptionId: sub, filter, top: topParam }).strict();
const depOpsSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, deploymentName: dep, top: topParam })
  .strict();
const depOpSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, deploymentName: dep, operationId: opId })
  .strict();
const depsListSchema = z
  .object({ subscriptionId: sub, resourceGroupName: rg, filter, top: topParam })
  .strict();
const depKeySchema = z.object({ subscriptionId: sub, resourceGroupName: rg, deploymentName: dep }).strict();
const depBodySchema = depKeySchema.extend({ body: json.describe("The deployment parameters.") }).strict();
const resScopeSchema = z
  .object({
    subscriptionId: sub,
    resourceGroupName: rg,
    resourceProviderNamespace: ns,
    parentResourcePath: parentPath,
    resourceType: resType,
    resourceName: resName,
  })
  .strict();
const resScopeFilterSchema = resScopeSchema.extend({ filter }).strict();
const resBodySchema = resScopeSchema.extend({ body: json.describe("The resource parameters.") }).strict();
const listResSchema = z.object({ subscriptionId: sub, filter, top: topParam }).strict();
const subKeySchema = z.object({ subscriptionId: sub }).strict();
const tagKeySchema = z.object({ subscriptionId: sub, tagName }).strict();
const tagValueKeySchema = tagKeySchema.extend({ tagValue }).strict();
const paIdSchema = z.object({ policyAssignmentId: paId }).strict();
const paIdBodySchema = paIdSchema.extend({ body: json.describe("The policy assignment.") }).strict();
const scopeFilterSchema = z.object({ scope, filter }).strict();
const paKeySchema = z.object({ scope, policyAssignmentName: paName }).strict();
const paBodySchema = paKeySchema.extend({ body: json.describe("The policy assignment.") }).strict();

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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input: unknown): Promise<McpToolResult> => run(config.schema, input, config.call),
  };
}

const P = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}";
const D = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments";
const PA = "/{scope}/providers/Microsoft.Authorization/policyAssignments";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResourcesClient): readonly McpTool[] {
  return [
    defineTool({
      name: "deployments_calculate_template_hash",
      description: "Calculate the hash of the given template.",
      method: "POST",
      path: "/providers/Microsoft.Resources/calculateTemplateHash",
      operationId: "Deployments_CalculateTemplateHash",
      schema: templateHashSchema,
      call: (p): Promise<TemplateHashResult> => client.calculateTemplateHash(p.template),
    }),
    defineTool({
      name: "resource_provider_operation_details_list",
      description: "Gets a list of resource provider operations.",
      method: "GET",
      path: "/providers/{resourceProviderNamespace}/operations",
      operationId: "ResourceProviderOperationDetails_List",
      schema: providerNsSchema,
      call: (p): Promise<ResourceProviderOperationDetailListResult> =>
        client.listResourceProviderOperations(p.resourceProviderNamespace),
    }),
    defineTool({
      name: "providers_list",
      description: "Gets a list of resource providers for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers",
      operationId: "Providers_List",
      schema: listProvidersSchema,
      call: (p): Promise<ProviderListResult> => client.listProviders(p.subscriptionId, { top: p.top }),
    }),
    defineTool({
      name: "policy_assignments_list",
      description: "Gets policy assignments of the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      schema: subFilterSchema,
      call: (p): Promise<PolicyAssignmentListResult> =>
        client.listPolicyAssignments(p.subscriptionId, { filter: p.filter }),
    }),
    defineTool({
      name: "policy_definitions_delete",
      description: "Deletes a policy definition.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Delete",
      schema: pdKeySchema,
      call: async (p): Promise<null> => {
        await client.deletePolicyDefinition(p.subscriptionId, p.policyDefinitionName);
        return null;
      },
    }),
    defineTool({
      name: "policy_definitions_get",
      description: "Gets a policy definition.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Get",
      schema: pdKeySchema,
      call: (p): Promise<PolicyDefinition> =>
        client.getPolicyDefinition(p.subscriptionId, p.policyDefinitionName),
    }),
    defineTool({
      name: "policy_definitions_create_or_update",
      description: "Create or update a policy definition.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdate",
      schema: pdBodySchema,
      call: (p): Promise<PolicyDefinition> =>
        client.createOrUpdatePolicyDefinition(
          p.subscriptionId,
          p.policyDefinitionName,
          p.body as unknown as PolicyDefinition
        ),
    }),
    defineTool({
      name: "providers_get",
      description: "Gets a resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}",
      operationId: "Providers_Get",
      schema: providerKeySchema,
      call: (p): Promise<Provider> => client.getProvider(p.subscriptionId, p.resourceProviderNamespace),
    }),
    defineTool({
      name: "providers_register",
      description: "Registers provider to be used with a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
      operationId: "Providers_Register",
      schema: providerKeySchema,
      call: (p): Promise<Provider> => client.registerProvider(p.subscriptionId, p.resourceProviderNamespace),
    }),
    defineTool({
      name: "providers_unregister",
      description: "Unregisters provider from a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
      operationId: "Providers_Unregister",
      schema: providerKeySchema,
      call: (p): Promise<Provider> => client.unregisterProvider(p.subscriptionId, p.resourceProviderNamespace),
    }),
    defineTool({
      name: "policy_assignments_list_for_resource_group",
      description: "Gets policy assignments of the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      schema: rgFilterSchema,
      call: (p): Promise<PolicyAssignmentListResult> =>
        client.listPolicyAssignmentsForResourceGroup(p.subscriptionId, p.resourceGroupName, { filter: p.filter }),
    }),
    defineTool({
      name: "resource_groups_list_resources",
      description: "Get all of the resources under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
      operationId: "ResourceGroups_ListResources",
      schema: rgTopSchema,
      call: (p): Promise<ResourceListResult> =>
        client.listResourceGroupResources(p.subscriptionId, p.resourceGroupName, {
          filter: p.filter,
          top: p.top,
        }),
    }),
    defineTool({
      name: "resources_move_resources",
      description: "Begin moving resources to the target resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
      operationId: "Resources_MoveResources",
      schema: moveSchema,
      call: async (p): Promise<null> => {
        await client.moveResources(
          p.subscriptionId,
          p.sourceResourceGroupName,
          p.body as unknown as ResourcesMoveInfo
        );
        return null;
      },
    }),
    defineTool({
      name: "resource_groups_list",
      description: "Gets a collection of resource groups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups",
      operationId: "ResourceGroups_List",
      schema: listRgSchema,
      call: (p): Promise<ResourceGroupListResult> =>
        client.listResourceGroups(p.subscriptionId, { filter: p.filter, top: p.top }),
    }),
    defineTool({
      name: "resource_groups_delete",
      description: "Begin deleting a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Delete",
      schema: rgKeySchema,
      call: async (p): Promise<null> => {
        await client.deleteResourceGroup(p.subscriptionId, p.resourceGroupName);
        return null;
      },
    }),
    defineTool({
      name: "resource_groups_get",
      description: "Get a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Get",
      schema: rgKeySchema,
      call: (p): Promise<ResourceGroup> => client.getResourceGroup(p.subscriptionId, p.resourceGroupName),
    }),
    defineTool({
      name: "resource_groups_check_existence",
      description: "Checks whether a resource group exists.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CheckExistence",
      schema: rgKeySchema,
      call: async (p): Promise<{ exists: boolean }> => ({
        exists: await client.checkResourceGroupExistence(p.subscriptionId, p.resourceGroupName),
      }),
    }),
    defineTool({
      name: "resource_groups_patch",
      description: "Updates a resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Patch",
      schema: rgBodySchema,
      call: (p): Promise<ResourceGroup> =>
        client.patchResourceGroup(
          p.subscriptionId,
          p.resourceGroupName,
          p.body as unknown as ResourceGroup
        ),
    }),
    defineTool({
      name: "resource_groups_create_or_update",
      description: "Create a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CreateOrUpdate",
      schema: rgBodySchema,
      call: (p): Promise<ResourceGroup> =>
        client.createOrUpdateResourceGroup(
          p.subscriptionId,
          p.resourceGroupName,
          p.body as unknown as ResourceGroup
        ),
    }),
    defineTool({
      name: "deployment_operations_list",
      description: "Gets a list of deployment operations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
      operationId: "DeploymentOperations_List",
      schema: depOpsSchema,
      call: (p): Promise<DeploymentOperationsListResult> =>
        client.listDeploymentOperations(p.subscriptionId, p.resourceGroupName, p.deploymentName, {
          top: p.top,
        }),
    }),
    defineTool({
      name: "deployment_operations_get",
      description: "Gets a deployment operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
      operationId: "DeploymentOperations_Get",
      schema: depOpSchema,
      call: (p): Promise<DeploymentOperation> =>
        client.getDeploymentOperation(p.subscriptionId, p.resourceGroupName, p.deploymentName, p.operationId),
    }),
    defineTool({
      name: "deployments_list",
      description: "Get a list of deployments in a resource group.",
      method: "GET",
      path: `${D}/`,
      operationId: "Deployments_List",
      schema: depsListSchema,
      call: (p): Promise<DeploymentListResult> =>
        client.listDeployments(p.subscriptionId, p.resourceGroupName, { filter: p.filter, top: p.top }),
    }),
    defineTool({
      name: "deployments_delete",
      description: "Begin deleting a deployment.",
      method: "DELETE",
      path: `${D}/{deploymentName}`,
      operationId: "Deployments_Delete",
      schema: depKeySchema,
      call: async (p): Promise<null> => {
        await client.deleteDeployment(p.subscriptionId, p.resourceGroupName, p.deploymentName);
        return null;
      },
    }),
    defineTool({
      name: "deployments_get",
      description: "Get a deployment.",
      method: "GET",
      path: `${D}/{deploymentName}`,
      operationId: "Deployments_Get",
      schema: depKeySchema,
      call: (p): Promise<DeploymentExtended> =>
        client.getDeployment(p.subscriptionId, p.resourceGroupName, p.deploymentName),
    }),
    defineTool({
      name: "deployments_check_existence",
      description: "Checks whether a deployment exists.",
      method: "HEAD",
      path: `${D}/{deploymentName}`,
      operationId: "Deployments_CheckExistence",
      schema: depKeySchema,
      call: async (p): Promise<{ exists: boolean }> => ({
        exists: await client.checkDeploymentExistence(
          p.subscriptionId,
          p.resourceGroupName,
          p.deploymentName
        ),
      }),
    }),
    defineTool({
      name: "deployments_create_or_update",
      description: "Create a named template deployment using a template.",
      method: "PUT",
      path: `${D}/{deploymentName}`,
      operationId: "Deployments_CreateOrUpdate",
      schema: depBodySchema,
      call: (p): Promise<DeploymentExtended> =>
        client.createOrUpdateDeployment(
          p.subscriptionId,
          p.resourceGroupName,
          p.deploymentName,
          p.body as unknown as Deployment
        ),
    }),
    defineTool({
      name: "deployments_cancel",
      description: "Cancel a currently running template deployment.",
      method: "POST",
      path: `${D}/{deploymentName}/cancel`,
      operationId: "Deployments_Cancel",
      schema: depKeySchema,
      call: async (p): Promise<null> => {
        await client.cancelDeployment(p.subscriptionId, p.resourceGroupName, p.deploymentName);
        return null;
      },
    }),
    defineTool({
      name: "deployments_validate",
      description: "Validate a deployment template.",
      method: "POST",
      path: `${D}/{deploymentName}/validate`,
      operationId: "Deployments_Validate",
      schema: depBodySchema,
      call: (p): Promise<DeploymentValidateResult> =>
        client.validateDeployment(
          p.subscriptionId,
          p.resourceGroupName,
          p.deploymentName,
          p.body as unknown as Deployment
        ),
    }),
    defineTool({
      name: "resources_delete",
      description: "Delete a resource and all of its resources.",
      method: "DELETE",
      path: P,
      operationId: "Resources_Delete",
      schema: resScopeSchema,
      call: async (p): Promise<null> => {
        await client.deleteResource(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName
        );
        return null;
      },
    }),
    defineTool({
      name: "resources_get",
      description: "Returns a resource belonging to a resource group.",
      method: "GET",
      path: P,
      operationId: "Resources_Get",
      schema: resScopeSchema,
      call: (p): Promise<GenericResource> =>
        client.getResource(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName
        ),
    }),
    defineTool({
      name: "resources_check_existence",
      description: "Checks whether a resource exists.",
      method: "HEAD",
      path: P,
      operationId: "Resources_CheckExistence",
      schema: resScopeSchema,
      call: async (p): Promise<{ exists: boolean }> => ({
        exists: await client.checkResourceExistence(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName
        ),
      }),
    }),
    defineTool({
      name: "resources_update",
      description: "Updates a resource.",
      method: "PATCH",
      path: P,
      operationId: "Resources_Update",
      schema: resBodySchema,
      call: (p): Promise<GenericResource> =>
        client.updateResource(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName,
          p.body as unknown as GenericResource
        ),
    }),
    defineTool({
      name: "resources_create_or_update",
      description: "Create a resource.",
      method: "PUT",
      path: P,
      operationId: "Resources_CreateOrUpdate",
      schema: resBodySchema,
      call: (p): Promise<GenericResource> =>
        client.createOrUpdateResource(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName,
          p.body as unknown as GenericResource
        ),
    }),
    defineTool({
      name: "policy_assignments_list_for_resource",
      description: "Gets policy assignments of the resource.",
      method: "GET",
      path: `${P}providers/Microsoft.Authorization/policyAssignments`,
      operationId: "PolicyAssignments_ListForResource",
      schema: resScopeFilterSchema,
      call: (p): Promise<PolicyAssignmentListResult> =>
        client.listPolicyAssignmentsForResource(
          p.subscriptionId,
          p.resourceGroupName,
          p.resourceProviderNamespace,
          p.parentResourcePath,
          p.resourceType,
          p.resourceName,
          { filter: p.filter }
        ),
    }),
    defineTool({
      name: "resources_list",
      description: "Get all of the resources under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Resources_List",
      schema: listResSchema,
      call: (p): Promise<ResourceListResult> =>
        client.listResources(p.subscriptionId, { filter: p.filter, top: p.top }),
    }),
    defineTool({
      name: "tags_list",
      description: "Get a list of subscription resource tags.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/tagNames",
      operationId: "Tags_List",
      schema: subKeySchema,
      call: (p): Promise<TagsListResult> => client.listTags(p.subscriptionId),
    }),
    defineTool({
      name: "tags_delete",
      description: "Delete a subscription resource tag.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_Delete",
      schema: tagKeySchema,
      call: async (p): Promise<null> => {
        await client.deleteTag(p.subscriptionId, p.tagName);
        return null;
      },
    }),
    defineTool({
      name: "tags_create_or_update",
      description: "Create a subscription resource tag.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_CreateOrUpdate",
      schema: tagKeySchema,
      call: (p): Promise<TagDetails> => client.createOrUpdateTag(p.subscriptionId, p.tagName),
    }),
    defineTool({
      name: "tags_delete_value",
      description: "Delete a subscription resource tag value.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_DeleteValue",
      schema: tagValueKeySchema,
      call: async (p): Promise<null> => {
        await client.deleteTagValue(p.subscriptionId, p.tagName, p.tagValue);
        return null;
      },
    }),
    defineTool({
      name: "tags_create_or_update_value",
      description: "Create a subscription resource tag value.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_CreateOrUpdateValue",
      schema: tagValueKeySchema,
      call: (p): Promise<TagValue> => client.createOrUpdateTagValue(p.subscriptionId, p.tagName, p.tagValue),
    }),
    defineTool({
      name: "policy_assignments_delete_by_id",
      description: "Delete a policy assignment by ID.",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      schema: paIdSchema,
      call: (p): Promise<PolicyAssignment> => client.deletePolicyAssignmentById(p.policyAssignmentId),
    }),
    defineTool({
      name: "policy_assignments_get_by_id",
      description: "Get a single policy assignment by ID.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      schema: paIdSchema,
      call: (p): Promise<PolicyAssignment> => client.getPolicyAssignmentById(p.policyAssignmentId),
    }),
    defineTool({
      name: "policy_assignments_create_by_id",
      description: "Create a policy assignment by ID.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      schema: paIdBodySchema,
      call: (p): Promise<PolicyAssignment> =>
        client.createPolicyAssignmentById(p.policyAssignmentId, p.body as unknown as PolicyAssignment),
    }),
    defineTool({
      name: "policy_assignments_list_for_scope",
      description: "Gets policy assignments of the scope.",
      method: "GET",
      path: PA,
      operationId: "PolicyAssignments_ListForScope",
      schema: scopeFilterSchema,
      call: (p): Promise<PolicyAssignmentListResult> =>
        client.listPolicyAssignmentsForScope(p.scope, { filter: p.filter }),
    }),
    defineTool({
      name: "policy_assignments_delete",
      description: "Delete a policy assignment.",
      method: "DELETE",
      path: `${PA}/{policyAssignmentName}`,
      operationId: "PolicyAssignments_Delete",
      schema: paKeySchema,
      call: (p): Promise<PolicyAssignment> =>
        client.deletePolicyAssignment(p.scope, p.policyAssignmentName),
    }),
    defineTool({
      name: "policy_assignments_get",
      description: "Get a single policy assignment.",
      method: "GET",
      path: `${PA}/{policyAssignmentName}`,
      operationId: "PolicyAssignments_Get",
      schema: paKeySchema,
      call: (p): Promise<PolicyAssignment> => client.getPolicyAssignment(p.scope, p.policyAssignmentName),
    }),
    defineTool({
      name: "policy_assignments_create",
      description: "Create a policy assignment.",
      method: "PUT",
      path: `${PA}/{policyAssignmentName}`,
      operationId: "PolicyAssignments_Create",
      schema: paBodySchema,
      call: (p): Promise<PolicyAssignment> =>
        client.createPolicyAssignment(
          p.scope,
          p.policyAssignmentName,
          p.body as unknown as PolicyAssignment
        ),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourcesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourcesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourcesClient());
