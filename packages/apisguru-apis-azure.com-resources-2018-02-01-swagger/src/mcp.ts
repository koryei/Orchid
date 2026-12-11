import { z } from "zod";
import { ResourceManagementClient, type ClientOptions, type RequestInput } from "./client.js";

/** One row per MCP tool: name, method, path, response effect and request body field. */
const TABLE = `resources_calculate_template_hash POST /providers/Microsoft.Resources/calculateTemplateHash r template
providers_list GET /subscriptions/{subscriptionId}/providers r -
providers_get GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace} r -
providers_register POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register r -
providers_unregister POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister r -
resources_list_by_resource_group GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources r -
resources_move_resources POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources a body
resources_validate_move_resources POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources v body
resource_groups_list GET /subscriptions/{subscriptionId}/resourcegroups r -
resource_groups_delete DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} d -
resource_groups_get GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} r -
resource_groups_check_existence HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} e -
resource_groups_update PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} r body
resource_groups_create_or_update PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} r body
deployment_operations_list GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations r -
deployment_operations_get GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId} r -
resource_groups_export_template POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate r body
deployments_list_by_resource_group GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/ r -
deployments_delete DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} d -
deployments_get GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} r -
deployments_check_existence HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} e -
deployments_create_or_update PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} r body
deployments_cancel POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel c -
deployments_export_template POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate r -
deployments_validate POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate r body
resources_delete DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} d -
resources_get GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} r -
resources_check_existence HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} e -
resources_update PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} r body
resources_create_or_update PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} r body
resources_list GET /subscriptions/{subscriptionId}/resources r -
tags_list GET /subscriptions/{subscriptionId}/tagNames r -
tags_delete DELETE /subscriptions/{subscriptionId}/tagNames/{tagName} d -
tags_create_or_update PUT /subscriptions/{subscriptionId}/tagNames/{tagName} r -
tags_delete_value DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue} d -
tags_create_or_update_value PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue} r -
resources_delete_by_id DELETE /{resourceId} d -
resources_get_by_id GET /{resourceId} r -
resources_check_existence_by_id HEAD /{resourceId} e -
resources_update_by_id PATCH /{resourceId} r body
resources_create_or_update_by_id PUT /{resourceId} r body`;

interface McpRow {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly effect: string;
  readonly bodyKey: string;
}

const ROWS: readonly McpRow[] = TABLE.split("\n").map((line) => {
  const [name, method, path, effect, bodyKey] = line.split(" ") as [string, string, string, string, string];
  return { name, method, path, effect, bodyKey };
});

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
const resourceId = z.string().min(1).describe("The fully qualified ID of the resource.");
const tagName = z.string().min(1).describe("The name of the tag.");
const tagValue = z.string().min(1).describe("The value of the tag.");
const sourceResourceGroupName = z.string().min(1).describe("The name of the resource group to move resources from.");

const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  subscriptionId,
  resourceGroupName,
  deploymentName,
  resourceProviderNamespace,
  parentResourcePath,
  resourceType,
  resourceName,
  operationId,
  resourceId,
  tagName,
  tagValue,
  sourceResourceGroupName,
};

const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  top: z.number().int().positive().optional().describe("The number of results to return."),
  expand: z.string().optional().describe("The $expand query parameter."),
  filter: z.string().optional().describe("The filter to apply on the operation."),
};

