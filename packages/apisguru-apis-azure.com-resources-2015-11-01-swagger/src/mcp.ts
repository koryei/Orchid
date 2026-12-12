/**
 * Semantic MCP server for the Azure Resource Management API.
 *
 * One strict Zod-validated tool per OpenAPI operation, each bound to a real
 * {@link ResourcesClient} call. Tool envelopes and dispatch come from
 * `@factory/core/mcp`, so this file is only the operation table.
 */
import { z } from "zod";
import { buildMcpServer, errorResult, textResult, type McpServer, type McpTool, type McpToolResult } from "@factory/core/mcp";
import type { Deployment, GenericResource, PolicyAssignment, PolicyDefinition, ResourceGroup, ResourcesMoveInfo } from "@factory/core";
import { ResourcesClient } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/mcp";

const SERVER_NAME = "apisguru-apis-azure.com-resources-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const F = {
  subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group (case insensitive)."),
  sourceResourceGroupName: z.string().min(1).describe("The name of the source resource group."),
  resourceProviderNamespace: z.string().min(1).describe("Namespace of the resource provider."),
  parentResourcePath: z.string().min(1).describe("The parent resource identity."),
  resourceType: z.string().min(1).describe("The resource type of the resource."),
  resourceName: z.string().min(1).describe("The name of the resource."),
  deploymentName: z.string().min(1).describe("The name of the deployment."),
  operationId: z.string().min(1).describe("The ID of the deployment operation."),
  tagName: z.string().min(1).describe("The name of the tag."),
  tagValue: z.string().min(1).describe("The value of the tag."),
  policyDefinitionName: z.string().min(1).describe("The name of the policy definition."),
  policyAssignmentName: z.string().min(1).describe("The name of the policy assignment."),
  policyAssignmentId: z.string().min(1).describe("The fully qualified ID of the policy assignment."),
  scope: z.string().min(1).describe("The scope, such as /subscriptions/{id}."),
  filter: z.string().optional().describe("OData filter applied to the operation."),
  top: z.number().int().optional().describe("Maximum number of results to return."),
  template: z.record(z.unknown()).describe("The template provided to calculate hash."),
  body: z.record(z.unknown()).describe("The request payload of the operation."),
};

type Field = keyof typeof F;
type Shape = Record<string, z.ZodTypeAny>;

const schema = (...names: readonly Field[]): z.ZodObject<Shape> =>
  z.object(Object.fromEntries(names.map((name) => [name, F[name]])) as Shape).strict();

const str = (input: Record<string, unknown>, key: string): string => String(input[key]);
const optStr = (input: Record<string, unknown>, key: string): string | undefined => {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
};
const optNum = (input: Record<string, unknown>, key: string): number | undefined => {
  const value = input[key];
  return typeof value === "number" ? value : undefined;
};
const payload = (input: Record<string, unknown>, key: string): Record<string, unknown> => {
  const value = input[key];
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
};
const done = async (action: Promise<void>): Promise<null> => {
  await action;
  return null;
};

interface Row {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodObject<Shape>;
  readonly run: (client: ResourcesClient, input: Record<string, unknown>) => Promise<unknown>;
}

const row = (
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodObject<Shape>,
  run: Row["run"]
): Row => ({ name, description, method, path, operationId, schema: inputSchema, run });

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const RG_CASED = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEP = `${RG}/providers/Microsoft.Resources/deployments`;
const RES = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;
const PA = "/providers/Microsoft.Authorization/policyAssignments";
const PDEF = `${SUB}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`;
const TAG = `${SUB}/tagNames/{tagName}`;
const TAG_VALUE = `${TAG}/tagValues/{tagValue}`;
const PA_ID = "/{policyAssignmentId}";
const SCOPE_PA = "/{scope}/providers/Microsoft.Authorization/policyAssignments";
const SCOPE_PA_NAME = `${SCOPE_PA}/{policyAssignmentName}`;
const RES_PA = `${RES}providers/Microsoft.Authorization/policyAssignments`;

