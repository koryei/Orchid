/**
 * MCP server surface of the Azure Resource Management SDK: one Zod-validated
 * tool per OpenAPI operation, generated from the tool table below. The schema
 * builder, the effect envelope and the handler live in `@factory/core`.
 */
import {
  buildTools,
  bodyKeysFor,
  parseMcpRows,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/mcp";
import { ResourceManagementClient } from "./client.js";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/types";

export { type McpTool } from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/mcp";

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

const ROWS = parseMcpRows(TABLE);
const BODY_KEYS = bodyKeysFor(ROWS);

/** Builds every MCP tool over a fresh client. */
export function createTools(options: ClientOptions = {}): McpTool[] {
  return buildTools(ROWS, BODY_KEYS, new ResourceManagementClient(options));
}

/** The MCP tool catalogue with default client options. */
export const MCP_TOOLS: readonly McpTool[] = createTools();

/** Looks one tool up by name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
