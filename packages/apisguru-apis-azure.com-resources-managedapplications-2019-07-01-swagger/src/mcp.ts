import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationDefinition,
  type ApplicationDefinitionListResult,
  type ApplicationDefinitionProperties,
  type ApplicationListResult,
  type ApplicationPatchable,
  type ApplicationProperties,
  type ApplicationPropertiesPatchable,
  type JitRequestDefinition,
  type JitRequestDefinitionListResult,
  type JitRequestPatchable,
  type JitRequestProperties,
  type OperationListResult,
} from "./client";
import { assertSafePayload, containsTraversal, hasControlChars, isUnsafeKey, redactSecrets } from "./guards";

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

/** Semantic MCP server exposing every operation of the Managed Applications RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-managedapplications-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Solutions/operations";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const APPLICATIONS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/applications`;
const APPLICATION_DEFINITIONS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/applicationDefinitions`;
const JIT_REQUESTS = `${RESOURCE_GROUP}/providers/Microsoft.Solutions/jitRequests`;

const MAX_BODY_LENGTH = 65_536;
const MAX_JSON_DEPTH = 24;
const MAX_JSON_NODES = 2048;
const RAW_INPUT_LIMITS = { maxDepth: MAX_JSON_DEPTH, maxNodes: MAX_JSON_NODES };

/**
 * Scan raw tool input once, before Zod, so prototype-polluting keys and
 * pathological nesting are rejected in linear time without deep recursion.
 */
export function assertSafeToolInput(input: unknown): void {
  assertSafePayload(input, RAW_INPUT_LIMITS);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "api-version must look like 2019-07-01")
  .optional()
  .describe("The API version to use for this operation, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .refine((value) => !hasControlChars(value) && !containsTraversal(value), "invalid subscriptionId")
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/, "resource group names allow letters, digits, '.', '_', '(' and ')'")
  .describe("The name of the resource group. The name is case insensitive");

const applicationDefinitionNameSchema = z
  .string()
  .min(3)
  .max(64)
  .refine((value) => !hasControlChars(value) && !containsTraversal(value), "invalid applicationDefinitionName")
  .describe("The name of the managed application definition");

const applicationNameSchema = z
  .string()
  .min(3)
  .max(64)
  .refine((value) => !hasControlChars(value) && !containsTraversal(value), "invalid applicationName")
  .describe("The name of the managed application");

const jitRequestNameSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !hasControlChars(value) && !containsTraversal(value), "invalid jitRequestName")
  .describe("The name of the JIT request");

const applicationIdSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine((value) => !hasControlChars(value) && !containsTraversal(value), "invalid applicationId")
  .describe(
    "The fully qualified ID of the managed application, e.g. /subscriptions/{guid}/resourceGroups/{resource-group-name}/Microsoft.Solutions/applications/{application-name}"
  );

function depthOf(value: unknown, depth: number, budget: { nodes: number }): number {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    return MAX_JSON_DEPTH + 1;
  }
  if (depth > MAX_JSON_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let max = depth;
    for (const item of value) {
      max = Math.max(max, depthOf(item, depth + 1, budget));
    }
    return max;
  }
  if (value !== null && typeof value === "object") {
    let max = depth;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) {
        return MAX_JSON_DEPTH + 1;
      }
      max = Math.max(max, depthOf(entry, depth + 1, budget));
    }
    return max;
  }
  return depth;
}

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .refine((value) => depthOf(value, 0, { nodes: 0 }) <= MAX_JSON_DEPTH, "payload nesting too deep")
  .refine((value) => JSON.stringify(value).length <= MAX_BODY_LENGTH, "payload too large");

const tagsSchema = z
  .record(z.string(), z.string().max(256))
  .refine((value) => Object.keys(value).length <= 64, "too many tags");

const resourceBodySchema = z
  .object({
    location: z.string().max(128).optional(),
    tags: tagsSchema.optional(),
  })
  .passthrough();

