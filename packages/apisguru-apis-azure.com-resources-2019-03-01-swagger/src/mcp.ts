import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Resources API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Largest text block echoed back to an MCP client. */
const MAX_TEXT_LENGTH = 4000;
/** Largest accepted string field value. */
const MAX_STRING_LENGTH = 4096;
/** Largest accepted api-version string. */
const MAX_API_VERSION_LENGTH = 32;
/** Keys that can pollute object prototypes when merged. */
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
/** Caps that keep schema validation linear in the payload size. */
const MAX_OBJECT_KEYS = 128;
const MAX_ARRAY_ITEMS = 256;
const MAX_NESTING_DEPTH = 32;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARS_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;

/** Percent-decode at most three times, returning null on malformed input. */
function decodeRounds(value: string): string | null {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** True when a path parameter cannot escape its path segment. */
function isSafePathValue(value: string): boolean {
  if (CONTROL_CHARS_OR_BACKSLASH.test(value)) {
    return false;
  }
  const decoded = decodeRounds(value);
  if (decoded === null || CONTROL_CHARS_OR_BACKSLASH.test(decoded)) {
    return false;
  }
  return decoded.split("/").every((segment) => segment !== "." && segment !== "..");
}

/** True when a value carries no unsafe key, no exotic prototype and stays bounded. */
function isBoundedJson(value: unknown, depth: number): boolean {
  if (depth > MAX_NESTING_DEPTH) {
    return false;
  }
  if (value === null || typeof value !== "object") {
    return true;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      return false;
    }
    return value.every((item) => isBoundedJson(item, depth + 1));
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype) {
    return false;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_OBJECT_KEYS) {
    return false;
  }
  return keys.every((key) => !DANGEROUS_KEYS.has(key) && isBoundedJson(record[key], depth + 1));
}

const bounded = (max: number, min = 0) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");

const pathParam = (label: string, max: number, min = 0) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => isSafePathValue(value), `Unsafe ${label}`);

const jsonObject = z
  .record(z.string(), z.unknown())
  .refine((value) => isBoundedJson(value, 0), "Unsafe or oversized JSON object");

const subscriptionId = pathParam("subscription id", 64)
  .optional()
  .describe("Azure subscription id (defaults to the client subscription)");
const apiVersion = z
  .string()
  .min(1)
  .max(MAX_API_VERSION_LENGTH)
  .regex(/^[A-Za-z0-9.-]+$/, "api-version must contain only letters, digits, dot and dash")
  .optional()
  .describe("api-version override (defaults to 2019-03-01)");
const resourceGroupName = pathParam("resource group name", 90, 1).describe("Resource group name");
const deploymentName = pathParam("deployment name", 64, 1).describe("Deployment name");
const operationId = pathParam("deployment operation id", 128, 1).describe("Deployment operation id");
const tagName = pathParam("tag name", 512, 1).describe("Tag name");
const tagValue = pathParam("tag value", 256, 1).describe("Tag value");
const filter = bounded(1024).optional().describe("OData $filter expression");
const expand = bounded(1024).optional().describe("OData $expand expression");
const top = z
  .number()
  .int()
  .min(0)
  .max(10_000)
  .optional()
  .describe("Maximum number of results to return");
const providerNamespace = pathParam("resource provider namespace", 128, 1).describe(
  "Resource provider namespace"
);
const resourceIdField = pathParam("resource id", MAX_STRING_LENGTH, 1).describe("Fully qualified resource id");

const deploymentSchema = z
  .object({
    location: bounded(256).optional().describe("The location to store the deployment data"),
    properties: jsonObject.describe("Deployment properties (mode, template, parameters, ...)"),
  })
  .strict();

const exportTemplateRequestSchema = z
  .object({
    resources: z
      .array(bounded(MAX_STRING_LENGTH))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("Resource ids to export; ['*'] exports all"),
    options: bounded(256).optional().describe("CSV list of export options"),
  })
  .strict();

const resourcesMoveInfoSchema = z
  .object({
    resources: z
      .array(bounded(MAX_STRING_LENGTH))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("The ids of the resources to move"),
    targetResourceGroup: bounded(MAX_STRING_LENGTH).optional().describe("The target resource group id"),
  })
  .strict();

