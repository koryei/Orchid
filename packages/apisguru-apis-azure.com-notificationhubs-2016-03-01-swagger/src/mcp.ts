import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckAvailabilityParameters,
  type CheckAvailabilityResult,
  type ClientOptions,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceListResult,
  type NamespacePatchParameters,
  type NamespaceResource,
  type NotificationHubCreateOrUpdateParameters,
  type NotificationHubListResult,
  type NotificationHubResource,
  type PnsCredentialsResource,
  type PolicykeyResource,
  type ResourceListKeys,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  type SharedAccessAuthorizationRuleListResult,
  type SharedAccessAuthorizationRuleResource,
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

/** Semantic MCP server exposing every operation of the Azure Notification Hubs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs";
const NAMESPACE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}";
const HUB_PATH = `${NAMESPACE_PATH}/notificationHubs/{notificationHubName}`;
const NAMESPACE_RULE_PATH = `${NAMESPACE_PATH}/AuthorizationRules/{authorizationRuleName}`;
const HUB_RULE_PATH = `${HUB_PATH}/AuthorizationRules/{authorizationRuleName}`;

/** Largest accepted MCP input string, in characters. */
const MAX_STRING_LENGTH = 4_096;
/** Largest accepted MCP input payload, in visited nodes. */
const MAX_INPUT_NODES = 20_000;
/** Largest accepted MCP input nesting depth. */
const MAX_INPUT_DEPTH = 12;
/** Largest number of tags accepted on a resource. */
const MAX_TAG_COUNT = 32;
/** Largest number of authorization rules accepted on a hub. */
const MAX_RULE_COUNT = 8;

/**
 * Reject oversized or deeply nested payloads before Zod ever walks them.
 *
 * The walk is iterative (no recursion), capped by node count and depth, so a
 * hostile `{"a":{"a":{"a":...}}}` document or a cyclic object graph is rejected
 * in linear time instead of exhausting the stack.
 */
function assertBoundedInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    const { value, depth } = current;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input rejected: payload has too many nodes");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input rejected: payload nesting is too deep");
    }
    if (typeof value === "string" && value.length > MAX_STRING_LENGTH) {
      throw new Error("Input rejected: string value is too long");
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value as Record<string, unknown>)) {
        stack.push({ value: (value as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
}

/** Strip bearer tokens and shared access keys from error text. */
function redactSecrets(text: string): string {
  return text
    .replace(/bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/sharedaccesskey=[^;\s]+/gi, "SharedAccessKey=[redacted]")
    .replace(
      /("(?:primaryKey|secondaryKey|primaryConnectionString|secondaryConnectionString|clientSecret|secretKey|certificateKey|policyKey)"\s*:\s*")[^"]*"/gi,
      "$1[redacted]"
    );
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-[a-z0-9]+)?$/i)
  .optional()
  .describe("Client API version override (defaults to 2016-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]*$/)
  .describe("The namespace name");

const notificationHubNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The notification hub name");

const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("Authorization rule name");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9 -]+$/)
  .describe("Resource location");

const skuSchema = z
  .object({
    name: z.enum(["Free", "Basic", "Standard"]).describe("Name of the notification hub sku"),
    capacity: z.number().int().min(0).max(1_000).optional().describe("The capacity of the resource"),
    family: z.string().max(64).optional().describe("The Sku Family"),
    size: z.string().max(64).optional().describe("The Sku size"),
    tier: z.string().max(64).optional().describe("The tier of particular sku"),
  })
  .strict();

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= MAX_TAG_COUNT, {
    message: `At most ${MAX_TAG_COUNT} tags are accepted`,
  })
  .optional()
  .describe("Resource tags");

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .max(3)
  .describe("The rights associated with the rule");

const namespacePropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("The time the namespace was created"),
    critical: z.boolean().optional().describe("Whether or not the namespace is set as Critical"),
    enabled: z.boolean().optional().describe("Whether or not the namespace is currently enabled"),
    name: z.string().max(50).optional().describe("The name of the namespace"),
    namespaceType: z.enum(["Messaging", "NotificationHub"]).optional().describe("The namespace type"),
    provisioningState: z.string().max(64).optional().describe("Provisioning state of the Namespace"),
    region: z.string().max(64).optional().describe("Specifies the targeted region"),
    scaleUnit: z.string().max(64).optional().describe("ScaleUnit where the namespace gets created"),
    serviceBusEndpoint: z.string().max(512).optional().describe("Endpoint used to perform NotificationHub operations"),
    status: z.string().max(64).optional().describe("Status of the namespace"),
    subscriptionId: z.string().max(256).optional().describe("The Id of the Azure subscription"),
  })
  .strict();

const checkAvailabilitySchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id"),
    isAvailiable: z.boolean().optional().describe("True if the name is available"),
    location: locationSchema,
    name: z.string().min(1).max(260).describe("Resource name"),
    sku: skuSchema.optional(),
    tags: tagsSchema,
    type: z.string().max(256).optional().describe("Resource type"),
  })
  .strict();

const authorizationRulePropertiesSchema = z.object({ rights: rightsSchema }).strict();

const authorizationRuleBodySchema = z
  .object({
    location: locationSchema,
    tags: tagsSchema,
    sku: skuSchema.optional(),
    properties: authorizationRulePropertiesSchema,
  })
  .strict();

const policyKeySchema = z
  .object({
    policyKey: z
      .string()
      .max(64)
      .optional()
      .describe("Name of the key that has to be regenerated. The value can be Primary Key/Secondary Key."),
  })
  .strict();

const admCredentialSchema = z
  .object({
    properties: z
      .object({
        authTokenUrl: z.string().max(512).optional().describe("The URL of the authorization token"),
        clientId: z.string().max(256).optional().describe("The client identifier"),
        clientSecret: z.string().max(512).optional().describe("The credential secret access key"),
      })
      .strict()
      .optional(),
  })
  .strict();

const apnsCredentialSchema = z
  .object({
    properties: z
      .object({
        apnsCertificate: z.string().max(4_096).optional().describe("The APNS certificate"),
        certificateKey: z.string().max(4_096).optional().describe("The certificate key"),
        endpoint: z.string().max(512).optional().describe("The endpoint of this credential"),
        thumbprint: z.string().max(128).optional().describe("The APNS certificate Thumbprint"),
      })
      .strict()
      .optional(),
  })
  .strict();

const baiduCredentialSchema = z
  .object({
    properties: z
      .object({
        baiduApiKey: z.string().max(256).optional().describe("Baidu Api Key"),
        baiduEndPoint: z.string().max(512).optional().describe("Baidu Endpoint"),
        baiduSecretKey: z.string().max(512).optional().describe("Baidu Secret Key"),
      })
      .strict()
      .optional(),
  })
  .strict();

const gcmCredentialSchema = z
  .object({
    properties: z
      .object({
        gcmEndpoint: z.string().max(512).optional().describe("The GCM endpoint"),
        googleApiKey: z.string().max(512).optional().describe("The Google API key"),
      })
      .strict()
      .optional(),
  })
  .strict();

const mpnsCredentialSchema = z
  .object({
    properties: z
      .object({
        certificateKey: z.string().max(4_096).optional().describe("The certificate key for this credential"),
        mpnsCertificate: z.string().max(4_096).optional().describe("The MPNS certificate"),
        thumbprint: z.string().max(128).optional().describe("The MPNS certificate Thumbprint"),
      })
      .strict()
      .optional(),
  })
  .strict();

const wnsCredentialSchema = z
  .object({
    properties: z
      .object({
        packageSid: z.string().max(256).optional().describe("The package ID for this credential"),
        secretKey: z.string().max(512).optional().describe("The secret key"),
        windowsLiveEndpoint: z.string().max(512).optional().describe("The Windows Live endpoint"),
      })
      .strict()
      .optional(),
  })
  .strict();