const provisioningStateSchema = z.enum([
  "NotSpecified",
  "Accepted",
  "Running",
  "Ready",
  "Creating",
  "Created",
  "Deleting",
  "Deleted",
  "Canceled",
  "Failed",
  "Succeeded",
  "Updating",
]);

const managementModeSchema = z.enum(["NotSpecified", "Unmanaged", "Managed"]);

const principalRoleSchema = z
  .object({ principalId: z.string().max(128), roleDefinitionId: z.string().max(512) })
  .passthrough();

const applicationPropertiesSchema = z
  .object({
    applicationDefinitionId: z.string().max(1024).optional(),
    managedResourceGroupId: z.string().max(1024).optional(),
    parameters: jsonObjectSchema.optional(),
    outputs: jsonObjectSchema.optional(),
    jitAccessPolicy: z.record(z.string(), z.unknown()).optional(),
    managementMode: managementModeSchema.optional(),
    provisioningState: provisioningStateSchema.optional(),
  })
  .passthrough();

const planSchema = z
  .object({
    name: z.string().max(256).optional(),
    product: z.string().max(256).optional(),
    promotionCode: z.string().max(256).optional(),
    publisher: z.string().max(256).optional(),
    version: z.string().max(64).optional(),
  })
  .passthrough();

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned"]).optional(),
  })
  .passthrough();

const applicationBodySchema = resourceBodySchema.extend({
  kind: z.string().max(64).optional(),
  identity: identitySchema.optional(),
  plan: planSchema.optional(),
  properties: applicationPropertiesSchema.optional(),
});

const applicationDefinitionPropertiesSchema = z
  .object({
    lockLevel: z.enum(["CanNotDelete", "ReadOnly", "None"]).optional(),
    description: z.string().max(2048).optional(),
    displayName: z.string().max(256).optional(),
    isEnabled: z.boolean().optional(),
    packageFileUri: z.string().max(2048).optional(),
    createUiDefinition: jsonObjectSchema.optional(),
    mainTemplate: jsonObjectSchema.optional(),
    deploymentPolicy: z
      .object({ deploymentMode: z.enum(["NotSpecified", "Incremental", "Complete"]) })
      .optional(),
    managementPolicy: z.object({ mode: managementModeSchema.optional() }).optional(),
    lockingPolicy: z.object({ allowedActions: z.array(z.string().max(256)).max(64).optional() }).optional(),
    notificationPolicy: z
      .object({ notificationEndpoints: z.array(z.object({ uri: z.string().max(2048) }).passthrough()).max(16) })
      .optional(),
    authorizations: z.array(principalRoleSchema).max(16).optional(),
    policies: z
      .array(
        z
          .object({
            name: z.string().max(256).optional(),
            parameters: z.string().max(4096).optional(),
            policyDefinitionId: z.string().max(1024).optional(),
          })
          .passthrough()
      )
      .max(16)
      .optional(),
  })
  .passthrough();

const applicationDefinitionBodySchema = resourceBodySchema.extend({
  properties: applicationDefinitionPropertiesSchema,
});

const jitRequestPropertiesSchema = z
  .object({
    applicationResourceId: z.string().max(1024),
    jitAuthorizationPolicies: z.array(principalRoleSchema).max(16),
    jitSchedulingPolicy: z
      .object({
        type: z.enum(["NotSpecified", "Once", "Recurring"]).optional(),
        duration: z.string().max(64),
        startTime: z.string().max(64),
      })
      .passthrough(),
    provisioningState: provisioningStateSchema.optional(),
  })
  .passthrough();

const jitRequestBodySchema = resourceBodySchema.extend({
  properties: jitRequestPropertiesSchema.optional(),
});

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationDefinitionScopedSchema = resourceGroupScopedSchema.extend({
  applicationDefinitionName: applicationDefinitionNameSchema,
});