const tagsRecord = z
  .record(bounded(128), bounded(256))
  .refine((value) => Object.keys(value).length <= MAX_OBJECT_KEYS, "Too many tags")
  .refine(
    (value) => Object.keys(value).every((key) => !DANGEROUS_KEYS.has(key)),
    "Unsafe tag key"
  );

const resourceGroupSchema = z
  .object({
    location: bounded(256, 1).describe("Azure location of the resource group"),
    managedBy: bounded(MAX_STRING_LENGTH).optional().describe("Id of the resource managing this group"),
    tags: tagsRecord.optional().describe("Tags attached to the group"),
    properties: z
      .object({ provisioningState: bounded(64).optional() })
      .strict()
      .optional()
      .describe("Resource group properties"),
  })
  .strict();

const resourceGroupPatchableSchema = resourceGroupSchema.partial();

const genericResourceSchema = z
  .object({
    location: bounded(256).optional().describe("Resource location"),
    tags: tagsRecord.optional().describe("Resource tags"),
    kind: bounded(64).optional().describe("The kind of the resource"),
    managedBy: bounded(MAX_STRING_LENGTH).optional().describe("Id of the resource managing this resource"),
    identity: jsonObject.optional().describe("Managed identity"),
    plan: jsonObject.optional().describe("Marketplace plan"),
    sku: jsonObject.optional().describe("SKU of the resource"),
    properties: jsonObject.optional().describe("Resource properties"),
  })
  .strict();

const nestedResourceFields = {
  resourceGroupName,
  resourceProviderNamespace: providerNamespace,
  parentResourcePath: pathParam("parent resource path", MAX_STRING_LENGTH).describe(
    "Parent resource identity (already URL-encoded path)"
  ),
  resourceType: pathParam("resource type", 512).describe(
    "Resource type, e.g. Microsoft.Network/virtualNetworks"
  ),
  resourceName: pathParam("resource name", 256, 1).describe("Resource name"),
  subscriptionId,
  apiVersion,
};

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.output<Schema>) => Promise<unknown>;
}

