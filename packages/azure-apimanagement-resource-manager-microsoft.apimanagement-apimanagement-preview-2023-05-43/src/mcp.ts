import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every Developer Portal settings operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-43";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_SETTINGS_PATH = `${SERVICE_BASE}/portalsettings`;
const SIGNIN_PATH = `${PORTAL_SETTINGS_PATH}/signin`;
const SIGNUP_PATH = `${PORTAL_SETTINGS_PATH}/signup`;
const DELEGATION_PATH = `${PORTAL_SETTINGS_PATH}/delegation`;
const DELEGATION_SECRETS_PATH = `${DELEGATION_PATH}/listSecrets`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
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
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity for conditional requests (sent as If-Match)");

const termsOfServiceSchema = z
  .object({
    consentRequired: z.boolean().optional().describe("Whether the terms of service consent is required"),
    enabled: z.boolean().optional().describe("Whether the terms of service are enabled"),
    text: z.string().optional().describe("Terms of service text"),
  })
  .strict()
  .describe("Terms of service properties");

const signinSettingsSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        enabled: z.boolean().optional().describe("Whether the sign-in setting is enabled"),
        termsOfService: termsOfServiceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Portal sign-in settings contract");

const signupSettingsSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        enabled: z.boolean().optional().describe("Whether the sign-up setting is enabled"),
        termsOfService: termsOfServiceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Portal sign-up settings contract");

const delegationSettingsSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        subscriptions: z
          .object({ enabled: z.boolean().optional().describe("Delegate subscription management") })
          .strict()
          .optional(),
        userRegistration: z
          .object({ enabled: z.boolean().optional().describe("Delegate user registration") })
          .strict()
          .optional(),
        url: z.string().optional().describe("Delegation endpoint URL"),
        validationKey: z.string().optional().describe("Validation key"),
        openId: z
          .object({
            metadataEndpoint: z.string().optional().describe("OpenID metadata endpoint"),
            clientId: z.string().optional().describe("OpenID client id"),
            clientSecret: z.string().optional().describe("OpenID client secret"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Portal delegation settings contract");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function settingsSchema<Body extends z.ZodTypeAny>(body: Body): z.ZodObject<{
  subscriptionId: typeof subscriptionIdSchema;
  resourceGroupName: typeof resourceGroupNameSchema;
  serviceName: typeof serviceNameSchema;
  ifMatch: typeof ifMatchSchema;
  apiVersion: typeof apiVersionSchema;
  body: Body;
}> {
  return z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      serviceName: serviceNameSchema,
      ifMatch: ifMatchSchema,
      apiVersion: apiVersionSchema,
      body,
    })
    .strict();
}

const signinUpdateSchema = settingsSchema(signinSettingsSchema);
const signupUpdateSchema = settingsSchema(signupSettingsSchema);
const delegationUpdateSchema = settingsSchema(delegationSettingsSchema);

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
      description: "Lists a collection of portal settings defined within a service instance.",
      method: "GET",
      path: PORTAL_SETTINGS_PATH,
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
      description: "Gets the entity state (Etag) version of the SignInSettings.",
      method: "HEAD",
      path: SIGNIN_PATH,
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
      description: "Get Sign In Settings for the Portal.",
      method: "GET",
      path: SIGNIN_PATH,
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
      description: "Update Sign-In settings.",
      method: "PATCH",
      path: SIGNIN_PATH,
      operationId: "SignInSettings_Update",
      inputSchema: signinUpdateSchema,
      handler: (input) =>
        run(signinUpdateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.signInSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or Update Sign-In settings.",
      method: "PUT",
      path: SIGNIN_PATH,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signinUpdateSchema,
      handler: (input) =>
        run(signinUpdateSchema, input, async (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the SignUpSettings.",
      method: "HEAD",
      path: SIGNUP_PATH,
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
      description: "Get Sign Up Settings for the Portal.",
      method: "GET",
      path: SIGNUP_PATH,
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
      description: "Update Sign-Up settings.",
      method: "PATCH",
      path: SIGNUP_PATH,
      operationId: "SignUpSettings_Update",
      inputSchema: signupUpdateSchema,
      handler: (input) =>
        run(signupUpdateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.signUpSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or Update Sign-Up settings.",
      method: "PUT",
      path: SIGNUP_PATH,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signupUpdateSchema,
      handler: (input) =>
        run(signupUpdateSchema, input, async (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the DelegationSettings.",
      method: "HEAD",
      path: DELEGATION_PATH,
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
      description: "Get Delegation Settings for the Portal.",
      method: "GET",
      path: DELEGATION_PATH,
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
      description: "Update Delegation settings.",
      method: "PATCH",
      path: DELEGATION_PATH,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationUpdateSchema,
      handler: (input) =>
        run(delegationUpdateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.delegationSettingsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or Update Delegation settings.",
      method: "PUT",
      path: DELEGATION_PATH,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationUpdateSchema,
      handler: (input) =>
        run(delegationUpdateSchema, input, async (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: "Gets the secret validation key of the DelegationSettings.",
      method: "POST",
      path: DELEGATION_SECRETS_PATH,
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