const applicationScopedSchema = resourceGroupScopedSchema.extend({
  applicationName: applicationNameSchema,
});

const jitRequestScopedSchema = resourceGroupScopedSchema.extend({
  jitRequestName: jitRequestNameSchema,
});

const applicationIdScopedSchema = z
  .object({
    applicationId: applicationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationDefinitionBodyScopedSchema = applicationDefinitionScopedSchema.extend({
  body: applicationDefinitionBodySchema,
});

const applicationBodyScopedSchema = applicationScopedSchema.extend({
  body: applicationBodySchema.optional(),
});

const jitRequestBodyScopedSchema = jitRequestScopedSchema.extend({
  body: jitRequestBodySchema.optional(),
});

const applicationIdBodyScopedSchema = applicationIdScopedSchema.extend({
  body: applicationBodySchema.optional(),
});

/**
 * Bridge a runtime-validated MCP payload into the statically typed SDK contract.
 * The Zod schema above is the runtime guard; this is the compile-time narrowing.
 */
function toPayload<T>(value: { [key: string]: unknown } | undefined): T {
  return (value ?? {}) as T;
}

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
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
  try {
    assertSafeToolInput(input);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unsafe payload";
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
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
      name: "list_operations",
      description: `Lists all of the available Microsoft.Solutions REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ListOperations",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "applications_list_by_subscription",
      description: `Gets all the applications within a subscription from GET ${SUBSCRIPTION}/providers/Microsoft.Solutions/applications.`,
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.Solutions/applications`,
      operationId: "Applications_ListBySubscription",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(subscriptionScopedSchema, input, async (parsed): Promise<ApplicationListResult> =>
          client.applicationsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jit_requests_list_by_subscription",
      description: `Retrieves all JIT requests within the subscription from GET ${SUBSCRIPTION}/providers/Microsoft.Solutions/jitRequests.`,
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.Solutions/jitRequests`,
      operationId: "jitRequests_ListBySubscription",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(subscriptionScopedSchema, input, async (parsed): Promise<JitRequestDefinitionListResult> =>
          client.jitRequestsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_list_by_resource_group",
      description: `Lists the managed application definitions in a resource group from GET ${APPLICATION_DEFINITIONS}.`,
      method: "GET",
      path: APPLICATION_DEFINITIONS,
      operationId: "ApplicationDefinitions_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(resourceGroupScopedSchema, input, async (parsed): Promise<ApplicationDefinitionListResult> =>
          client.applicationDefinitionsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_delete",
      description: `Deletes the managed application definition from DELETE ${APPLICATION_DEFINITIONS}/{applicationDefinitionName}.`,
      method: "DELETE",
      path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`,
      operationId: "ApplicationDefinitions_Delete",
      inputSchema: applicationDefinitionScopedSchema,
      handler: (input) =>
        run(applicationDefinitionScopedSchema, input, async (parsed): Promise<unknown> =>
          client.applicationDefinitionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationDefinitionName: parsed.applicationDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_get",
      description: `Gets the managed application definition from GET ${APPLICATION_DEFINITIONS}/{applicationDefinitionName}.`,
      method: "GET",
      path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`,
      operationId: "ApplicationDefinitions_Get",
      inputSchema: applicationDefinitionScopedSchema,
      handler: (input) =>
        run(applicationDefinitionScopedSchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.applicationDefinitionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationDefinitionName: parsed.applicationDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_create_or_update",
      description: `Creates a new managed application definition via PUT ${APPLICATION_DEFINITIONS}/{applicationDefinitionName}.`,
      method: "PUT",
      path: `${APPLICATION_DEFINITIONS}/{applicationDefinitionName}`,
      operationId: "ApplicationDefinitions_CreateOrUpdate",
      inputSchema: applicationDefinitionBodyScopedSchema,
      handler: (input) =>
        run(applicationDefinitionBodyScopedSchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.applicationDefinitionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationDefinitionName: parsed.applicationDefinitionName,
            apiVersion: parsed.apiVersion,
            body: toPayload<ApplicationDefinition>({
              ...parsed.body,
              properties: toPayload<ApplicationDefinitionProperties>(parsed.body.properties),
            }),
          })
        ),
    },
    {
      name: "applications_list_by_resource_group",
      description: `Gets all the applications within a resource group from GET ${APPLICATIONS}.`,
      method: "GET",
      path: APPLICATIONS,
      operationId: "Applications_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(resourceGroupScopedSchema, input, async (parsed): Promise<ApplicationListResult> =>
          client.applicationsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_delete",
      description: `Deletes the managed application via DELETE ${APPLICATIONS}/{applicationName}.`,
      method: "DELETE",
      path: `${APPLICATIONS}/{applicationName}`,
      operationId: "Applications_Delete",
      inputSchema: applicationScopedSchema,
      handler: (input) =>
        run(applicationScopedSchema, input, async (parsed): Promise<unknown> =>
          client.applicationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_get",
      description: `Gets the managed application via GET ${APPLICATIONS}/{applicationName}.`,
      method: "GET",
      path: `${APPLICATIONS}/{applicationName}`,
      operationId: "Applications_Get",
      inputSchema: applicationScopedSchema,
      handler: (input) =>
        run(applicationScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_update",
      description: `Updates an existing managed application (tags only) via PATCH ${APPLICATIONS}/{applicationName}.`,
      method: "PATCH",
      path: `${APPLICATIONS}/{applicationName}`,
      operationId: "Applications_Update",
      inputSchema: applicationBodyScopedSchema,
      handler: (input) =>
        run(applicationBodyScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
            body: toPayload<ApplicationPatchable>({
              ...parsed.body,
              properties: toPayload<ApplicationPropertiesPatchable>(parsed.body?.properties),
            }),
          })
        ),
    },
    {
      name: "applications_create_or_update",
      description: `Creates a new managed application via PUT ${APPLICATIONS}/{applicationName}.`,
      method: "PUT",
      path: `${APPLICATIONS}/{applicationName}`,
      operationId: "Applications_CreateOrUpdate",
      inputSchema: applicationBodyScopedSchema,
      handler: (input) =>
        run(applicationBodyScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
            body: toPayload<Application>({
              ...parsed.body,
              properties: toPayload<ApplicationProperties>(parsed.body?.properties),
            }),
          })
        ),
    },
    {
      name: "applications_refresh_permissions",
      description: `Refreshes permissions for the application via POST ${APPLICATIONS}/{applicationName}/refreshPermissions.`,
      method: "POST",
      path: `${APPLICATIONS}/{applicationName}/refreshPermissions`,
      operationId: "Applications_RefreshPermissions",
      inputSchema: applicationScopedSchema,
      handler: (input) =>
        run(applicationScopedSchema, input, async (parsed): Promise<unknown> =>
          client.applicationsRefreshPermissions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jit_requests_list_by_resource_group",
      description: `Retrieves all JIT requests within the resource group from GET ${JIT_REQUESTS}.`,
      method: "GET",
      path: JIT_REQUESTS,
      operationId: "jitRequests_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(resourceGroupScopedSchema, input, async (parsed): Promise<JitRequestDefinitionListResult> =>
          client.jitRequestsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jit_requests_delete",
      description: `Deletes the JIT request via DELETE ${JIT_REQUESTS}/{jitRequestName}.`,
      method: "DELETE",
      path: `${JIT_REQUESTS}/{jitRequestName}`,
      operationId: "jitRequests_Delete",
      inputSchema: jitRequestScopedSchema,
      handler: (input) =>
        run(jitRequestScopedSchema, input, async (parsed): Promise<unknown> =>
          client.jitRequestsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jitRequestName: parsed.jitRequestName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jit_requests_get",
      description: `Gets the JIT request via GET ${JIT_REQUESTS}/{jitRequestName}.`,
      method: "GET",
      path: `${JIT_REQUESTS}/{jitRequestName}`,
      operationId: "JitRequests_Get",
      inputSchema: jitRequestScopedSchema,
      handler: (input) =>
        run(jitRequestScopedSchema, input, async (parsed): Promise<JitRequestDefinition> =>
          client.jitRequestsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jitRequestName: parsed.jitRequestName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jit_requests_update",
      description: `Updates the JIT request via PATCH ${JIT_REQUESTS}/{jitRequestName}.`,
      method: "PATCH",
      path: `${JIT_REQUESTS}/{jitRequestName}`,
      operationId: "JitRequests_Update",
      inputSchema: jitRequestBodyScopedSchema,
      handler: (input) =>
        run(jitRequestBodyScopedSchema, input, async (parsed): Promise<JitRequestDefinition> =>
          client.jitRequestsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jitRequestName: parsed.jitRequestName,
            apiVersion: parsed.apiVersion,
            body: toPayload<JitRequestPatchable>(parsed.body),
          })
        ),
    },
    {
      name: "jit_requests_create_or_update",
      description: `Creates or updates the JIT request via PUT ${JIT_REQUESTS}/{jitRequestName}.`,
      method: "PUT",
      path: `${JIT_REQUESTS}/{jitRequestName}`,
      operationId: "jitRequests_CreateOrUpdate",
      inputSchema: jitRequestBodyScopedSchema,
      handler: (input) =>
        run(jitRequestBodyScopedSchema, input, async (parsed): Promise<JitRequestDefinition> =>
          client.jitRequestsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            jitRequestName: parsed.jitRequestName,
            apiVersion: parsed.apiVersion,
            body: toPayload<JitRequestDefinition>({
              ...parsed.body,
              properties: toPayload<JitRequestProperties>(parsed.body?.properties),
            }),
          })
        ),
    },
    {
      name: "applications_delete_by_id",
      description: "Deletes the managed application by its fully qualified resource ID via DELETE /{applicationId}.",
      method: "DELETE",
      path: "/{applicationId}",
      operationId: "Applications_DeleteById",
      inputSchema: applicationIdScopedSchema,
      handler: (input) =>
        run(applicationIdScopedSchema, input, async (parsed): Promise<unknown> =>
          client.applicationsDeleteById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_get_by_id",
      description: "Gets the managed application by its fully qualified resource ID via GET /{applicationId}.",
      method: "GET",
      path: "/{applicationId}",
      operationId: "Applications_GetById",
      inputSchema: applicationIdScopedSchema,
      handler: (input) =>
        run(applicationIdScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsGetById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_update_by_id",
      description: "Updates an existing managed application by ID (tags only) via PATCH /{applicationId}.",
      method: "PATCH",
      path: "/{applicationId}",
      operationId: "Applications_UpdateById",
      inputSchema: applicationIdBodyScopedSchema,
      handler: (input) =>
        run(applicationIdBodyScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsUpdateById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
            body: toPayload<ApplicationPatchable>({
              ...parsed.body,
              properties: toPayload<ApplicationPropertiesPatchable>(parsed.body?.properties),
            }),
          })
        ),
    },
    {
      name: "applications_create_or_update_by_id",
      description: "Creates a new managed application by ID via PUT /{applicationId}.",
      method: "PUT",
      path: "/{applicationId}",
      operationId: "Applications_CreateOrUpdateById",
      inputSchema: applicationIdBodyScopedSchema,
      handler: (input) =>
        run(applicationIdBodyScopedSchema, input, async (parsed): Promise<Application> =>
          client.applicationsCreateOrUpdateById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
            body: toPayload<Application>({
              ...parsed.body,
              properties: toPayload<ApplicationProperties>(parsed.body?.properties),
            }),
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
