import { z } from "zod";
import {
  ResourceManagementClient,
  type ClientOptions,
  type Deployment,
  type ExportTemplateRequest,
  type GenericResource,
  type ResourceGroup,
  type ResourceGroupPatchable,
  type ResourcesMoveInfo,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const deploymentName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the deployment. The name is case insensitive.");
const resourceProviderNamespace = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePath = z.string().min(1).describe("The parent resource identity.");
const resourceType = z.string().min(1).describe("The resource type.");
const resourceName = z.string().min(1).describe("The name of the resource.");
const operationId = z.string().min(1).describe("The ID of the operation to get.");
const resourceId = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the resource, including the resource name and resource type. Use the format /subscriptions/{guid}/resourceGroups/{group}/{namespace}/{type}/{name}."
  );
const tagName = z.string().min(1).describe("The name of the tag.");
const tagValue = z.string().min(1).describe("The value of the tag.");
const top = z.number().int().positive().optional().describe("The number of results to return.");
const expand = z.string().optional().describe("The $expand query parameter.");
const filter = z.string().optional().describe("The filter to apply on the operation.");
const template = z.record(z.string(), z.unknown()).describe("The template provided to calculate hash.");

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
  })
  .strict();

const planSchema = z
  .object({
    name: z.string().optional(),
    product: z.string().optional(),
    promotionCode: z.string().optional(),
    publisher: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional(),
    family: z.string().optional(),
    model: z.string().optional(),
    name: z.string().optional(),
    size: z.string().optional(),
    tier: z.string().optional(),
  })
  .strict();

const genericResourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    identity: identitySchema.optional(),
    kind: z.string().optional(),
    managedBy: z.string().optional(),
    plan: planSchema.optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const resourceGroupPropertiesSchema = z.object({ provisioningState: z.string().optional() }).strict();

const resourceGroupSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The location of the resource group."),
    managedBy: z.string().optional(),
    properties: resourceGroupPropertiesSchema.optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const resourceGroupPatchableSchema = z
  .object({
    managedBy: z.string().optional(),
    name: z.string().optional(),
    properties: resourceGroupPropertiesSchema.optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const resourcesMoveInfoSchema = z
  .object({
    resources: z.array(z.string()).optional().describe("The IDs of the resources."),
    targetResourceGroup: z.string().optional().describe("The target resource group."),
  })
  .strict();

const exportTemplateRequestSchema = z
  .object({
    options: z.string().optional().describe("The export template options."),
    resources: z
      .array(z.string())
      .optional()
      .describe("The IDs of the resources to filter the export by. Supply ['*'] to export all resources."),
  })
  .strict();

const parametersLinkSchema = z.object({ contentVersion: z.string().optional(), uri: z.string().min(1) }).strict();
const templateLinkSchema = z.object({ contentVersion: z.string().optional(), uri: z.string().min(1) }).strict();
const onErrorDeploymentSchema = z
  .object({
    deploymentName: z.string().optional(),
    type: z.enum(["LastSuccessful", "SpecificDeployment"]).optional(),
  })
  .strict();

const deploymentSchema = z
  .object({
    properties: z
      .object({
        debugSetting: z.object({ detailLevel: z.string().optional() }).strict().optional(),
        mode: z.enum(["Incremental", "Complete"]),
        onErrorDeployment: onErrorDeploymentSchema.optional(),
        parameters: z.record(z.string(), z.unknown()).optional(),
        parametersLink: parametersLinkSchema.optional(),
        template: z.record(z.string(), z.unknown()).optional(),
        templateLink: templateLinkSchema.optional(),
      })
      .strict(),
  })
  .strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function tool(spec: McpTool): McpTool {
  return spec;
}

const subscriptionScope = z.object({ subscriptionId }).strict();
const resourceGroupScope = z.object({ subscriptionId, resourceGroupName }).strict();
const deploymentScope = z.object({ subscriptionId, resourceGroupName, deploymentName }).strict();
const resourceScope = z
  .object({
    subscriptionId,
    resourceGroupName,
    resourceProviderNamespace,
    parentResourcePath,
    resourceType,
    resourceName,
  })
  .strict();

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new ResourceManagementClient(options);
  return [
    tool({
      name: "resources_calculate_template_hash",
      description: "Calculate the hash of the given template.",
      method: "POST",
      path: "/providers/Microsoft.Resources/calculateTemplateHash",
      operationId: "Deployments_CalculateTemplateHash",
      inputSchema: z.object({ template }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ template }).strict().parse(input);
        return client.calculateTemplateHash(parsed.template);
      },
    }),
    tool({
      name: "providers_list",
      description: "Gets all resource providers for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers",
      operationId: "Providers_List",
      inputSchema: z.object({ subscriptionId, top, expand }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, top, expand }).strict().parse(input);
        return client.listProviders(parsed);
      },
    }),
    tool({
      name: "providers_get",
      description: "Gets the specified resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}",
      operationId: "Providers_Get",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace, expand }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceProviderNamespace, expand }).strict().parse(input);
        return client.getProvider(parsed);
      },
    }),
    tool({
      name: "providers_register",
      description: "Registers a subscription with a resource provider.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
      operationId: "Providers_Register",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceProviderNamespace }).strict().parse(input);
        return client.registerProvider(parsed);
      },
    }),
    tool({
      name: "providers_unregister",
      description: "Unregisters a subscription from a resource provider.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
      operationId: "Providers_Unregister",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceProviderNamespace }).strict().parse(input);
        return client.unregisterProvider(parsed);
      },
    }),
    tool({
      name: "resources_list_by_resource_group",
      description: "Get all the resources for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
      operationId: "Resources_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, filter, expand, top }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceGroupName, filter, expand, top }).strict().parse(input);
        return client.listResourcesByResourceGroup(parsed);
      },
    }),
    tool({
      name: "resources_move_resources",
      description: "Moves resources from one resource group to another resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
      operationId: "Resources_MoveResources",
      inputSchema: z
        .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, body: resourcesMoveInfoSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, body: resourcesMoveInfoSchema })
          .strict();
        const parsed = schema.parse(input);
        await client.moveResources({
          subscriptionId: parsed.subscriptionId,
          sourceResourceGroupName: parsed.sourceResourceGroupName,
          body: parsed.body as ResourcesMoveInfo,
        });
        return { accepted: true };
      },
    }),
    tool({
      name: "resources_validate_move_resources",
      description: "Validates whether resources can be moved from one resource group to another resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources",
      operationId: "Resources_ValidateMoveResources",
      inputSchema: z
        .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, body: resourcesMoveInfoSchema })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, body: resourcesMoveInfoSchema })
          .strict();
        const parsed = schema.parse(input);
        await client.validateMoveResources({
          subscriptionId: parsed.subscriptionId,
          sourceResourceGroupName: parsed.sourceResourceGroupName,
          body: parsed.body as ResourcesMoveInfo,
        });
        return { validated: true };
      },
    }),
    tool({
      name: "resource_groups_list",
      description: "Gets all the resource groups for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups",
      operationId: "ResourceGroups_List",
      inputSchema: z.object({ subscriptionId, filter, top }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, filter, top }).strict().parse(input);
        return client.listResourceGroups(parsed);
      },
    }),
    tool({
      name: "resource_groups_delete",
      description: "Deletes a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Delete",
      inputSchema: resourceGroupScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceGroupScope.parse(input);
        await client.deleteResourceGroup(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "resource_groups_get",
      description: "Gets a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Get",
      inputSchema: resourceGroupScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceGroupScope.parse(input);
        return client.getResourceGroup(parsed);
      },
    }),
    tool({
      name: "resource_groups_check_existence",
      description: "Checks whether a resource group exists.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CheckExistence",
      inputSchema: resourceGroupScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceGroupScope.parse(input);
        return { exists: await client.checkResourceGroupExistence(parsed) };
      },
    }),
    tool({
      name: "resource_groups_update",
      description: "Updates a resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Update",
      inputSchema: z.object({ subscriptionId, resourceGroupName, body: resourceGroupPatchableSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({ subscriptionId, resourceGroupName, body: resourceGroupPatchableSchema })
          .strict();
        const parsed = schema.parse(input);
        return client.updateResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          body: parsed.body as ResourceGroupPatchable,
        });
      },
    }),
    tool({
      name: "resource_groups_create_or_update",
      description: "Creates or updates a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, body: resourceGroupSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z.object({ subscriptionId, resourceGroupName, body: resourceGroupSchema }).strict();
        const parsed = schema.parse(input);
        return client.createOrUpdateResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          body: parsed.body as ResourceGroup,
        });
      },
    }),
    tool({
      name: "deployment_operations_list",
      description: "Gets all deployments operations for a deployment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
      operationId: "DeploymentOperations_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, top }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceGroupName, deploymentName, top }).strict().parse(input);
        return client.listDeploymentOperations(parsed);
      },
    }),
    tool({
      name: "deployment_operations_get",
      description: "Gets a deployments operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
      operationId: "DeploymentOperations_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, operationId }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceGroupName, deploymentName, operationId }).strict().parse(input);
        return client.getDeploymentOperation(parsed);
      },
    }),
    tool({
      name: "resource_groups_export_template",
      description: "Captures the specified resource group as a template.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate",
      operationId: "ResourceGroups_ExportTemplate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, body: exportTemplateRequestSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z.object({ subscriptionId, resourceGroupName, body: exportTemplateRequestSchema }).strict();
        const parsed = schema.parse(input);
        return client.exportResourceGroupTemplate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          body: parsed.body as ExportTemplateRequest,
        });
      },
    }),
    tool({
      name: "deployments_list_by_resource_group",
      description: "Get all the deployments for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
      operationId: "Deployments_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, filter, top }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, resourceGroupName, filter, top }).strict().parse(input);
        return client.listDeploymentsByResourceGroup(parsed);
      },
    }),
    tool({
      name: "deployments_delete",
      description: "Deletes a deployment from the deployment history.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_Delete",
      inputSchema: deploymentScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = deploymentScope.parse(input);
        await client.deleteDeployment(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "deployments_get",
      description: "Gets a deployment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_Get",
      inputSchema: deploymentScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = deploymentScope.parse(input);
        return client.getDeployment(parsed);
      },
    }),
    tool({
      name: "deployments_check_existence",
      description: "Checks whether the deployment exists.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CheckExistence",
      inputSchema: deploymentScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = deploymentScope.parse(input);
        return { exists: await client.checkDeploymentExistence(parsed) };
      },
    }),
    tool({
      name: "deployments_create_or_update",
      description: "Deploys resources to a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, body: deploymentSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({ subscriptionId, resourceGroupName, deploymentName, body: deploymentSchema })
          .strict();
        const parsed = schema.parse(input);
        return client.createOrUpdateDeployment({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          deploymentName: parsed.deploymentName,
          body: parsed.body as Deployment,
        });
      },
    }),
    tool({
      name: "deployments_cancel",
      description: "Cancels a currently running template deployment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
      operationId: "Deployments_Cancel",
      inputSchema: deploymentScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = deploymentScope.parse(input);
        await client.cancelDeployment(parsed);
        return { canceled: true };
      },
    }),
    tool({
      name: "deployments_export_template",
      description: "Exports the template used for specified deployment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
      operationId: "Deployments_ExportTemplate",
      inputSchema: deploymentScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = deploymentScope.parse(input);
        return client.exportDeploymentTemplate(parsed);
      },
    }),
    tool({
      name: "deployments_validate",
      description: "Validates whether the specified template is syntactically correct and will be accepted.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
      operationId: "Deployments_Validate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, body: deploymentSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({ subscriptionId, resourceGroupName, deploymentName, body: deploymentSchema })
          .strict();
        const parsed = schema.parse(input);
        return client.validateDeployment({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          deploymentName: parsed.deploymentName,
          body: parsed.body as Deployment,
        });
      },
    }),
    tool({
      name: "resources_delete",
      description: "Deletes a resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Delete",
      inputSchema: resourceScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceScope.parse(input);
        await client.deleteResource(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "resources_get",
      description: "Gets a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Get",
      inputSchema: resourceScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceScope.parse(input);
        return client.getResource(parsed);
      },
    }),
    tool({
      name: "resources_check_existence",
      description: "Checks whether a resource exists.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_CheckExistence",
      inputSchema: resourceScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = resourceScope.parse(input);
        return { exists: await client.checkResourceExistence(parsed) };
      },
    }),
    tool({
      name: "resources_update",
      description: "Updates a resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Update",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          resourceProviderNamespace,
          parentResourcePath,
          resourceType,
          resourceName,
          body: genericResourceSchema,
        })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({
            subscriptionId,
            resourceGroupName,
            resourceProviderNamespace,
            parentResourcePath,
            resourceType,
            resourceName,
            body: genericResourceSchema,
          })
          .strict();
        const parsed = schema.parse(input);
        return client.updateResource({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          resourceProviderNamespace: parsed.resourceProviderNamespace,
          parentResourcePath: parsed.parentResourcePath,
          resourceType: parsed.resourceType,
          resourceName: parsed.resourceName,
          body: parsed.body as GenericResource,
        });
      },
    }),
    tool({
      name: "resources_create_or_update",
      description: "Creates a resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          resourceProviderNamespace,
          parentResourcePath,
          resourceType,
          resourceName,
          body: genericResourceSchema,
        })
        .strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const schema = z
          .object({
            subscriptionId,
            resourceGroupName,
            resourceProviderNamespace,
            parentResourcePath,
            resourceType,
            resourceName,
            body: genericResourceSchema,
          })
          .strict();
        const parsed = schema.parse(input);
        return client.createOrUpdateResource({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          resourceProviderNamespace: parsed.resourceProviderNamespace,
          parentResourcePath: parsed.parentResourcePath,
          resourceType: parsed.resourceType,
          resourceName: parsed.resourceName,
          body: parsed.body as GenericResource,
        });
      },
    }),
    tool({
      name: "resources_list",
      description: "Get all the resources in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Resources_List",
      inputSchema: z.object({ subscriptionId, filter, expand, top }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, filter, expand, top }).strict().parse(input);
        return client.listResources(parsed);
      },
    }),
    tool({
      name: "tags_list",
      description: "Gets the names and values of all resource tags that are defined in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/tagNames",
      operationId: "Tags_List",
      inputSchema: subscriptionScope,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = subscriptionScope.parse(input);
        return client.listTags(parsed);
      },
    }),
    tool({
      name: "tags_delete",
      description: "Deletes a tag from the subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_Delete",
      inputSchema: z.object({ subscriptionId, tagName }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, tagName }).strict().parse(input);
        await client.deleteTag(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "tags_create_or_update",
      description: "Creates a tag in the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, tagName }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, tagName }).strict().parse(input);
        return client.createOrUpdateTag(parsed);
      },
    }),
    tool({
      name: "tags_delete_value",
      description: "Deletes a tag value.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_DeleteValue",
      inputSchema: z.object({ subscriptionId, tagName, tagValue }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, tagName, tagValue }).strict().parse(input);
        await client.deleteTagValue(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "tags_create_or_update_value",
      description: "Creates a tag value. The name of the tag must already exist.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_CreateOrUpdateValue",
      inputSchema: z.object({ subscriptionId, tagName, tagValue }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ subscriptionId, tagName, tagValue }).strict().parse(input);
        return client.createOrUpdateTagValue(parsed);
      },
    }),
    tool({
      name: "resources_delete_by_id",
      description: "Deletes a resource by ID.",
      method: "DELETE",
      path: "/{resourceId}",
      operationId: "Resources_DeleteById",
      inputSchema: z.object({ resourceId }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ resourceId }).strict().parse(input);
        await client.deleteResourceById(parsed);
        return { deleted: true };
      },
    }),
    tool({
      name: "resources_get_by_id",
      description: "Gets a resource by ID.",
      method: "GET",
      path: "/{resourceId}",
      operationId: "Resources_GetById",
      inputSchema: z.object({ resourceId }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ resourceId }).strict().parse(input);
        return client.getResourceById(parsed);
      },
    }),
    tool({
      name: "resources_check_existence_by_id",
      description: "Checks by ID whether a resource exists.",
      method: "HEAD",
      path: "/{resourceId}",
      operationId: "Resources_CheckExistenceById",
      inputSchema: z.object({ resourceId }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ resourceId }).strict().parse(input);
        return { exists: await client.checkResourceExistenceById(parsed) };
      },
    }),
    tool({
      name: "resources_update_by_id",
      description: "Updates a resource by ID.",
      method: "PATCH",
      path: "/{resourceId}",
      operationId: "Resources_UpdateById",
      inputSchema: z.object({ resourceId, body: genericResourceSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ resourceId, body: genericResourceSchema }).strict().parse(input);
        return client.updateResourceById({ resourceId: parsed.resourceId, body: parsed.body as GenericResource });
      },
    }),
    tool({
      name: "resources_create_or_update_by_id",
      description: "Create a resource by ID.",
      method: "PUT",
      path: "/{resourceId}",
      operationId: "Resources_CreateOrUpdateById",
      inputSchema: z.object({ resourceId, body: genericResourceSchema }).strict(),
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = z.object({ resourceId, body: genericResourceSchema }).strict().parse(input);
        return client.createOrUpdateResourceById({ resourceId: parsed.resourceId, body: parsed.body as GenericResource });
      },
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
