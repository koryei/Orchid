import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type PortalDelegationSettings,
  type PortalSettingValidationKeyContract,
  type PortalSettingsCollection,
  type PortalSigninSettings,
  type PortalSignupSettings,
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

/** Semantic MCP server exposing every operation of the portal settings service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-38";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; required for update, optional for create-or-update");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const termsOfServiceSchema = z
  .object({
    text: z.string().optional().describe("Terms of service text"),
    enabled: z.boolean().optional().describe("Whether the terms of service are displayed"),
  })
  .strict();

const signInSettingsSchema = z
  .object({
    ...serviceFields,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({
            enabled: z.boolean().optional().describe("Whether the sign-in page is enabled"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Sign-in settings payload"),
  })
  .strict();

const signUpSettingsSchema = z
  .object({
    ...serviceFields,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({
            enabled: z.boolean().optional().describe("Whether the sign-up page is enabled"),
            termsOfService: termsOfServiceSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Sign-up settings payload"),
  })
  .strict();

const delegationSettingsSchema = z
  .object({
    ...serviceFields,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        properties: z
          .object({
            url: z.string().optional().describe("Delegation URL the portal redirects to"),
            validationKey: z.string().optional().describe("Validation key for the delegation endpoint"),
            subscriptions: z
              .object({ enabled: z.boolean().optional() })
              .strict()
              .optional()
              .describe("Whether subscription delegation is enabled"),
            userRegistration: z
              .object({
                enabled: z.boolean().optional(),
                termsOfService: termsOfServiceSchema.optional(),
              })
              .strict()
              .optional()
              .describe("User registration delegation settings"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Delegation settings payload"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "portal_settings_list_by_service",
      description:
        "Lists the collection of portal settings defined within a service instance from GET .../portalsettings.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "PortalSettings_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalSettingsCollection> =>
          client.portalSettingsListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_in_settings_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the sign-in settings from HEAD .../portalsettings/signin.",
      method: "HEAD",
      path: `${SERVICE_BASE}/signin`,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.signInSettingsGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_in_settings_get",
      description: "Gets the sign-in settings of the developer portal from GET .../portalsettings/signin.",
      method: "GET",
      path: `${SERVICE_BASE}/signin`,
      operationId: "SignInSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_in_settings_update",
      description: "Updates the sign-in settings via PATCH .../portalsettings/signin.",
      method: "PATCH",
      path: `${SERVICE_BASE}/signin`,
      operationId: "SignInSettings_Update",
      inputSchema: signInSettingsSchema,
      handler: (input) =>
        run(signInSettingsSchema, input, async (parsed): Promise<void> =>
          client.signInSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Creates or updates the sign-in settings via PUT .../portalsettings/signin.",
      method: "PUT",
      path: `${SERVICE_BASE}/signin`,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signInSettingsSchema,
      handler: (input) =>
        run(signInSettingsSchema, input, async (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the sign-up settings from HEAD .../portalsettings/signup.",
      method: "HEAD",
      path: `${SERVICE_BASE}/signup`,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.signUpSettingsGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_up_settings_get",
      description: "Gets the sign-up settings of the developer portal from GET .../portalsettings/signup.",
      method: "GET",
      path: `${SERVICE_BASE}/signup`,
      operationId: "SignUpSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_up_settings_update",
      description: "Updates the sign-up settings via PATCH .../portalsettings/signup.",
      method: "PATCH",
      path: `${SERVICE_BASE}/signup`,
      operationId: "SignUpSettings_Update",
      inputSchema: signUpSettingsSchema,
      handler: (input) =>
        run(signUpSettingsSchema, input, async (parsed): Promise<void> =>
          client.signUpSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Creates or updates the sign-up settings via PUT .../portalsettings/signup.",
      method: "PUT",
      path: `${SERVICE_BASE}/signup`,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signUpSettingsSchema,
      handler: (input) =>
        run(signUpSettingsSchema, input, async (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the delegation settings from HEAD .../portalsettings/delegation.",
      method: "HEAD",
      path: `${SERVICE_BASE}/delegation`,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.delegationSettingsGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delegation_settings_get",
      description: "Gets the delegation settings of the developer portal from GET .../portalsettings/delegation.",
      method: "GET",
      path: `${SERVICE_BASE}/delegation`,
      operationId: "DelegationSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delegation_settings_update",
      description: "Updates the delegation settings via PATCH .../portalsettings/delegation.",
      method: "PATCH",
      path: `${SERVICE_BASE}/delegation`,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationSettingsSchema,
      handler: (input) =>
        run(delegationSettingsSchema, input, async (parsed): Promise<void> =>
          client.delegationSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Creates or updates the delegation settings via PUT .../portalsettings/delegation.",
      method: "PUT",
      path: `${SERVICE_BASE}/delegation`,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationSettingsSchema,
      handler: (input) =>
        run(delegationSettingsSchema, input, async (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description:
        "Gets the secret validation key of the delegation settings from POST .../portalsettings/delegation/listSecrets.",
      method: "POST",
      path: `${SERVICE_BASE}/delegation/listSecrets`,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<PortalSettingValidationKeyContract> =>
          client.delegationSettingsListSecrets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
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
