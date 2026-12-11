import { z } from "zod";

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const PROVIDERS_PATH = `${SERVICE}/authorizationProviders`;
export const PROVIDER_PATH = `${PROVIDERS_PATH}/{authorizationProviderId}`;
export const AUTHORIZATIONS_PATH = `${PROVIDER_PATH}/authorizations`;
export const AUTHORIZATION_PATH = `${AUTHORIZATIONS_PATH}/{authorizationId}`;
export const LOGIN_LINKS_PATH = `${AUTHORIZATION_PATH}/getLoginLinks`;
export const CONSENT_CODE_PATH = `${AUTHORIZATION_PATH}/confirmConsentCode`;
export const ACCESS_POLICIES_PATH = `${AUTHORIZATION_PATH}/accessPolicies`;
export const ACCESS_POLICY_PATH = `${ACCESS_POLICIES_PATH}/{authorizationAccessPolicyId}`;

const identifier = (max: number, label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[0-9a-zA-Z._-]+$/)
    .describe(label);

const subscriptionId = identifier(256, "Microsoft Azure subscription identifier");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("Azure resource group name");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("API Management service name");
const authorizationProviderId = identifier(256, "Authorization provider identifier");
const authorizationId = identifier(256, "Authorization identifier");
const authorizationAccessPolicyId = identifier(256, "Authorization access policy identifier");
const ifMatch = z.string().min(1);
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version override (default 2023-03-01-preview)");
const filter = z.string().optional().describe("OData filter expression");
const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceShape = { subscriptionId, resourceGroupName, serviceName, apiVersion };
const providerShape = { ...serviceShape, authorizationProviderId };
const authorizationShape = { ...providerShape, authorizationId };
const accessPolicyShape = { ...authorizationShape, authorizationAccessPolicyId };
const pagingShape = { filter, top, skip };

const providerBody = z
  .object({
    properties: z
      .object({
        displayName: z.string().optional(),
        identityProvider: z.string().optional(),
        oauth2: z
          .object({
            redirectUrl: z.string().optional(),
            grantTypes: z.record(z.unknown()).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authorizationBody = z
  .object({
    properties: z
      .object({
        authorizationType: z.string().optional(),
        oauth2GrantType: z.string().optional(),
        parameters: z.record(z.string()).optional(),
        status: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const accessPolicyBody = z
  .object({
    properties: z
      .object({
        appIds: z.array(z.string()).nullable().optional(),
        objectId: z.string().optional(),
        tenantId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Strict Zod input schema of every MCP tool, keyed by tool name. */
export const INPUT_SCHEMAS = {
  authorization_provider_list_by_service: z.object({ ...serviceShape, ...pagingShape }).strict(),
  authorization_provider_get: z.object(providerShape).strict(),
  authorization_provider_create_or_update: z.object({ ...providerShape, body: providerBody, ifMatch: ifMatch.optional() }).strict(),
  authorization_provider_delete: z.object({ ...providerShape, ifMatch }).strict(),
  authorization_list_by_authorization_provider: z.object({ ...providerShape, ...pagingShape }).strict(),
  authorization_get: z.object(authorizationShape).strict(),
  authorization_create_or_update: z
    .object({ ...authorizationShape, body: authorizationBody, ifMatch: ifMatch.optional() })
    .strict(),
  authorization_delete: z.object({ ...authorizationShape, ifMatch }).strict(),
  authorization_login_links_post: z
    .object({
      ...authorizationShape,
      body: z.object({ postLoginRedirectUrl: z.string().optional() }).strict(),
    })
    .strict(),
  authorization_confirm_consent_code: z
    .object({ ...authorizationShape, body: z.object({ consentCode: z.string().optional() }).strict() })
    .strict(),
  authorization_access_policy_list_by_authorization: z.object({ ...authorizationShape, ...pagingShape }).strict(),
  authorization_access_policy_get: z.object(accessPolicyShape).strict(),
  authorization_access_policy_create_or_update: z
    .object({ ...accessPolicyShape, body: accessPolicyBody, ifMatch: ifMatch.optional() })
    .strict(),
  authorization_access_policy_delete: z.object({ ...accessPolicyShape, ifMatch }).strict(),
} as const;

export type ToolName = keyof typeof INPUT_SCHEMAS;
export type ToolInput<Name extends ToolName> = z.infer<(typeof INPUT_SCHEMAS)[Name]>;
