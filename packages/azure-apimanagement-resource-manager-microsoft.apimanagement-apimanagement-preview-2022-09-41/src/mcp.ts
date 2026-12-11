import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-41";
const SERVER_VERSION = "0.0.1";

const SETTINGS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify a Microsoft Azure subscription");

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
  .describe("The name of the API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-09-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, sent as the If-Match header for conditional writes");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const termsOfUseSchema = z
  .object({
    text: z.string().optional().describe("Plain-text terms of use"),
    href: z.string().url().optional().describe("Hyperlink to the terms of use"),
  })
  .strict();

const signInSettingsSchema = z
  .object({
    enabled: z.boolean().optional().describe("Redirect anonymous users to the sign-in page"),
    termsOfUse: termsOfUseSchema.optional().describe("Terms of use shown on the sign-in page"),
  })
  .strict();

const signUpSettingsSchema = z
  .object({
    enabled: z.boolean().optional().describe("Allow users to sign up to the developer portal"),
    termsOfUse: termsOfUseSchema.optional().describe("Terms of use shown on the sign-up page"),
    termsOfService: termsOfUseSchema.optional().describe("Terms of service accepted at sign-up"),
  })
  .strict();

const delegationSettingsSchema = z
  .object({
    url: z.string().url().optional().describe("Delegation endpoint URL"),
    validationKey: z.string().optional().describe("Validation key of the delegation endpoint"),
    subscriptions: z
      .object({
        enabled: z.boolean().optional(),
        delegationUrl: z.string().url().optional(),
        registrationUrl: z.string().url().optional(),
      })
      .strict()
      .optional()
      .describe("Subscription delegation settings"),
    userRegistration: z
      .object({
        enabled: z.boolean().optional(),
        delegationUrl: z.string().url().optional(),
        registrationUrl: z.string().url().optional(),
      })
      .strict()
      .optional()
      .describe("User registration delegation settings"),
  })
  .strict();

const writeField = { ifMatch: ifMatchSchema };

const signInWriteSchema = z.object({ ...serviceFields, ...writeField, settings: signInSettingsSchema }).strict();
const signUpWriteSchema = z.object({ ...serviceFields, ...writeField, settings: signUpSettingsSchema }).strict();
const delegationWriteSchema = z
  .object({ ...serviceFields, ...writeField, settings: delegationSettingsSchema })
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

function serviceParams(parsed: z.infer<typeof serviceSchema>) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "portal_settings_list_by_service",
      description: `Lists the developer portal settings of the API Management service (GET ${SETTINGS_BASE}).`,
      method: "GET",
      path: SETTINGS_BASE,
      operationId: "PortalSettings_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<PortalSettingsCollection> =>
          client.portalSettingsListByService(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sign_in_settings_get_entity_tag",
      description: `Gets the ETag of the sign-in settings (HEAD ${SETTINGS_BASE}/signin).`,
      method: "HEAD",
      path: `${SETTINGS_BASE}/signin`,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<EntityTag> =>
          client.signInSettingsGetEntityTag(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sign_in_settings_get",
      description: `Gets the sign-in settings of the developer portal (GET ${SETTINGS_BASE}/signin).`,
      method: "GET",
      path: `${SETTINGS_BASE}/signin`,
      operationId: "SignInSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsGet(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sign_in_settings_update",
      description: `Updates the sign-in settings of the developer portal (PATCH ${SETTINGS_BASE}/signin).`,
      method: "PATCH",
      path: `${SETTINGS_BASE}/signin`,
      operationId: "SignInSettings_Update",
      inputSchema: signInWriteSchema,
      handler: (input) =>
        run(signInWriteSchema, input, (parsed): Promise<void> =>
          client.signInSettingsUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: `Creates or updates the sign-in settings of the developer portal (PUT ${SETTINGS_BASE}/signin).`,
      method: "PUT",
      path: `${SETTINGS_BASE}/signin`,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signInWriteSchema,
      handler: (input) =>
        run(signInWriteSchema, input, (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsCreateOrUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: `Gets the ETag of the sign-up settings (HEAD ${SETTINGS_BASE}/signup).`,
      method: "HEAD",
      path: `${SETTINGS_BASE}/signup`,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<EntityTag> =>
          client.signUpSettingsGetEntityTag(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sign_up_settings_get",
      description: `Gets the sign-up settings of the developer portal (GET ${SETTINGS_BASE}/signup).`,
      method: "GET",
      path: `${SETTINGS_BASE}/signup`,
      operationId: "SignUpSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsGet(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "sign_up_settings_update",
      description: `Updates the sign-up settings of the developer portal (PATCH ${SETTINGS_BASE}/signup).`,
      method: "PATCH",
      path: `${SETTINGS_BASE}/signup`,
      operationId: "SignUpSettings_Update",
      inputSchema: signUpWriteSchema,
      handler: (input) =>
        run(signUpWriteSchema, input, (parsed): Promise<void> =>
          client.signUpSettingsUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: `Creates or updates the sign-up settings of the developer portal (PUT ${SETTINGS_BASE}/signup).`,
      method: "PUT",
      path: `${SETTINGS_BASE}/signup`,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signUpWriteSchema,
      handler: (input) =>
        run(signUpWriteSchema, input, (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsCreateOrUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: `Gets the ETag of the delegation settings (HEAD ${SETTINGS_BASE}/delegation).`,
      method: "HEAD",
      path: `${SETTINGS_BASE}/delegation`,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<EntityTag> =>
          client.delegationSettingsGetEntityTag(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "delegation_settings_get",
      description: `Gets the delegation settings of the developer portal (GET ${SETTINGS_BASE}/delegation).`,
      method: "GET",
      path: `${SETTINGS_BASE}/delegation`,
      operationId: "DelegationSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsGet(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "delegation_settings_update",
      description: `Updates the delegation settings of the developer portal (PATCH ${SETTINGS_BASE}/delegation).`,
      method: "PATCH",
      path: `${SETTINGS_BASE}/delegation`,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationWriteSchema,
      handler: (input) =>
        run(delegationWriteSchema, input, (parsed): Promise<void> =>
          client.delegationSettingsUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_create_or_update",
      description: `Creates or updates the delegation settings of the developer portal (PUT ${SETTINGS_BASE}/delegation).`,
      method: "PUT",
      path: `${SETTINGS_BASE}/delegation`,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationWriteSchema,
      handler: (input) =>
        run(delegationWriteSchema, input, (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsCreateOrUpdate(
            { ...serviceParams(parsed), settings: parsed.settings },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: `Gets the secret validation key of the delegation settings (POST ${SETTINGS_BASE}/delegation/listSecrets).`,
      method: "POST",
      path: `${SETTINGS_BASE}/delegation/listSecrets`,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed): Promise<PortalSettingValidationKeyContract> =>
          client.delegationSettingsListSecrets(serviceParams(parsed), { apiVersion: parsed.apiVersion })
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