/** Every tool of the catalogue, in SDK endpoint order (100% OpenAPI parity). */
const ROWS: readonly Row[] = [
  row("deployments_calculate_template_hash", "Calculate the hash of the given template.", "POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash", schema("template"), (c, p) => c.calculateTemplateHash(payload(p, "template"))),
  row("resource_provider_operation_details_list", "Gets a list of resource provider operations.", "GET", "/providers/{resourceProviderNamespace}/operations", "ResourceProviderOperationDetails_List", schema("resourceProviderNamespace"), (c, p) => c.listResourceProviderOperations(str(p, "resourceProviderNamespace"))),
  row("providers_list", "Gets a list of resource providers for a subscription.", "GET", `${SUB}/providers`, "Providers_List", schema("subscriptionId", "top"), (c, p) => c.listProviders(str(p, "subscriptionId"), { top: optNum(p, "top") })),
  row("policy_assignments_list", "Gets policy assignments of the subscription.", "GET", `${SUB}${PA}`, "PolicyAssignments_List", schema("subscriptionId", "filter"), (c, p) => c.listPolicyAssignments(str(p, "subscriptionId"), { filter: optStr(p, "filter") })),
  row("policy_definitions_delete", "Deletes a policy definition.", "DELETE", PDEF, "PolicyDefinitions_Delete", schema("subscriptionId", "policyDefinitionName"), (c, p) => done(c.deletePolicyDefinition(str(p, "subscriptionId"), str(p, "policyDefinitionName")))),
  row("policy_definitions_get", "Gets a policy definition.", "GET", PDEF, "PolicyDefinitions_Get", schema("subscriptionId", "policyDefinitionName"), (c, p) => c.getPolicyDefinition(str(p, "subscriptionId"), str(p, "policyDefinitionName"))),
  row("policy_definitions_create_or_update", "Create or update a policy definition.", "PUT", PDEF, "PolicyDefinitions_CreateOrUpdate", schema("subscriptionId", "policyDefinitionName", "body"), (c, p) => c.createOrUpdatePolicyDefinition(str(p, "subscriptionId"), str(p, "policyDefinitionName"), payload(p, "body") as unknown as PolicyDefinition)),
  row("providers_get", "Gets a resource provider.", "GET", `${SUB}/providers/{resourceProviderNamespace}`, "Providers_Get", schema("subscriptionId", "resourceProviderNamespace"), (c, p) => c.getProvider(str(p, "subscriptionId"), str(p, "resourceProviderNamespace"))),
  row("providers_register", "Registers provider to be used with a subscription.", "POST", `${SUB}/providers/{resourceProviderNamespace}/register`, "Providers_Register", schema("subscriptionId", "resourceProviderNamespace"), (c, p) => c.registerProvider(str(p, "subscriptionId"), str(p, "resourceProviderNamespace"))),
  row("providers_unregister", "Unregisters provider from a subscription.", "POST", `${SUB}/providers/{resourceProviderNamespace}/unregister`, "Providers_Unregister", schema("subscriptionId", "resourceProviderNamespace"), (c, p) => c.unregisterProvider(str(p, "subscriptionId"), str(p, "resourceProviderNamespace"))),
  row("policy_assignments_list_for_resource_group", "Gets policy assignments of the resource group.", "GET", `${RG_CASED}${PA}`, "PolicyAssignments_ListForResourceGroup", schema("subscriptionId", "resourceGroupName", "filter"), (c, p) => c.listPolicyAssignmentsForResourceGroup(str(p, "subscriptionId"), str(p, "resourceGroupName"), { filter: optStr(p, "filter") })),
  row("resource_groups_list_resources", "Get all of the resources under a resource group.", "GET", `${RG_CASED}/resources`, "ResourceGroups_ListResources", schema("subscriptionId", "resourceGroupName", "filter", "top"), (c, p) => c.listResourceGroupResources(str(p, "subscriptionId"), str(p, "resourceGroupName"), { filter: optStr(p, "filter"), top: optNum(p, "top") })),
  row("resources_move_resources", "Begin moving resources to the target resource group.", "POST", `${SUB}/resourceGroups/{sourceResourceGroupName}/moveResources`, "Resources_MoveResources", schema("subscriptionId", "sourceResourceGroupName", "body"), (c, p) => done(c.moveResources(str(p, "subscriptionId"), str(p, "sourceResourceGroupName"), payload(p, "body") as unknown as ResourcesMoveInfo))),
  row("resource_groups_list", "Gets a collection of resource groups.", "GET", `${SUB}/resourcegroups`, "ResourceGroups_List", schema("subscriptionId", "filter", "top"), (c, p) => c.listResourceGroups(str(p, "subscriptionId"), { filter: optStr(p, "filter"), top: optNum(p, "top") })),
  row("resource_groups_delete", "Begin deleting a resource group.", "DELETE", RG, "ResourceGroups_Delete", schema("subscriptionId", "resourceGroupName"), (c, p) => done(c.deleteResourceGroup(str(p, "subscriptionId"), str(p, "resourceGroupName")))),
  row("resource_groups_get", "Get a resource group.", "GET", RG, "ResourceGroups_Get", schema("subscriptionId", "resourceGroupName"), (c, p) => c.getResourceGroup(str(p, "subscriptionId"), str(p, "resourceGroupName"))),
  row("resource_groups_check_existence", "Checks whether a resource group exists.", "HEAD", RG, "ResourceGroups_CheckExistence", schema("subscriptionId", "resourceGroupName"), async (c, p) => ({ exists: await c.checkResourceGroupExistence(str(p, "subscriptionId"), str(p, "resourceGroupName")) })),
  row("resource_groups_patch", "Updates a resource group.", "PATCH", RG, "ResourceGroups_Patch", schema("subscriptionId", "resourceGroupName", "body"), (c, p) => c.patchResourceGroup(str(p, "subscriptionId"), str(p, "resourceGroupName"), payload(p, "body") as unknown as ResourceGroup)),
  row("resource_groups_create_or_update", "Create a resource group.", "PUT", RG, "ResourceGroups_CreateOrUpdate", schema("subscriptionId", "resourceGroupName", "body"), (c, p) => c.createOrUpdateResourceGroup(str(p, "subscriptionId"), str(p, "resourceGroupName"), payload(p, "body") as unknown as ResourceGroup)),
  row("deployment_operations_list", "Gets a list of deployment operations.", "GET", `${RG}/deployments/{deploymentName}/operations`, "DeploymentOperations_List", schema("subscriptionId", "resourceGroupName", "deploymentName", "top"), (c, p) => c.listDeploymentOperations(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName"), { top: optNum(p, "top") })),
  row("deployment_operations_get", "Gets a deployment operation.", "GET", `${RG}/deployments/{deploymentName}/operations/{operationId}`, "DeploymentOperations_Get", schema("subscriptionId", "resourceGroupName", "deploymentName", "operationId"), (c, p) => c.getDeploymentOperation(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName"), str(p, "operationId"))),
  row("deployments_list", "Get a list of deployments in a resource group.", "GET", `${DEP}/`, "Deployments_List", schema("subscriptionId", "resourceGroupName", "filter", "top"), (c, p) => c.listDeployments(str(p, "subscriptionId"), str(p, "resourceGroupName"), { filter: optStr(p, "filter"), top: optNum(p, "top") })),
  row("deployments_delete", "Begin deleting a deployment.", "DELETE", `${DEP}/{deploymentName}`, "Deployments_Delete", schema("subscriptionId", "resourceGroupName", "deploymentName"), (c, p) => done(c.deleteDeployment(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName")))),
  row("deployments_get", "Get a deployment.", "GET", `${DEP}/{deploymentName}`, "Deployments_Get", schema("subscriptionId", "resourceGroupName", "deploymentName"), (c, p) => c.getDeployment(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName"))),
  row("deployments_check_existence", "Checks whether a deployment exists.", "HEAD", `${DEP}/{deploymentName}`, "Deployments_CheckExistence", schema("subscriptionId", "resourceGroupName", "deploymentName"), async (c, p) => ({ exists: await c.checkDeploymentExistence(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName")) })),
  row("deployments_create_or_update", "Create a named template deployment using a template.", "PUT", `${DEP}/{deploymentName}`, "Deployments_CreateOrUpdate", schema("subscriptionId", "resourceGroupName", "deploymentName", "body"), (c, p) => c.createOrUpdateDeployment(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName"), payload(p, "body") as unknown as Deployment)),
  row("deployments_cancel", "Cancel a currently running template deployment.", "POST", `${DEP}/{deploymentName}/cancel`, "Deployments_Cancel", schema("subscriptionId", "resourceGroupName", "deploymentName"), (c, p) => done(c.cancelDeployment(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName")))),
  row("deployments_validate", "Validate a deployment template.", "POST", `${DEP}/{deploymentName}/validate`, "Deployments_Validate", schema("subscriptionId", "resourceGroupName", "deploymentName", "body"), (c, p) => c.validateDeployment(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "deploymentName"), payload(p, "body") as unknown as Deployment)),
  row("resources_delete", "Delete a resource and all of its resources.", "DELETE", RES, "Resources_Delete", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName"), (c, p) => done(c.deleteResource(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName")))),
  row("resources_get", "Returns a resource belonging to a resource group.", "GET", RES, "Resources_Get", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName"), (c, p) => c.getResource(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName"))),
  row("resources_check_existence", "Checks whether a resource exists.", "HEAD", RES, "Resources_CheckExistence", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName"), async (c, p) => ({ exists: await c.checkResourceExistence(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName")) })),
  row("resources_update", "Updates a resource.", "PATCH", RES, "Resources_Update", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName", "body"), (c, p) => c.updateResource(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName"), payload(p, "body") as unknown as GenericResource)),
  row("resources_create_or_update", "Create a resource.", "PUT", RES, "Resources_CreateOrUpdate", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName", "body"), (c, p) => c.createOrUpdateResource(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName"), payload(p, "body") as unknown as GenericResource)),
  row("policy_assignments_list_for_resource", "Gets policy assignments of the resource.", "GET", RES_PA, "PolicyAssignments_ListForResource", schema("subscriptionId", "resourceGroupName", "resourceProviderNamespace", "parentResourcePath", "resourceType", "resourceName", "filter"), (c, p) => c.listPolicyAssignmentsForResource(str(p, "subscriptionId"), str(p, "resourceGroupName"), str(p, "resourceProviderNamespace"), str(p, "parentResourcePath"), str(p, "resourceType"), str(p, "resourceName"), { filter: optStr(p, "filter") })),
  row("resources_list", "Get all of the resources under a subscription.", "GET", `${SUB}/resources`, "Resources_List", schema("subscriptionId", "filter", "top"), (c, p) => c.listResources(str(p, "subscriptionId"), { filter: optStr(p, "filter"), top: optNum(p, "top") })),
  row("tags_list", "Get a list of subscription resource tags.", "GET", `${SUB}/tagNames`, "Tags_List", schema("subscriptionId"), (c, p) => c.listTags(str(p, "subscriptionId"))),
  row("tags_delete", "Delete a subscription resource tag.", "DELETE", TAG, "Tags_Delete", schema("subscriptionId", "tagName"), (c, p) => done(c.deleteTag(str(p, "subscriptionId"), str(p, "tagName")))),
  row("tags_create_or_update", "Create a subscription resource tag.", "PUT", TAG, "Tags_CreateOrUpdate", schema("subscriptionId", "tagName"), (c, p) => c.createOrUpdateTag(str(p, "subscriptionId"), str(p, "tagName"))),
  row("tags_delete_value", "Delete a subscription resource tag value.", "DELETE", TAG_VALUE, "Tags_DeleteValue", schema("subscriptionId", "tagName", "tagValue"), (c, p) => done(c.deleteTagValue(str(p, "subscriptionId"), str(p, "tagName"), str(p, "tagValue")))),
  row("tags_create_or_update_value", "Create a subscription resource tag value.", "PUT", TAG_VALUE, "Tags_CreateOrUpdateValue", schema("subscriptionId", "tagName", "tagValue"), (c, p) => c.createOrUpdateTagValue(str(p, "subscriptionId"), str(p, "tagName"), str(p, "tagValue"))),
  row("policy_assignments_delete_by_id", "Delete a policy assignment by ID.", "DELETE", PA_ID, "PolicyAssignments_DeleteById", schema("policyAssignmentId"), (c, p) => c.deletePolicyAssignmentById(str(p, "policyAssignmentId"))),
  row("policy_assignments_get_by_id", "Get a single policy assignment by ID.", "GET", PA_ID, "PolicyAssignments_GetById", schema("policyAssignmentId"), (c, p) => c.getPolicyAssignmentById(str(p, "policyAssignmentId"))),
  row("policy_assignments_create_by_id", "Create a policy assignment by ID.", "PUT", PA_ID, "PolicyAssignments_CreateById", schema("policyAssignmentId", "body"), (c, p) => c.createPolicyAssignmentById(str(p, "policyAssignmentId"), payload(p, "body") as unknown as PolicyAssignment)),
  row("policy_assignments_list_for_scope", "Gets policy assignments of the scope.", "GET", SCOPE_PA, "PolicyAssignments_ListForScope", schema("scope", "filter"), (c, p) => c.listPolicyAssignmentsForScope(str(p, "scope"), { filter: optStr(p, "filter") })),
  row("policy_assignments_delete", "Delete a policy assignment.", "DELETE", SCOPE_PA_NAME, "PolicyAssignments_Delete", schema("scope", "policyAssignmentName"), (c, p) => c.deletePolicyAssignment(str(p, "scope"), str(p, "policyAssignmentName"))),
  row("policy_assignments_get", "Get a single policy assignment.", "GET", SCOPE_PA_NAME, "PolicyAssignments_Get", schema("scope", "policyAssignmentName"), (c, p) => c.getPolicyAssignment(str(p, "scope"), str(p, "policyAssignmentName"))),
  row("policy_assignments_create", "Create a policy assignment.", "PUT", SCOPE_PA_NAME, "PolicyAssignments_Create", schema("scope", "policyAssignmentName", "body"), (c, p) => c.createPolicyAssignment(str(p, "scope"), str(p, "policyAssignmentName"), payload(p, "body") as unknown as PolicyAssignment)),
];

async function run(entry: Row, client: ResourcesClient, input: unknown): Promise<McpToolResult> {
  const parsed = entry.schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await entry.run(client, parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ResourcesClient): readonly McpTool[] {
  return ROWS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: entry.schema,
    handler: (input: unknown): Promise<McpToolResult> => run(entry, client, input),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ResourcesClient): McpServer {
  return buildMcpServer({ name: SERVER_NAME, version: SERVER_VERSION, tools: createMcpTools(client) });
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ResourcesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ResourcesClient());