const notificationHubPropertiesSchema = z
  .object({
    admCredential: admCredentialSchema.optional(),
    apnsCredential: apnsCredentialSchema.optional(),
    authorizationRules: z.array(authorizationRulePropertiesSchema).max(MAX_RULE_COUNT).optional(),
    baiduCredential: baiduCredentialSchema.optional(),
    gcmCredential: gcmCredentialSchema.optional(),
    mpnsCredential: mpnsCredentialSchema.optional(),
    name: z.string().max(260).optional().describe("The NotificationHub name"),
    registrationTtl: z.string().max(64).optional().describe("The RegistrationTtl of the created NotificationHub"),
    wnsCredential: wnsCredentialSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createNamespaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: z
      .object({
        location: locationSchema,
        tags: tagsSchema,
        sku: skuSchema.optional(),
        properties: namespacePropertiesSchema.optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const patchNamespaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: z
      .object({
        sku: skuSchema.optional(),
        tags: tagsSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createHubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    parameters: z
      .object({
        location: locationSchema,
        tags: tagsSchema,
        sku: skuSchema.optional(),
        properties: notificationHubPropertiesSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNamespaceAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    parameters: checkAvailabilitySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkHubAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: checkAvailabilitySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateNamespaceKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: policyKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateHubKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: policyKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createNamespaceRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: authorizationRuleBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createHubRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: authorizationRuleBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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
  let parsed: z.infer<Schema>;
  try {
    assertBoundedInput(input);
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
      name: "namespaces_check_availability",
      description: "Checks the availability of the given service namespace across all Azure subscriptions.",
      method: "POST",
      path: `${SUBSCRIPTION_ROOT}/checkNamespaceAvailability`,
      operationId: "Namespaces_CheckAvailability",
      inputSchema: checkNamespaceAvailabilitySchema,
      handler: (input) =>
        run(
          checkNamespaceAvailabilitySchema,
          input,
          async (parsed): Promise<CheckAvailabilityResult> =>
            client.checkNamespaceAvailability(parsed.parameters as CheckAvailabilityParameters, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "namespaces_list_all",
      description: "Lists all the available namespaces within the subscription irrespective of resource groups.",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/namespaces`,
      operationId: "Namespaces_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listAllNamespaces({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list",
      description: "Lists the available namespaces within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces",
      operationId: "Namespaces_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespaces(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_get",
      description: "Returns the description for the specified namespace.",
      method: "GET",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.getNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace. This operation is idempotent.",
      method: "PUT",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: createNamespaceSchema,
      handler: (input) =>
        run(createNamespaceSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.createOrUpdateNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            parsed.parameters as NamespaceCreateOrUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_patch",
      description: "Patches the existing namespace.",
      method: "PATCH",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Patch",
      inputSchema: patchNamespaceSchema,
      handler: (input) =>
        run(patchNamespaceSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.patchNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            parsed.parameters as NamespacePatchParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace together with all associated notification hubs.",
      method: "DELETE",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: `${NAMESPACE_PATH}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listNamespaceAuthorizationRules(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by name.",
      method: "GET",
      path: NAMESPACE_RULE_PATH,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getNamespaceAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a namespace.",
      method: "PUT",
      path: NAMESPACE_RULE_PATH,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: createNamespaceRuleSchema,
      handler: (input) =>
        run(createNamespaceRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.createOrUpdateNamespaceAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            parsed.parameters as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: NAMESPACE_RULE_PATH,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespaceAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "namespaces_list_keys",
      description: "Gets the primary and secondary connection strings to the namespace.",
      method: "POST",
      path: `${NAMESPACE_RULE_PATH}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listNamespaceKeys(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary/secondary keys of the namespace authorization rule.",
      method: "POST",
      path: `${NAMESPACE_RULE_PATH}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: regenerateNamespaceKeysSchema,
      handler: (input) =>
        run(regenerateNamespaceKeysSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.regenerateNamespaceKeys(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            parsed.parameters as PolicykeyResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_check_availability",
      description: "Checks the availability of the given notification hub in a namespace.",
      method: "POST",
      path: `${NAMESPACE_PATH}/checkNotificationHubAvailability`,
      operationId: "NotificationHubs_CheckAvailability",
      inputSchema: checkHubAvailabilitySchema,
      handler: (input) =>
        run(checkHubAvailabilitySchema, input, async (parsed): Promise<CheckAvailabilityResult> =>
          client.checkNotificationHubAvailability(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            parsed.parameters as CheckAvailabilityParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_list",
      description: "Lists the notification hubs associated with a namespace.",
      method: "GET",
      path: `${NAMESPACE_PATH}/notificationHubs`,
      operationId: "NotificationHubs_List",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<NotificationHubListResult> =>
          client.listNotificationHubs(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_get",
      description: "Gets the notification hub associated with a namespace.",
      method: "GET",
      path: HUB_PATH,
      operationId: "NotificationHubs_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<NotificationHubResource> =>
          client.getNotificationHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_create_or_update",
      description: "Creates or updates a notification hub in a namespace.",
      method: "PUT",
      path: HUB_PATH,
      operationId: "NotificationHubs_CreateOrUpdate",
      inputSchema: createHubSchema,
      handler: (input) =>
        run(createHubSchema, input, async (parsed): Promise<NotificationHubResource> =>
          client.createOrUpdateNotificationHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
            },
            parsed.parameters as NotificationHubCreateOrUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_delete",
      description: "Deletes a notification hub associated with a namespace.",
      method: "DELETE",
      path: HUB_PATH,
      operationId: "NotificationHubs_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<null> => {
          await client.deleteNotificationHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "notification_hubs_list_authorization_rules",
      description: "Gets the authorization rules for a notification hub.",
      method: "GET",
      path: `${HUB_PATH}/AuthorizationRules`,
      operationId: "NotificationHubs_ListAuthorizationRules",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listNotificationHubAuthorizationRules(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_get_authorization_rule",
      description: "Gets an authorization rule for a notification hub by name.",
      method: "GET",
      path: HUB_RULE_PATH,
      operationId: "NotificationHubs_GetAuthorizationRule",
      inputSchema: hubRuleSchema,
      handler: (input) =>
        run(hubRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getNotificationHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a notification hub.",
      method: "PUT",
      path: HUB_RULE_PATH,
      operationId: "NotificationHubs_CreateOrUpdateAuthorizationRule",
      inputSchema: createHubRuleSchema,
      handler: (input) =>
        run(createHubRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.createOrUpdateNotificationHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            parsed.parameters as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_delete_authorization_rule",
      description: "Deletes a notification hub authorization rule.",
      method: "DELETE",
      path: HUB_RULE_PATH,
      operationId: "NotificationHubs_DeleteAuthorizationRule",
      inputSchema: hubRuleSchema,
      handler: (input) =>
        run(hubRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteNotificationHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "notification_hubs_list_keys",
      description: "Gets the primary and secondary connection strings to the notification hub.",
      method: "POST",
      path: `${HUB_RULE_PATH}/listKeys`,
      operationId: "NotificationHubs_ListKeys",
      inputSchema: hubRuleSchema,
      handler: (input) =>
        run(hubRuleSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listNotificationHubKeys(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_regenerate_keys",
      description: "Regenerates the primary/secondary keys of the notification hub authorization rule.",
      method: "POST",
      path: `${HUB_RULE_PATH}/regenerateKeys`,
      operationId: "NotificationHubs_RegenerateKeys",
      inputSchema: regenerateHubKeysSchema,
      handler: (input) =>
        run(regenerateHubKeysSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.regenerateNotificationHubKeys(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            parsed.parameters as PolicykeyResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_hubs_get_pns_credentials",
      description: "Lists the PNS credentials associated with a notification hub.",
      method: "POST",
      path: `${HUB_PATH}/pnsCredentials`,
      operationId: "NotificationHubs_GetPnsCredentials",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<PnsCredentialsResource> =>
          client.getPnsCredentials(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              notificationHubName: parsed.notificationHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