const BODY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  template: z.record(z.string(), z.unknown()).describe("The template provided to calculate hash."),
  resourceGroup: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      type: z.string().optional(),
      location: z.string().min(1).describe("The location of the resource group."),
      managedBy: z.string().optional(),
      properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
      tags: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  resourceGroupPatchable: z
    .object({
      managedBy: z.string().optional(),
      name: z.string().optional(),
      properties: z.object({ provisioningState: z.string().optional() }).strict().optional(),
      tags: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
  resourcesMoveInfo: z
    .object({
      resources: z.array(z.string()).optional().describe("The IDs of the resources."),
      targetResourceGroup: z.string().optional().describe("The target resource group."),
    })
    .strict(),
  exportTemplateRequest: z
    .object({
      options: z.string().optional().describe("The export template options."),
      resources: z.array(z.string()).optional().describe("The IDs of the resources to filter the export by."),
    })
    .strict(),
  deployment: z
    .object({
      properties: z
        .object({
          debugSetting: z.object({ detailLevel: z.string().optional() }).strict().optional(),
          mode: z.enum(["Incremental", "Complete"]),
          onErrorDeployment: z
            .object({
              deploymentName: z.string().optional(),
              type: z.enum(["LastSuccessful", "SpecificDeployment"]).optional(),
            })
            .strict()
            .optional(),
          parameters: z.record(z.string(), z.unknown()).optional(),
          parametersLink: z
            .object({ contentVersion: z.string().optional(), uri: z.string().min(1) })
            .strict()
            .optional(),
          template: z.record(z.string(), z.unknown()).optional(),
          templateLink: z.object({ contentVersion: z.string().optional(), uri: z.string().min(1) }).strict().optional(),
        })
        .strict(),
    })
    .strict(),
  genericResource: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      type: z.string().optional(),
      location: z.string().optional(),
      tags: z.record(z.string(), z.string()).optional(),
      identity: z
        .object({
          principalId: z.string().optional(),
          tenantId: z.string().optional(),
          type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
        })
        .strict()
        .optional(),
      kind: z.string().optional(),
      managedBy: z.string().optional(),
      plan: z
        .object({
          name: z.string().optional(),
          product: z.string().optional(),
          promotionCode: z.string().optional(),
          publisher: z.string().optional(),
          version: z.string().optional(),
        })
        .strict()
        .optional(),
      properties: z.record(z.string(), z.unknown()).optional(),
      sku: z
        .object({
          capacity: z.number().int().optional(),
          family: z.string().optional(),
          model: z.string().optional(),
          name: z.string().optional(),
          size: z.string().optional(),
          tier: z.string().optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
};

/** Body schema keyed by tool name; `template` is the only body that is not named `body`. */
const BODY_FOR_TOOL: Record<string, string> = {};
for (const row of ROWS) {
  if (row.bodyKey !== "-") {
    BODY_FOR_TOOL[row.name] = row.bodyKey;
  }
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function schemaFor(row: McpRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const token of row.path.match(/\{([^}]+)\}/g) ?? []) {
    const key = token.slice(1, -1);
    shape[key] = PATH_SCHEMAS[key] ?? z.string().min(1);
  }
  for (const [key, schema] of Object.entries(QUERY_SCHEMAS)) {
    shape[key] = schema;
  }
  const bodyKey = BODY_FOR_TOOL[row.name];
  if (bodyKey) {
    shape[bodyKey] = BODY_SCHEMAS[bodyKey] ?? z.unknown();
  }
  return z.object(shape).strict();
}

function wrap(effect: string, result: unknown): unknown {
  switch (effect) {
    case "e":
      return { exists: result };
    case "d":
      return { deleted: true };
    case "c":
      return { canceled: true };
    case "v":
      return { validated: true };
    case "a":
      return { accepted: true };
    default:
      return result;
  }
}

function build(row: McpRow, client: ResourceManagementClient): McpTool {
  const schema = schemaFor(row);
  return {
    name: row.name,
    description: `Azure Resource Management: ${row.name.replace(/_/g, " ")} (${row.method} ${row.path}).`,
    method: row.method,
    path: row.path,
    operationId: row.name,
    inputSchema: schema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = schema.parse(input) as Record<string, unknown>;
      const payload: Record<string, unknown> = { ...parsed };
      const bodyKey = BODY_FOR_TOOL[row.name];
      if (bodyKey) {
        payload.body = parsed[bodyKey];
      }
      const result = await client.request(row.method, row.path, payload as RequestInput);
      return wrap(row.effect, result);
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new ResourceManagementClient(options);
  return ROWS.map((row) => build(row, client));
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
