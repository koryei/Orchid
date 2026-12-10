import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Portal Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-37";
const SERVER_VERSION = "0.0.1";

const PORTAL_SETTINGS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";
const SIGN_IN_SETTINGS = `${PORTAL_SETTINGS}/signin`;
const SIGN_UP_SETTINGS = `${PORTAL_SETTINGS}/signup`;
const DELEGATION_SETTINGS = `${PORTAL_SETTINGS}/delegation`;
const DELEGATION_SECRETS = `${DELEGATION_SETTINGS}/listSecrets`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
  apiVersion: z.string().min(1).optional().describe("ARM api-version override"),
};

const settingsBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .describe("Portal settings contract payload");

const serviceSchema = z.object(serviceFields).strict();
const putSchema = z
  .object({ ...serviceFields, body: settingsBody, ifMatch: z.string().min(1).optional() })
  .strict();
const patchSchema = z
  .object({ ...serviceFields, body: settingsBody, ifMatch: z.string().min(1) })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function serviceParams(parsed: z.infer<typeof serviceSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "portal_settings_list_by_service",
      description: "Lists the portal settings defined within a service instance (GET portalsettings).",
      method: "GET",
      path: PORTAL_SETTINGS,
      operationId: "PortalSettings_ListByService",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, (parsed) => client.listPortalSettings(serviceParams(parsed))),
    },
    {
      name: "sign_in_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the Sign-In settings (HEAD portalsettings/signin).",
      method: "HEAD",
      path: SIGN_IN_SETTINGS,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed) => client.getSignInSettingsEntityTag(serviceParams(parsed))),
    },
    {
      name: "sign_in_settings_get",
      description: "Get the Sign-In settings of the developer portal (GET portalsettings/signin).",
      method: "GET",
      path: SIGN_IN_SETTINGS,
      operationId: "SignInSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, (parsed) => client.getSignInSettings(serviceParams(parsed))),
    },
    {
      name: "sign_in_settings_update",
      description: "Update the Sign-In settings (PATCH portalsettings/signin).",
      method: "PATCH",
      path: SIGN_IN_SETTINGS,
      operationId: "SignInSettings_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) => {
          await client.updateSignInSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
        }),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or update the Sign-In settings (PUT portalsettings/signin).",
      method: "PUT",
      path: SIGN_IN_SETTINGS,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, (parsed) =>
          client.createOrUpdateSignInSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the Sign-Up settings (HEAD portalsettings/signup).",
      method: "HEAD",
      path: SIGN_UP_SETTINGS,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed) => client.getSignUpSettingsEntityTag(serviceParams(parsed))),
    },
    {
      name: "sign_up_settings_get",
      description: "Get the Sign-Up settings of the developer portal (GET portalsettings/signup).",
      method: "GET",
      path: SIGN_UP_SETTINGS,
      operationId: "SignUpSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, (parsed) => client.getSignUpSettings(serviceParams(parsed))),
    },
    {
      name: "sign_up_settings_update",
      description: "Update the Sign-Up settings (PATCH portalsettings/signup).",
      method: "PATCH",
      path: SIGN_UP_SETTINGS,
      operationId: "SignUpSettings_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) => {
          await client.updateSignUpSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
        }),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or update the Sign-Up settings (PUT portalsettings/signup).",
      method: "PUT",
      path: SIGN_UP_SETTINGS,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, (parsed) =>
          client.createOrUpdateSignUpSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: "Gets the entity state (Etag) version of the Delegation settings (HEAD portalsettings/delegation).",
      method: "HEAD",
      path: DELEGATION_SETTINGS,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed) => client.getDelegationSettingsEntityTag(serviceParams(parsed))),
    },
    {
      name: "delegation_settings_get",
      description: "Get the Delegation settings of the developer portal (GET portalsettings/delegation).",
      method: "GET",
      path: DELEGATION_SETTINGS,
      operationId: "DelegationSettings_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed) => client.getDelegationSettings(serviceParams(parsed))),
    },
    {
      name: "delegation_settings_update",
      description: "Update the Delegation settings (PATCH portalsettings/delegation).",
      method: "PATCH",
      path: DELEGATION_SETTINGS,
      operationId: "DelegationSettings_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) => {
          await client.updateDelegationSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
        }),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or update the Delegation settings (PUT portalsettings/delegation).",
      method: "PUT",
      path: DELEGATION_SETTINGS,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, (parsed) =>
          client.createOrUpdateDelegationSettings({
            ...serviceParams(parsed),
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: "Gets the secret validation key of the Delegation settings (POST portalsettings/delegation/listSecrets).",
      method: "POST",
      path: DELEGATION_SECRETS,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, (parsed) => client.listDelegationSecrets(serviceParams(parsed))),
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

export type { ClientOptions };
