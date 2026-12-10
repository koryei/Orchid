import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalDelegationSettings,
  type PortalSettingValidationKeyContract,
  type PortalSettingsCollection,
  type PortalSigninSettings,
  type PortalSignupSettings,
  type ServicePathParams,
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

/** Semantic MCP server exposing every operation of the PortalSettings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-34";
const SERVER_VERSION = "2020-06-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SETTINGS_PATH = `${SERVICE_PATH}/portalsettings`;

const pathParams = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const servicePathSchema = z.object(pathParams).strict();

const ifMatchSchema = z.string().min(1).describe("ETag of the current entity (If-Match header)");

const ifMatchRequiredSchema = z.object({ ...pathParams, ifMatch: ifMatchSchema }).strict();

const ifMatchOptionalSchema = z
  .object({ ...pathParams, ifMatch: ifMatchSchema.optional() })
  .strict();

const signInSettingsSchema = z
  .object({
    enabled: z.boolean().optional().describe("Redirect anonymous users to the sign-in page"),
  })
  .strict();

const termsOfServiceSchema = z
  .object({
    text: z.string().optional().describe("Terms of service text"),
    enabled: z.boolean().optional().describe("Whether terms of service are displayed"),
    consentRequired: z.boolean().optional().describe("Whether consent is required before sign-up"),
  })
  .strict();

const signUpSettingsSchema = z
  .object({
    enabled: z.boolean().optional().describe("Redirect anonymous users to the sign-up page"),
    termsOfService: termsOfServiceSchema.optional(),
  })
  .strict();

const subscriptionDelegationSchema = z
  .object({ enabled: z.boolean().optional().describe("Delegate subscription management") })
  .strict();

const registrationDelegationSchema = z
  .object({ enabled: z.boolean().optional().describe("Delegate user registration") })
  .strict();

const delegationSettingsSchema = z
  .object({
    url: z.string().optional().describe("Delegation endpoint URL"),
    validationKey: z.string().optional().describe("Validation key of the delegation endpoint"),
    subscriptions: subscriptionDelegationSchema.optional(),
    userRegistration: registrationDelegationSchema.optional(),
  })
  .strict();

const signInBodySchema = z.object({ ...pathParams, ifMatch: ifMatchSchema.optional(), body: signInSettingsSchema }).strict();
const signInPatchSchema = z.object({ ...pathParams, ifMatch: ifMatchSchema, body: signInSettingsSchema }).strict();
const signUpBodySchema = z.object({ ...pathParams, ifMatch: ifMatchSchema.optional(), body: signUpSettingsSchema }).strict();
const signUpPatchSchema = z.object({ ...pathParams, ifMatch: ifMatchSchema, body: signUpSettingsSchema }).strict();
const delegationBodySchema = z
  .object({ ...pathParams, ifMatch: ifMatchSchema.optional(), body: delegationSettingsSchema })
  .strict();
const delegationPatchSchema = z
  .object({ ...pathParams, ifMatch: ifMatchSchema, body: delegationSettingsSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function serviceParams(parsed: ServicePathParams): ServicePathParams {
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
      description: "Lists a collection of portal settings defined within a service instance.",
      method: "GET",
      path: SETTINGS_PATH,
      operationId: "PortalSettings_ListByService",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed): Promise<PortalSettingsCollection> =>
          client.portalSettingsListByService(serviceParams(parsed))
        ),
    },
    {
      name: "sign_in_settings_get_entity_tag",
      description: "Gets the entity state (ETag) of the sign-in settings.",
      method: "HEAD",
      path: `${SETTINGS_PATH}/signin`,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed) => client.signInSettingsGetEntityTag(serviceParams(parsed))),
    },
    {
      name: "sign_in_settings_get",
      description: "Get sign-in settings for the developer portal.",
      method: "GET",
      path: `${SETTINGS_PATH}/signin`,
      operationId: "SignInSettings_Get",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsGet(serviceParams(parsed))
        ),
    },
    {
      name: "sign_in_settings_update",
      description: "Update sign-in settings (requires If-Match ETag).",
      method: "PATCH",
      path: `${SETTINGS_PATH}/signin`,
      operationId: "SignInSettings_Update",
      inputSchema: signInPatchSchema,
      handler: (input) =>
        run(signInPatchSchema, input, async (parsed) => {
          await client.signInSettingsUpdate(
            { ...serviceParams(parsed), ifMatch: parsed.ifMatch },
            parsed.body
          );
          return { updated: true };
        }),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or update sign-in settings.",
      method: "PUT",
      path: `${SETTINGS_PATH}/signin`,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signInBodySchema,
      handler: (input) =>
        run(signInBodySchema, input, (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsCreateOrUpdate(
            { ...serviceParams(parsed), ifMatch: parsed.ifMatch },
            parsed.body
          )
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Gets the entity state (ETag) of the sign-up settings.",
      method: "HEAD",
      path: `${SETTINGS_PATH}/signup`,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed) => client.signUpSettingsGetEntityTag(serviceParams(parsed))),
    },
    {
      name: "sign_up_settings_get",
      description: "Get sign-up settings for the developer portal.",
      method: "GET",
      path: `${SETTINGS_PATH}/signup`,
      operationId: "SignUpSettings_Get",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsGet(serviceParams(parsed))
        ),
    },
    {
      name: "sign_up_settings_update",
      description: "Update sign-up settings (requires If-Match ETag).",
      method: "PATCH",
      path: `${SETTINGS_PATH}/signup`,
      operationId: "SignUpSettings_Update",
      inputSchema: signUpPatchSchema,
      handler: (input) =>
        run(signUpPatchSchema, input, async (parsed) => {
          await client.signUpSettingsUpdate({ ...serviceParams(parsed), ifMatch: parsed.ifMatch }, parsed.body);
          return { updated: true };
        }),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or update sign-up settings.",
      method: "PUT",
      path: `${SETTINGS_PATH}/signup`,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signUpBodySchema,
      handler: (input) =>
        run(signUpBodySchema, input, (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsCreateOrUpdate(
            { ...serviceParams(parsed), ifMatch: parsed.ifMatch },
            parsed.body
          )
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: "Gets the entity state (ETag) of the delegation settings.",
      method: "HEAD",
      path: `${SETTINGS_PATH}/delegation`,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed) => client.delegationSettingsGetEntityTag(serviceParams(parsed))),
    },
    {
      name: "delegation_settings_get",
      description: "Get delegation settings for the developer portal.",
      method: "GET",
      path: `${SETTINGS_PATH}/delegation`,
      operationId: "DelegationSettings_Get",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsGet(serviceParams(parsed))
        ),
    },
    {
      name: "delegation_settings_update",
      description: "Update delegation settings (requires If-Match ETag).",
      method: "PATCH",
      path: `${SETTINGS_PATH}/delegation`,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationPatchSchema,
      handler: (input) =>
        run(delegationPatchSchema, input, async (parsed) => {
          await client.delegationSettingsUpdate(
            { ...serviceParams(parsed), ifMatch: parsed.ifMatch },
            parsed.body
          );
          return { updated: true };
        }),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or update delegation settings.",
      method: "PUT",
      path: `${SETTINGS_PATH}/delegation`,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationBodySchema,
      handler: (input) =>
        run(delegationBodySchema, input, (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsCreateOrUpdate(
            { ...serviceParams(parsed), ifMatch: parsed.ifMatch },
            parsed.body
          )
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: "Gets the secret validation key of the delegation settings.",
      method: "POST",
      path: `${SETTINGS_PATH}/delegation/listSecrets`,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, (parsed): Promise<PortalSettingValidationKeyContract> =>
          client.delegationSettingsListSecrets(serviceParams(parsed))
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

export type { ClientOptions, ServicePathParams };
