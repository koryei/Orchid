import { z } from "zod";
import {
  PortalSettingsClient,
  type ClientOptions,
  type PortalDelegationSettings,
  type PortalSettingValidationKeyContract,
  type PortalSettingsCollection,
  type PortalSigninSettings,
  type PortalSignupSettings,
} from "./client.js";

const ScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Override the API version, defaults to 2023-03-01-preview."),
};

const TermsOfUse = z
  .object({
    text: z.string().optional().describe("Terms of use text shown to the user."),
    href: z.string().optional().describe("Terms of use URL shown to the user."),
  })
  .strict();

const IdentityProvider = z
  .object({
    uri: z.string().optional().describe("Identity provider URI."),
    id: z.string().optional().describe("Identity provider registration identifier."),
  })
  .strict();

const SignInBody = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional(),
        termsOfUse: TermsOfUse.optional(),
        identityProviders: z.array(IdentityProvider).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const SignUpBody = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional(),
        termsOfUse: TermsOfUse.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const DelegationBody = z
  .object({
    properties: z
      .object({
        url: z.string().optional(),
        validationKey: z.string().optional(),
        subscriptions: z.object({ enabled: z.boolean().optional() }).strict().optional(),
        userRegistration: z
          .object({ enabled: z.boolean().optional(), termsOfUse: TermsOfUse.optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ScopeInput = z.object(ScopeShape).strict();
const SignInPatchInput = z
  .object({ ...ScopeShape, ifMatch: z.string().min(1), body: SignInBody })
  .strict();
const SignInPutInput = z
  .object({ ...ScopeShape, body: SignInBody, ifMatch: z.string().min(1).optional() })
  .strict();
const SignUpPatchInput = z
  .object({ ...ScopeShape, ifMatch: z.string().min(1), body: SignUpBody })
  .strict();
const SignUpPutInput = z
  .object({ ...ScopeShape, body: SignUpBody, ifMatch: z.string().min(1).optional() })
  .strict();
const DelegationPatchInput = z
  .object({ ...ScopeShape, ifMatch: z.string().min(1), body: DelegationBody })
  .strict();
const DelegationPutInput = z
  .object({ ...ScopeShape, body: DelegationBody, ifMatch: z.string().min(1).optional() })
  .strict();

export type ScopeInput = z.infer<typeof ScopeInput>;
export type SignInPatchInput = z.infer<typeof SignInPatchInput>;
export type SignInPutInput = z.infer<typeof SignInPutInput>;
export type SignUpPatchInput = z.infer<typeof SignUpPatchInput>;
export type SignUpPutInput = z.infer<typeof SignUpPutInput>;
export type DelegationPatchInput = z.infer<typeof DelegationPatchInput>;
export type DelegationPutInput = z.infer<typeof DelegationPutInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  handler(input: TInput): Promise<TOutput>;
}

export type AnyMcpTool = McpTool<unknown, unknown>;

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

function scopeOf(input: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function makeTool<TInput, TOutput>(
  definition: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  },
  run: (input: TInput, client: PortalSettingsClient) => Promise<TOutput>,
  options: ClientOptions
): McpTool<TInput, TOutput> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = definition.inputSchema.parse(input);
      const client = new PortalSettingsClient(options);
      return run(parsed, client);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): readonly AnyMcpTool[] {
  const listTool = makeTool(
    {
      name: "portal_settings_list",
      description:
        "List every portal setting (sign-in, sign-up, delegation) of an API Management service.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "PortalSettings_ListByService",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<PortalSettingsCollection> =>
      client.listPortalSettings(scopeOf(input), input.apiVersion),
    options
  );

  const signInTagTool = makeTool(
    {
      name: "sign_in_settings_get_entity_tag",
      description: "Read the ETag of the portal sign-in settings, required for conditional updates.",
      method: "HEAD",
      path: `${SERVICE_PATH}/signin`,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<string | undefined> =>
      client.getSignInEntityTag(scopeOf(input), input.apiVersion),
    options
  );

  const signInGetTool = makeTool(
    {
      name: "sign_in_settings_get",
      description:
        "Get the portal sign-in settings including terms of use and identity providers.",
      method: "GET",
      path: `${SERVICE_PATH}/signin`,
      operationId: "SignInSettings_Get",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<PortalSigninSettings> =>
      client.getSignIn(scopeOf(input), input.apiVersion),
    options
  );

  const signInPatchTool = makeTool(
    {
      name: "sign_in_settings_update",
      description: "Patch the portal sign-in settings using an If-Match entity tag.",
      method: "PATCH",
      path: `${SERVICE_PATH}/signin`,
      operationId: "SignInSettings_Update",
      inputSchema: SignInPatchInput,
    },
    (input, client): Promise<void> =>
      client.updateSignIn(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const signInPutTool = makeTool(
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or replace the portal sign-in settings.",
      method: "PUT",
      path: `${SERVICE_PATH}/signin`,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: SignInPutInput,
    },
    (input, client): Promise<PortalSigninSettings> =>
      client.createOrUpdateSignIn(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const signUpTagTool = makeTool(
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Read the ETag of the portal sign-up settings.",
      method: "HEAD",
      path: `${SERVICE_PATH}/signup`,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<string | undefined> =>
      client.getSignUpEntityTag(scopeOf(input), input.apiVersion),
    options
  );

  const signUpGetTool = makeTool(
    {
      name: "sign_up_settings_get",
      description: "Get the portal sign-up settings including terms of use.",
      method: "GET",
      path: `${SERVICE_PATH}/signup`,
      operationId: "SignUpSettings_Get",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<PortalSignupSettings> =>
      client.getSignUp(scopeOf(input), input.apiVersion),
    options
  );

  const signUpPatchTool = makeTool(
    {
      name: "sign_up_settings_update",
      description: "Patch the portal sign-up settings using an If-Match entity tag.",
      method: "PATCH",
      path: `${SERVICE_PATH}/signup`,
      operationId: "SignUpSettings_Update",
      inputSchema: SignUpPatchInput,
    },
    (input, client): Promise<void> =>
      client.updateSignUp(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const signUpPutTool = makeTool(
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or replace the portal sign-up settings.",
      method: "PUT",
      path: `${SERVICE_PATH}/signup`,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: SignUpPutInput,
    },
    (input, client): Promise<PortalSignupSettings> =>
      client.createOrUpdateSignUp(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const delegationTagTool = makeTool(
    {
      name: "delegation_settings_get_entity_tag",
      description: "Read the ETag of the portal delegation settings.",
      method: "HEAD",
      path: `${SERVICE_PATH}/delegation`,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<string | undefined> =>
      client.getDelegationEntityTag(scopeOf(input), input.apiVersion),
    options
  );

  const delegationGetTool = makeTool(
    {
      name: "delegation_settings_get",
      description:
        "Get the portal delegation settings for sign-in, sign-up and subscription flows.",
      method: "GET",
      path: `${SERVICE_PATH}/delegation`,
      operationId: "DelegationSettings_Get",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<PortalDelegationSettings> =>
      client.getDelegation(scopeOf(input), input.apiVersion),
    options
  );

  const delegationPatchTool = makeTool(
    {
      name: "delegation_settings_update",
      description: "Patch the portal delegation settings using an If-Match entity tag.",
      method: "PATCH",
      path: `${SERVICE_PATH}/delegation`,
      operationId: "DelegationSettings_Update",
      inputSchema: DelegationPatchInput,
    },
    (input, client): Promise<void> =>
      client.updateDelegation(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const delegationPutTool = makeTool(
    {
      name: "delegation_settings_create_or_update",
      description: "Create or replace the portal delegation settings.",
      method: "PUT",
      path: `${SERVICE_PATH}/delegation`,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: DelegationPutInput,
    },
    (input, client): Promise<PortalDelegationSettings> =>
      client.createOrUpdateDelegation(scopeOf(input), input.body, input.ifMatch, input.apiVersion),
    options
  );

  const delegationSecretsTool = makeTool(
    {
      name: "delegation_settings_list_secrets",
      description: "Fetch the delegation validation key used to verify portal callbacks.",
      method: "POST",
      path: `${SERVICE_PATH}/delegation/listSecrets`,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: ScopeInput,
    },
    (input, client): Promise<PortalSettingValidationKeyContract> =>
      client.listDelegationSecrets(scopeOf(input), input.apiVersion),
    options
  );

  return [
    listTool,
    signInTagTool,
    signInGetTool,
    signInPatchTool,
    signInPutTool,
    signUpTagTool,
    signUpGetTool,
    signUpPatchTool,
    signUpPutTool,
    delegationTagTool,
    delegationGetTool,
    delegationPatchTool,
    delegationPutTool,
    delegationSecretsTool,
  ];
}

export const MCP_TOOLS: readonly AnyMcpTool[] = createMcpTools();

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