/** Strip control characters and clamp a text block to {@link MAX_TEXT_LENGTH}. */
function sanitizeText(text: string): string {
  const withoutControls = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  return withoutControls.length > MAX_TEXT_LENGTH
    ? `${withoutControls.slice(0, MAX_TEXT_LENGTH)}[truncated]`
    : withoutControls;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: sanitizeText(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const redacted = message.replace(/(Bearer\s+)\S+/gi, "$1[redacted]");
  const text = status > 0 ? `${status}: ${redacted}` : redacted;
  return {
    content: [{ type: "text", text: sanitizeText(text) }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (!isBoundedJson(input, 0)) {
    return errorResult(new Error("Rejected unsafe or oversized tool input"));
  }
  let parsed: z.output<Schema>;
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

function tool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "deployments_calculate_template_hash",
      description: "Calculate the hash of the given ARM template (POST /providers/Microsoft.Resources/calculateTemplateHash).",
      method: "POST",
      path: "/providers/Microsoft.Resources/calculateTemplateHash",
      operationId: "Deployments_CalculateTemplateHash",
      inputSchema: z.object({ template: jsonObject, apiVersion }).strict(),
      execute: async (input) => client.deploymentsCalculateTemplateHash(input.template, { apiVersion: input.apiVersion }),
    }),
    tool({
      name: "operations_list",
      description: "List every available Microsoft.Resources REST API operation (GET /providers/Microsoft.Resources/operations).",
      method: "GET",
      path: "/providers/Microsoft.Resources/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion }).strict(),
      execute: async (input) => client.operationsList({ apiVersion: input.apiVersion }),
    }),
    tool({
      name: "providers_list",
      description: "List every resource provider available to a subscription (GET /subscriptions/{subscriptionId}/providers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers",
      operationId: "Providers_List",
      inputSchema: z.object({ subscriptionId, top, expand, apiVersion }).strict(),
      execute: async (input) =>
        client.providersList({ subscriptionId: input.subscriptionId, top: input.top, expand: input.expand, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "deployments_list_at_subscription_scope",
      description: "List all deployments in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/",
      operationId: "Deployments_ListAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, filter, top, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsListAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          filter: input.filter,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_delete_at_subscription_scope",
      description: "Delete a subscription-scoped deployment from history (DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_DeleteAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsDeleteAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_get_at_subscription_scope",
      description: "Get a subscription-scoped deployment (GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_GetAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsGetAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_check_existence_at_subscription_scope",
      description: "Check whether a subscription-scoped deployment exists (HEAD /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CheckExistenceAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsCheckExistenceAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_create_or_update_at_subscription_scope",
      description: "Deploy resources at subscription scope (PUT /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CreateOrUpdateAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, deployment: deploymentSchema, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsCreateOrUpdateAtSubscriptionScope(input.deployment, {
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_cancel_at_subscription_scope",
      description: "Cancel a running subscription-scoped deployment (POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
      operationId: "Deployments_CancelAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsCancelAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_export_template_at_subscription_scope",
      description: "Export the template of a subscription-scoped deployment (POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
      operationId: "Deployments_ExportTemplateAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsExportTemplateAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployment_operations_list_at_subscription_scope",
      description: "List the operations of a subscription-scoped deployment (GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations",
      operationId: "DeploymentOperations_ListAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, top, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentOperationsListAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployment_operations_get_at_subscription_scope",
      description: "Get one operation of a subscription-scoped deployment (GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}",
      operationId: "DeploymentOperations_GetAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, operationId, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentOperationsGetAtSubscriptionScope({
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          operationId: input.operationId,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_validate_at_subscription_scope",
      description: "Validate a template at subscription scope (POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
      operationId: "Deployments_ValidateAtSubscriptionScope",
      inputSchema: z.object({ subscriptionId, deploymentName, deployment: deploymentSchema, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsValidateAtSubscriptionScope(input.deployment, {
          subscriptionId: input.subscriptionId,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "providers_get",
      description: "Get a single resource provider (GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}",
      operationId: "Providers_Get",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace: providerNamespace, expand, apiVersion }).strict(),
      execute: async (input) =>
        client.providersGet({
          subscriptionId: input.subscriptionId,
          resourceProviderNamespace: input.resourceProviderNamespace,
          expand: input.expand,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "providers_register",
      description: "Register a subscription with a resource provider (POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
      operationId: "Providers_Register",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace: providerNamespace, apiVersion }).strict(),
      execute: async (input) =>
        client.providersRegister({
          subscriptionId: input.subscriptionId,
          resourceProviderNamespace: input.resourceProviderNamespace,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "providers_unregister",
      description: "Unregister a subscription from a resource provider (POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
      operationId: "Providers_Unregister",
      inputSchema: z.object({ subscriptionId, resourceProviderNamespace: providerNamespace, apiVersion }).strict(),
      execute: async (input) =>
        client.providersUnregister({
          subscriptionId: input.subscriptionId,
          resourceProviderNamespace: input.resourceProviderNamespace,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resources_list_by_resource_group",
      description: "List all resources inside a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
      operationId: "Resources_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, filter, expand, top, apiVersion }).strict(),
      execute: async (input) =>
        client.resourcesListByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          filter: input.filter,
          expand: input.expand,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resources_move_resources",
      description: "Move resources between resource groups (POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
      operationId: "Resources_MoveResources",
      inputSchema: z
        .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, moveInfo: resourcesMoveInfoSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.resourcesMoveResources(input.moveInfo, {
          subscriptionId: input.subscriptionId,
          sourceResourceGroupName: input.sourceResourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resources_validate_move_resources",
      description: "Validate that resources can be moved between resource groups (POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources",
      operationId: "Resources_ValidateMoveResources",
      inputSchema: z
        .object({ subscriptionId, sourceResourceGroupName: resourceGroupName, moveInfo: resourcesMoveInfoSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.resourcesValidateMoveResources(input.moveInfo, {
          subscriptionId: input.subscriptionId,
          sourceResourceGroupName: input.sourceResourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_list",
      description: "List all resource groups in a subscription (GET /subscriptions/{subscriptionId}/resourcegroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups",
      operationId: "ResourceGroups_List",
      inputSchema: z.object({ subscriptionId, filter, top, apiVersion }).strict(),
      execute: async (input) =>
        client.resourceGroupsList({
          subscriptionId: input.subscriptionId,
          filter: input.filter,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_delete",
      description: "Delete a resource group and all of its resources (DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Delete",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      execute: async (input) =>
        client.resourceGroupsDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_get",
      description: "Get a resource group (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      execute: async (input) =>
        client.resourceGroupsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_check_existence",
      description: "Check whether a resource group exists (HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CheckExistence",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      execute: async (input) =>
        client.resourceGroupsCheckExistence({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_update",
      description: "Patch a resource group (PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_Update",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, resourceGroup: resourceGroupPatchableSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.resourceGroupsUpdate(input.resourceGroup, {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_create_or_update",
      description: "Create or replace a resource group (PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
      operationId: "ResourceGroups_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, resourceGroup: resourceGroupSchema, apiVersion }).strict(),
      execute: async (input) =>
        client.resourceGroupsCreateOrUpdate(input.resourceGroup, {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployment_operations_list",
      description: "List the operations of a resource-group deployment (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
      operationId: "DeploymentOperations_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, top, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentOperationsList({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployment_operations_get",
      description: "Get one operation of a resource-group deployment (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
      operationId: "DeploymentOperations_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, operationId, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentOperationsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          operationId: input.operationId,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resource_groups_export_template",
      description: "Export a resource group as an ARM template (POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate",
      operationId: "ResourceGroups_ExportTemplate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, exportRequest: exportTemplateRequestSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.resourceGroupsExportTemplate(input.exportRequest, {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_list_by_resource_group",
      description: "List the deployments of a resource group (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
      operationId: "Deployments_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, filter, top, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsListByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          filter: input.filter,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_delete",
      description: "Delete a resource-group deployment (DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_Delete",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_get",
      description: "Get a resource-group deployment (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_check_existence",
      description: "Check whether a resource-group deployment exists (HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CheckExistence",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsCheckExistence({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_create_or_update",
      description: "Deploy resources into a resource group (PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      operationId: "Deployments_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, deploymentName, deployment: deploymentSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.deploymentsCreateOrUpdate(input.deployment, {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_cancel",
      description: "Cancel a running resource-group deployment (POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
      operationId: "Deployments_Cancel",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsCancel({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_export_template",
      description: "Export the template of a resource-group deployment (POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate",
      operationId: "Deployments_ExportTemplate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, deploymentName, apiVersion }).strict(),
      execute: async (input) =>
        client.deploymentsExportTemplate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "deployments_validate",
      description: "Validate a template in a resource group (POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
      operationId: "Deployments_Validate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, deploymentName, deployment: deploymentSchema, apiVersion })
        .strict(),
      execute: async (input) =>
        client.deploymentsValidate(input.deployment, {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          deploymentName: input.deploymentName,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resources_delete",
      description: "Delete a nested resource (DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Delete",
      inputSchema: z.object(nestedResourceFields).strict(),
      execute: async (input) => client.resourcesDelete(input),
    }),
    tool({
      name: "resources_get",
      description: "Get a nested resource (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Get",
      inputSchema: z.object(nestedResourceFields).strict(),
      execute: async (input) => client.resourcesGet(input),
    }),
    tool({
      name: "resources_check_existence",
      description: "Check whether a nested resource exists (HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_CheckExistence",
      inputSchema: z.object(nestedResourceFields).strict(),
      execute: async (input) => client.resourcesCheckExistence(input),
    }),
    tool({
      name: "resources_update",
      description: "Update a nested resource (PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_Update",
      inputSchema: z.object({ ...nestedResourceFields, resource: genericResourceSchema }).strict(),
      execute: async (input) => client.resourcesUpdate(input.resource, input),
    }),
    tool({
      name: "resources_create_or_update",
      description: "Create or update a nested resource (PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      operationId: "Resources_CreateOrUpdate",
      inputSchema: z.object({ ...nestedResourceFields, resource: genericResourceSchema }).strict(),
      execute: async (input) => client.resourcesCreateOrUpdate(input.resource, input),
    }),
    tool({
      name: "resources_list",
      description: "List all resources in a subscription (GET /subscriptions/{subscriptionId}/resources).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Resources_List",
      inputSchema: z.object({ subscriptionId, filter, expand, top, apiVersion }).strict(),
      execute: async (input) =>
        client.resourcesList({
          subscriptionId: input.subscriptionId,
          filter: input.filter,
          expand: input.expand,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "tags_list",
      description: "List subscription tag names and values (GET /subscriptions/{subscriptionId}/tagNames).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/tagNames",
      operationId: "Tags_List",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      execute: async (input) => client.tagsList({ subscriptionId: input.subscriptionId, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "tags_delete",
      description: "Delete a subscription tag (DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_Delete",
      inputSchema: z.object({ subscriptionId, tagName, apiVersion }).strict(),
      execute: async (input) =>
        client.tagsDelete({ subscriptionId: input.subscriptionId, tagName: input.tagName, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "tags_create_or_update",
      description: "Create a subscription tag (PUT /subscriptions/{subscriptionId}/tagNames/{tagName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
      operationId: "Tags_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, tagName, apiVersion }).strict(),
      execute: async (input) =>
        client.tagsCreateOrUpdate({ subscriptionId: input.subscriptionId, tagName: input.tagName, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "tags_delete_value",
      description: "Delete a tag value (DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_DeleteValue",
      inputSchema: z.object({ subscriptionId, tagName, tagValue, apiVersion }).strict(),
      execute: async (input) =>
        client.tagsDeleteValue({
          subscriptionId: input.subscriptionId,
          tagName: input.tagName,
          tagValue: input.tagValue,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "tags_create_or_update_value",
      description: "Create a tag value (PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
      operationId: "Tags_CreateOrUpdateValue",
      inputSchema: z.object({ subscriptionId, tagName, tagValue, apiVersion }).strict(),
      execute: async (input) =>
        client.tagsCreateOrUpdateValue({
          subscriptionId: input.subscriptionId,
          tagName: input.tagName,
          tagValue: input.tagValue,
          apiVersion: input.apiVersion,
        }),
    }),
    tool({
      name: "resources_delete_by_id",
      description: "Delete a resource by its fully qualified id (DELETE /{resourceId}).",
      method: "DELETE",
      path: "/{resourceId}",
      operationId: "Resources_DeleteById",
      inputSchema: z.object({ resourceId: resourceIdField, apiVersion }).strict(),
      execute: async (input) => client.resourcesDeleteById({ resourceId: input.resourceId, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "resources_get_by_id",
      description: "Get a resource by its fully qualified id (GET /{resourceId}).",
      method: "GET",
      path: "/{resourceId}",
      operationId: "Resources_GetById",
      inputSchema: z.object({ resourceId: resourceIdField, apiVersion }).strict(),
      execute: async (input) => client.resourcesGetById({ resourceId: input.resourceId, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "resources_check_existence_by_id",
      description: "Check whether a resource exists by id (HEAD /{resourceId}).",
      method: "HEAD",
      path: "/{resourceId}",
      operationId: "Resources_CheckExistenceById",
      inputSchema: z.object({ resourceId: resourceIdField, apiVersion }).strict(),
      execute: async (input) => client.resourcesCheckExistenceById({ resourceId: input.resourceId, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "resources_update_by_id",
      description: "Update a resource by its fully qualified id (PATCH /{resourceId}).",
      method: "PATCH",
      path: "/{resourceId}",
      operationId: "Resources_UpdateById",
      inputSchema: z.object({ resourceId: resourceIdField, resource: genericResourceSchema, apiVersion }).strict(),
      execute: async (input) =>
        client.resourcesUpdateById(input.resource, { resourceId: input.resourceId, apiVersion: input.apiVersion }),
    }),
    tool({
      name: "resources_create_or_update_by_id",
      description: "Create or update a resource by its fully qualified id (PUT /{resourceId}).",
      method: "PUT",
      path: "/{resourceId}",
      operationId: "Resources_CreateOrUpdateById",
      inputSchema: z.object({ resourceId: resourceIdField, resource: genericResourceSchema, apiVersion }).strict(),
      execute: async (input) =>
        client.resourcesCreateOrUpdateById(input.resource, { resourceId: input.resourceId, apiVersion: input.apiVersion }),
    }),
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };

/** Schema-level payload caps enforced before a handler runs. */
export const PAYLOAD_LIMITS = {
  maxTextLength: MAX_TEXT_LENGTH,
  maxStringLength: MAX_STRING_LENGTH,
  maxObjectKeys: MAX_OBJECT_KEYS,
  maxArrayItems: MAX_ARRAY_ITEMS,
  maxNestingDepth: MAX_NESTING_DEPTH,
} as const;

/** True when a value carries no unsafe key, no exotic prototype and stays bounded. */
export function isBoundedJsonValue(value: unknown): boolean {
  return isBoundedJson(value, 0);
}
