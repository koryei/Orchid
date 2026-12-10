import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalDelegationSettings,
  type PortalSettingValidationKeyContract,
  type PortalSigninSettings,
  type PortalSignupSettings,
  type ServiceScope,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-28";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const ifMatch = z.string().min(1).optional().describe("If-Match entity tag for conditional requests");

const signinSettings = z
  .object({ enabled: z.boolean().optional().describe("Whether the Sign-In page is enabled") })
  .strict();

const signupSettings = z
  .object({
    enabled: z.boolean().optional().describe("Whether the Sign-Up page is enabled"),
    termsOfService: z
      .object({
        text: z.string().optional().describe("Terms of service text"),
        url: z.string().optional().describe("Terms of service URL"),
      })
      .strict()
      .optional()
      .describe("Terms of service presented to developers"),
  })
  .strict();

const delegationSettings = z
  .object({
    url: z.string().optional().describe("Delegation endpoint URL"),
    validationKey: z.string().optional().describe("Validation key of the delegation endpoint"),
    subscriptions: z
      .object({ enabled: z.boolean().optional().describe("Whether subscription delegation is enabled") })
      .strict()
      .optional(),
    userRegistration: z
      .object({ enabled: z.boolean().optional().describe("Whether user registration delegation is enabled") })
      .strict()
      .optional(),
  })
  .strict();

const scopeOnly = z.object({ ...scopeShape, ifMatch }).strict();

const signinRead = z.object({ ...scopeShape }).strict();
const signinWrite = z.object({ ...scopeShape, ifMatch, body: signinSettings }).strict();
const signinPut = z.object({ ...scopeShape, ifMatch, body: signinSettings }).strict();
const signupWrite = z.object({ ...scopeShape, ifMatch, body: signupSettings }).strict();
const delegationWrite = z.object({ ...scopeShape, ifMatch, body: delegationSettings }).strict();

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

function scopeOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): ServiceScope {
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
      name: "sign_in_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the SignInSettings via HEAD .../portalsettings/signin.",
      method: "HEAD",
      path: `${SERVICE_PATH}/portalsettings/signin`,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<string | null> =>
          client.signInSettingsGetEntityTag(scopeOf(parsed))
        ),
    },
    {
      name: "sign_in_settings_get",
      description: "Get Sign In Settings for the Portal via GET .../portalsettings/signin.",
      method: "GET",
      path: `${SERVICE_PATH}/portalsettings/signin`,
      operationId: "SignInSettings_Get",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsGet(scopeOf(parsed))
        ),
    },
    {
      name: "sign_in_settings_update",
      description: "Update Sign-In settings via PATCH .../portalsettings/signin.",
      method: "PATCH",
      path: `${SERVICE_PATH}/portalsettings/signin`,
      operationId: "SignInSettings_Update",
      inputSchema: signinWrite,
      handler: (input) =>
        run(signinWrite, input, async (parsed): Promise<string> => {
          await client.signInSettingsUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or Update Sign-In settings via PUT .../portalsettings/signin.",
      method: "PUT",
      path: `${SERVICE_PATH}/portalsettings/signin`,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signinPut,
      handler: (input) =>
        run(signinPut, input, async (parsed): Promise<PortalSigninSettings> =>
          client.signInSettingsCreateOrUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the SignUpSettings via HEAD .../portalsettings/signup.",
      method: "HEAD",
      path: `${SERVICE_PATH}/portalsettings/signup`,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<string | null> =>
          client.signUpSettingsGetEntityTag(scopeOf(parsed))
        ),
    },
    {
      name: "sign_up_settings_get",
      description: "Get Sign Up Settings for the Portal via GET .../portalsettings/signup.",
      method: "GET",
      path: `${SERVICE_PATH}/portalsettings/signup`,
      operationId: "SignUpSettings_Get",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsGet(scopeOf(parsed))
        ),
    },
    {
      name: "sign_up_settings_update",
      description: "Update Sign-Up settings via PATCH .../portalsettings/signup.",
      method: "PATCH",
      path: `${SERVICE_PATH}/portalsettings/signup`,
      operationId: "SignUpSettings_Update",
      inputSchema: signupWrite,
      handler: (input) =>
        run(signupWrite, input, async (parsed): Promise<string> => {
          await client.signUpSettingsUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or Update Sign-Up settings via PUT .../portalsettings/signup.",
      method: "PUT",
      path: `${SERVICE_PATH}/portalsettings/signup`,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signupWrite,
      handler: (input) =>
        run(signupWrite, input, async (parsed): Promise<PortalSignupSettings> =>
          client.signUpSettingsCreateOrUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: "Gets the entity state (Etag) of the DelegationSettings via HEAD .../portalsettings/delegation.",
      method: "HEAD",
      path: `${SERVICE_PATH}/portalsettings/delegation`,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: scopeOnly,
      handler: (input) =>
        run(scopeOnly, input, async (parsed): Promise<string | null> =>
          client.delegationSettingsGetEntityTag(scopeOf(parsed))
        ),
    },
    {
      name: "delegation_settings_get",
      description: "Get Delegation Settings for the Portal via GET .../portalsettings/delegation.",
      method: "GET",
      path: `${SERVICE_PATH}/portalsettings/delegation`,
      operationId: "DelegationSettings_Get",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsGet(scopeOf(parsed))
        ),
    },
    {
      name: "delegation_settings_update",
      description: "Update Delegation settings via PATCH .../portalsettings/delegation.",
      method: "PATCH",
      path: `${SERVICE_PATH}/portalsettings/delegation`,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationWrite,
      handler: (input) =>
        run(delegationWrite, input, async (parsed): Promise<string> => {
          await client.delegationSettingsUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or Update Delegation settings via PUT .../portalsettings/delegation.",
      method: "PUT",
      path: `${SERVICE_PATH}/portalsettings/delegation`,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationWrite,
      handler: (input) =>
        run(delegationWrite, input, async (parsed): Promise<PortalDelegationSettings> =>
          client.delegationSettingsCreateOrUpdate(scopeOf(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: "Gets the secret validation key via POST .../portalsettings/delegation/listSecrets.",
      method: "POST",
      path: `${SERVICE_PATH}/portalsettings/delegation/listSecrets`,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: signinRead,
      handler: (input) =>
        run(signinRead, input, async (parsed): Promise<PortalSettingValidationKeyContract> =>
          client.delegationSettingsListSecrets(scopeOf(parsed))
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
