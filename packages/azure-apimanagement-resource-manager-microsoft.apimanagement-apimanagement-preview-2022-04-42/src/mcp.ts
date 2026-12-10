import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  PATHS,
  type ClientOptions,
  type RequestOptions,
  type ServiceParams,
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

/** Semantic MCP server exposing every operation of the API Management PortalSettings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-42";
const SERVER_VERSION = "2022-04-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client-level subscription");

const serviceScope = {
  subscriptionId,
  resourceGroupName: z.string().min(1).describe("Resource group that hosts the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const settingsBody = z
  .record(z.string(), z.unknown())
  .describe("Portal settings properties payload sent as the JSON request body");

const readSchema = z.object(serviceScope).strict();
const writeSchema = z
  .object({
    ...serviceScope,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag from the matching HEAD request, sent as the If-Match header"),
    body: settingsBody,
  })
  .strict();

interface ReadInput {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface WriteInput extends ReadInput {
  readonly ifMatch?: string;
  readonly body: Readonly<Record<string, unknown>>;
}

function toParams(input: ReadInput): ServiceParams {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function toOptions(input: { readonly ifMatch?: string }): RequestOptions {
  return input.ifMatch === undefined ? {} : { ifMatch: input.ifMatch };
}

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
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
        "List every portal setting (sign-in, sign-up, delegation) defined for an API Management service instance.",
      method: "GET",
      path: PATHS.portalSettings,
      operationId: "PortalSettings_ListByService",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.portalSettingsListByService(toParams(parsed))),
    },
    {
      name: "sign_in_settings_get_entity_tag",
      description: "Get the ETag (entity state version) of the developer portal sign-in settings.",
      method: "HEAD",
      path: PATHS.signIn,
      operationId: "SignInSettings_GetEntityTag",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.signInSettingsGetEntityTag(toParams(parsed))),
    },
    {
      name: "sign_in_settings_get",
      description: "Get the sign-in settings of the developer portal.",
      method: "GET",
      path: PATHS.signIn,
      operationId: "SignInSettings_Get",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed: ReadInput) => client.signInSettingsGet(toParams(parsed))),
    },
    {
      name: "sign_in_settings_update",
      description: "Update the sign-in settings of the developer portal (requires the current ETag).",
      method: "PATCH",
      path: PATHS.signIn,
      operationId: "SignInSettings_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.signInSettingsUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or update the sign-in settings of the developer portal.",
      method: "PUT",
      path: PATHS.signIn,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.signInSettingsCreateOrUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "sign_up_settings_get_entity_tag",
      description: "Get the ETag (entity state version) of the developer portal sign-up settings.",
      method: "HEAD",
      path: PATHS.signUp,
      operationId: "SignUpSettings_GetEntityTag",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.signUpSettingsGetEntityTag(toParams(parsed))),
    },
    {
      name: "sign_up_settings_get",
      description: "Get the sign-up settings of the developer portal.",
      method: "GET",
      path: PATHS.signUp,
      operationId: "SignUpSettings_Get",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed: ReadInput) => client.signUpSettingsGet(toParams(parsed))),
    },
    {
      name: "sign_up_settings_update",
      description: "Update the sign-up settings of the developer portal (requires the current ETag).",
      method: "PATCH",
      path: PATHS.signUp,
      operationId: "SignUpSettings_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.signUpSettingsUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or update the sign-up settings of the developer portal.",
      method: "PUT",
      path: PATHS.signUp,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.signUpSettingsCreateOrUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "delegation_settings_get_entity_tag",
      description: "Get the ETag (entity state version) of the developer portal delegation settings.",
      method: "HEAD",
      path: PATHS.delegation,
      operationId: "DelegationSettings_GetEntityTag",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.delegationSettingsGetEntityTag(toParams(parsed))),
    },
    {
      name: "delegation_settings_get",
      description: "Get the delegation settings of the developer portal.",
      method: "GET",
      path: PATHS.delegation,
      operationId: "DelegationSettings_Get",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.delegationSettingsGet(toParams(parsed))),
    },
    {
      name: "delegation_settings_update",
      description: "Update the delegation settings of the developer portal (requires the current ETag).",
      method: "PATCH",
      path: PATHS.delegation,
      operationId: "DelegationSettings_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.delegationSettingsUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or update the delegation settings of the developer portal.",
      method: "PUT",
      path: PATHS.delegation,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed: WriteInput) =>
          client.delegationSettingsCreateOrUpdate(toParams(parsed), parsed.body, toOptions(parsed))
        ),
    },
    {
      name: "delegation_settings_list_secrets",
      description: "Get the secret validation key of the delegation settings.",
      method: "POST",
      path: PATHS.delegationSecrets,
      operationId: "DelegationSettings_ListSecrets",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed: ReadInput) => client.delegationSettingsListSecrets(toParams(parsed))),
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
