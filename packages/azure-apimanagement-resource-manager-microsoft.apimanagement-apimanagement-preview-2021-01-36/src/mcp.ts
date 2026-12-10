import { z } from "zod";
import {
  ApiManagementClient,
  type ApiResponse,
  type ClientOptions,
  type EntityTagResult,
  type PortalDelegationSettings,
  type PortalSettingValidationKeyContract,
  type PortalSettingsCollection,
  type PortalSigninSettings,
  type PortalSignupSettings,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription identifier that owns the API Management service.");

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the API Management service.");

const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");

const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity being modified, required by the Azure management API for updates.");

const ifMatchOptional = z
  .string()
  .min(1)
  .optional()
  .describe("Optional ETag; when omitted the operation applies unconditionally.");

const signInBody = z
  .object({
    properties: z.object({ enabled: z.boolean().optional() }).optional(),
  })
  .describe("Portal sign-in settings payload.");

const termsOfService = z
  .object({
    text: z.string().optional(),
    enabled: z.boolean().optional(),
    consentRequired: z.boolean().optional(),
  })
  .optional();

const signUpBody = z
  .object({
    properties: z
      .object({ enabled: z.boolean().optional(), termsOfService })
      .optional(),
  })
  .describe("Portal sign-up settings payload.");

const delegationBody = z
  .object({
    properties: z
      .object({
        url: z.string().optional(),
        validationKey: z.string().optional(),
        subscriptions: z.object({ subscriptionDelegationEnabled: z.boolean().optional() }).optional(),
        userRegistration: z.object({ userRegistrationDelegationEnabled: z.boolean().optional() }).optional(),
      })
      .optional(),
  })
  .describe("Portal delegation settings payload.");

export const ServiceScopeInput = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

export const ListPortalSettingsInput = ServiceScopeInput.extend({
  filter: z.string().min(1).optional().describe("OData filter expression applied to the collection."),
  top: z.number().int().positive().optional().describe("Maximum number of records to return."),
  skiptoken: z.string().min(1).optional().describe("Continuation token returned by a previous page."),
}).strict();

export const GetSignInSettingsEntityTagInput = ServiceScopeInput;
export const GetSignInSettingsInput = ServiceScopeInput;

export const UpdateSignInSettingsInput = ServiceScopeInput.extend({
  ifMatch,
  body: signInBody,
}).strict();

export const CreateOrUpdateSignInSettingsInput = ServiceScopeInput.extend({
  ifMatch: ifMatchOptional,
  body: signInBody,
}).strict();

export const GetSignUpSettingsEntityTagInput = ServiceScopeInput;
export const GetSignUpSettingsInput = ServiceScopeInput;

export const UpdateSignUpSettingsInput = ServiceScopeInput.extend({
  ifMatch,
  body: signUpBody,
}).strict();

export const CreateOrUpdateSignUpSettingsInput = ServiceScopeInput.extend({
  ifMatch: ifMatchOptional,
  body: signUpBody,
}).strict();

export const GetDelegationSettingsEntityTagInput = ServiceScopeInput;
export const GetDelegationSettingsInput = ServiceScopeInput;

export const UpdateDelegationSettingsInput = ServiceScopeInput.extend({
  ifMatch,
  body: delegationBody,
}).strict();

export const CreateOrUpdateDelegationSettingsInput = ServiceScopeInput.extend({
  ifMatch: ifMatchOptional,
  body: delegationBody,
}).strict();

export const ListDelegationSettingsSecretsInput = ServiceScopeInput;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

function scopeOf(input: z.infer<typeof ServiceScopeInput>) {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function clientFor(options: ClientOptions): ApiManagementClient {
  return new ApiManagementClient(options);
}

export function createListPortalSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ListPortalSettingsInput>, PortalSettingsCollection> {
  return {
    name: "portal_settings_list",
    description:
      "List every portal setting (sign-in, sign-up, delegation) configured on an Azure API Management service instance.",
    method: "GET",
    path: `${SERVICE_PATH}/portalsettings`,
    operationId: "PortalSettings_ListByService",
    inputSchema: ListPortalSettingsInput,
    handler: async (input) => {
      const parsed = ListPortalSettingsInput.parse(input);
      return clientFor(options).listPortalSettings({
        ...scopeOf(parsed),
        filter: parsed.filter,
        top: parsed.top,
        skiptoken: parsed.skiptoken,
      });
    },
  };
}

export function createGetSignInSettingsEntityTagTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSignInSettingsEntityTagInput>, EntityTagResult> {
  return {
    name: "portal_signin_settings_entity_tag",
    description: "Read the ETag of the developer portal sign-in settings, useful for optimistic concurrency.",
    method: "HEAD",
    path: `${SERVICE_PATH}/portalsettings/signin`,
    operationId: "SignInSettings_GetEntityTag",
    inputSchema: GetSignInSettingsEntityTagInput,
    handler: async (input) => {
      const parsed = GetSignInSettingsEntityTagInput.parse(input);
      return clientFor(options).getSignInSettingsEntityTag(scopeOf(parsed));
    },
  };
}

export function createGetSignInSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSignInSettingsInput>, PortalSigninSettings> {
  return {
    name: "portal_signin_settings_get",
    description: "Get the developer portal sign-in settings of an API Management service.",
    method: "GET",
    path: `${SERVICE_PATH}/portalsettings/signin`,
    operationId: "SignInSettings_Get",
    inputSchema: GetSignInSettingsInput,
    handler: async (input) => {
      const parsed = GetSignInSettingsInput.parse(input);
      return clientFor(options).getSignInSettings(scopeOf(parsed));
    },
  };
}

export function createUpdateSignInSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateSignInSettingsInput>, ApiResponse> {
  return {
    name: "portal_signin_settings_update",
    description: "Update the developer portal sign-in settings with a PATCH request guarded by an If-Match ETag.",
    method: "PATCH",
    path: `${SERVICE_PATH}/portalsettings/signin`,
    operationId: "SignInSettings_Update",
    inputSchema: UpdateSignInSettingsInput,
    handler: async (input) => {
      const parsed = UpdateSignInSettingsInput.parse(input);
      const client = clientFor(options);
      await client.updateSignInSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalSigninSettings,
      });
      return { status: 204, etag: null, data: undefined };
    },
  };
}

export function createCreateOrUpdateSignInSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateOrUpdateSignInSettingsInput>, PortalSigninSettings> {
  return {
    name: "portal_signin_settings_create_or_update",
    description: "Create or replace the developer portal sign-in settings with a PUT request.",
    method: "PUT",
    path: `${SERVICE_PATH}/portalsettings/signin`,
    operationId: "SignInSettings_CreateOrUpdate",
    inputSchema: CreateOrUpdateSignInSettingsInput,
    handler: async (input) => {
      const parsed = CreateOrUpdateSignInSettingsInput.parse(input);
      return clientFor(options).createOrUpdateSignInSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalSigninSettings,
      });
    },
  };
}

export function createGetSignUpSettingsEntityTagTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSignUpSettingsEntityTagInput>, EntityTagResult> {
  return {
    name: "portal_signup_settings_entity_tag",
    description: "Read the ETag of the developer portal sign-up settings, useful for optimistic concurrency.",
    method: "HEAD",
    path: `${SERVICE_PATH}/portalsettings/signup`,
    operationId: "SignUpSettings_GetEntityTag",
    inputSchema: GetSignUpSettingsEntityTagInput,
    handler: async (input) => {
      const parsed = GetSignUpSettingsEntityTagInput.parse(input);
      return clientFor(options).getSignUpSettingsEntityTag(scopeOf(parsed));
    },
  };
}

export function createGetSignUpSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSignUpSettingsInput>, PortalSignupSettings> {
  return {
    name: "portal_signup_settings_get",
    description: "Get the developer portal sign-up settings, including terms-of-service configuration.",
    method: "GET",
    path: `${SERVICE_PATH}/portalsettings/signup`,
    operationId: "SignUpSettings_Get",
    inputSchema: GetSignUpSettingsInput,
    handler: async (input) => {
      const parsed = GetSignUpSettingsInput.parse(input);
      return clientFor(options).getSignUpSettings(scopeOf(parsed));
    },
  };
}

export function createUpdateSignUpSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateSignUpSettingsInput>, ApiResponse> {
  return {
    name: "portal_signup_settings_update",
    description: "Update the developer portal sign-up settings with a PATCH request guarded by an If-Match ETag.",
    method: "PATCH",
    path: `${SERVICE_PATH}/portalsettings/signup`,
    operationId: "SignUpSettings_Update",
    inputSchema: UpdateSignUpSettingsInput,
    handler: async (input) => {
      const parsed = UpdateSignUpSettingsInput.parse(input);
      const client = clientFor(options);
      await client.updateSignUpSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalSignupSettings,
      });
      return { status: 204, etag: null, data: undefined };
    },
  };
}

export function createCreateOrUpdateSignUpSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateOrUpdateSignUpSettingsInput>, PortalSignupSettings> {
  return {
    name: "portal_signup_settings_create_or_update",
    description: "Create or replace the developer portal sign-up settings with a PUT request.",
    method: "PUT",
    path: `${SERVICE_PATH}/portalsettings/signup`,
    operationId: "SignUpSettings_CreateOrUpdate",
    inputSchema: CreateOrUpdateSignUpSettingsInput,
    handler: async (input) => {
      const parsed = CreateOrUpdateSignUpSettingsInput.parse(input);
      return clientFor(options).createOrUpdateSignUpSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalSignupSettings,
      });
    },
  };
}

export function createGetDelegationSettingsEntityTagTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetDelegationSettingsEntityTagInput>, EntityTagResult> {
  return {
    name: "portal_delegation_settings_entity_tag",
    description: "Read the ETag of the developer portal delegation settings, useful for optimistic concurrency.",
    method: "HEAD",
    path: `${SERVICE_PATH}/portalsettings/delegation`,
    operationId: "DelegationSettings_GetEntityTag",
    inputSchema: GetDelegationSettingsEntityTagInput,
    handler: async (input) => {
      const parsed = GetDelegationSettingsEntityTagInput.parse(input);
      return clientFor(options).getDelegationSettingsEntityTag(scopeOf(parsed));
    },
  };
}

export function createGetDelegationSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetDelegationSettingsInput>, PortalDelegationSettings> {
  return {
    name: "portal_delegation_settings_get",
    description: "Get the developer portal delegation settings: delegation URL, subscription and sign-up delegation.",
    method: "GET",
    path: `${SERVICE_PATH}/portalsettings/delegation`,
    operationId: "DelegationSettings_Get",
    inputSchema: GetDelegationSettingsInput,
    handler: async (input) => {
      const parsed = GetDelegationSettingsInput.parse(input);
      return clientFor(options).getDelegationSettings(scopeOf(parsed));
    },
  };
}

export function createUpdateDelegationSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateDelegationSettingsInput>, ApiResponse> {
  return {
    name: "portal_delegation_settings_update",
    description: "Update the delegation settings with a PATCH request guarded by an If-Match ETag.",
    method: "PATCH",
    path: `${SERVICE_PATH}/portalsettings/delegation`,
    operationId: "DelegationSettings_Update",
    inputSchema: UpdateDelegationSettingsInput,
    handler: async (input) => {
      const parsed = UpdateDelegationSettingsInput.parse(input);
      const client = clientFor(options);
      await client.updateDelegationSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalDelegationSettings,
      });
      return { status: 204, etag: null, data: undefined };
    },
  };
}

export function createCreateOrUpdateDelegationSettingsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateOrUpdateDelegationSettingsInput>, PortalDelegationSettings> {
  return {
    name: "portal_delegation_settings_create_or_update",
    description: "Create or replace the delegation settings with a PUT request.",
    method: "PUT",
    path: `${SERVICE_PATH}/portalsettings/delegation`,
    operationId: "DelegationSettings_CreateOrUpdate",
    inputSchema: CreateOrUpdateDelegationSettingsInput,
    handler: async (input) => {
      const parsed = CreateOrUpdateDelegationSettingsInput.parse(input);
      return clientFor(options).createOrUpdateDelegationSettings({
        ...scopeOf(parsed),
        ifMatch: parsed.ifMatch,
        body: parsed.body as PortalDelegationSettings,
      });
    },
  };
}

export function createListDelegationSettingsSecretsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ListDelegationSettingsSecretsInput>, PortalSettingValidationKeyContract> {
  return {
    name: "portal_delegation_settings_list_secrets",
    description: "Retrieve the secret validation key of the delegation settings.",
    method: "POST",
    path: `${SERVICE_PATH}/portalsettings/delegation/listSecrets`,
    operationId: "DelegationSettings_ListSecrets",
    inputSchema: ListDelegationSettingsSecretsInput,
    handler: async (input) => {
      const parsed = ListDelegationSettingsSecretsInput.parse(input);
      return clientFor(options).listDelegationSettingsSecrets(scopeOf(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createListPortalSettingsTool() as McpTool<unknown, unknown>,
  createGetSignInSettingsEntityTagTool() as McpTool<unknown, unknown>,
  createGetSignInSettingsTool() as McpTool<unknown, unknown>,
  createUpdateSignInSettingsTool() as McpTool<unknown, unknown>,
  createCreateOrUpdateSignInSettingsTool() as McpTool<unknown, unknown>,
  createGetSignUpSettingsEntityTagTool() as McpTool<unknown, unknown>,
  createGetSignUpSettingsTool() as McpTool<unknown, unknown>,
  createUpdateSignUpSettingsTool() as McpTool<unknown, unknown>,
  createCreateOrUpdateSignUpSettingsTool() as McpTool<unknown, unknown>,
  createGetDelegationSettingsEntityTagTool() as McpTool<unknown, unknown>,
  createGetDelegationSettingsTool() as McpTool<unknown, unknown>,
  createUpdateDelegationSettingsTool() as McpTool<unknown, unknown>,
  createCreateOrUpdateDelegationSettingsTool() as McpTool<unknown, unknown>,
  createListDelegationSettingsSecretsTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
