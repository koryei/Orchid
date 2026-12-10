import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Google Tag Manager API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tagmanager-v2-openapi";
const SERVER_VERSION = "0.0.1";

const PARENT = z
  .string()
  .min(1)
  .describe("GTM API relative path of the parent resource, e.g. accounts/{account_id}/containers/{container_id}.");
const ENTITY_PATH = z
  .string()
  .min(1)
  .describe(
    "GTM API relative path of the entity, e.g. accounts/{account_id}/containers/{container_id}/workspaces/{workspace_id}."
  );
const pageToken = z.string().optional().describe("Continuation token for fetching the next page of results.");

/** Google common query parameters shared by every operation. */
const commonShape: z.ZodRawShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project for quota and reports."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identifier of at most 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, e.g. media or multipart."),
  upload_protocol: z.string().optional().describe("Upload protocol for media, e.g. raw or multipart."),
};

interface ToolConfig {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params?: z.ZodRawShape;
  readonly hasBody?: boolean;
}

const bodyField = z.unknown().optional().describe("JSON request body matching the OpenAPI request schema.");

function buildSchema(config: ToolConfig): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { ...(config.params ?? {}), ...commonShape };
  if (config.hasBody) {
    shape.body = bodyField;
  }
  return z.object(shape).strict();
}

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

function pathPlaceholders(template: string): Set<string> {
  const names = new Set<string>();
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.add(name);
    }
  }
  return names;
}

function makeTool(client: OrchidClient, config: ToolConfig): McpTool {
  const schema = buildSchema(config);
  const placeholders = pathPlaceholders(config.path);
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return { content: [{ type: "text", text: parsed.error.message }], isError: true };
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of placeholders) {
        const value = values[name];
        if (typeof value === "string") {
          pathParams[name] = value;
        }
      }
      const query: QueryParams = {};
      for (const [key, value] of Object.entries(values)) {
        if (key === "body" || placeholders.has(key) || value === undefined) {
          continue;
        }
        const queryKey = key === "xgafv" ? "$.xgafv" : key;
        query[queryKey] = Array.isArray(value)
          ? (value as readonly (string | number | boolean)[])
          : (value as string | number | boolean);
      }
      try {
        const result = await client.call(config.method, config.path, {
          pathParams,
          query,
          body: values.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const TOOL_CONFIGS: readonly ToolConfig[] = [
  {
    name: "tagmanager_accounts_list",
    description: "Lists all GTM Accounts that a user has access to.",
    method: "GET",
    path: "/tagmanager/v2/accounts",
    operationId: "tagmanager.accounts.list",
    params: {
      includeGoogleTags: z.boolean().optional().describe("Also retrieve accounts associated with Google Tag when true."),
      pageToken,
    },
  },
  {
    name: "tagmanager_accounts_containers_lookup",
    description: "Looks up a Container by destination ID.",
    method: "GET",
    path: "/tagmanager/v2/accounts/containers:lookup",
    operationId: "tagmanager.accounts.containers.lookup",
    params: {
      destinationId: z.string().optional().describe("Destination ID linked to a GTM Container, e.g. AW-123456789."),
    },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_built_in_variables_list",
    description: "Lists all the enabled Built-In Variables of a GTM Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/built_in_variables",
    operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_built_in_variables_create",
    description: "Creates one or more GTM Built-In Variables.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/built_in_variables",
    operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.create",
    params: {
      parent: PARENT,
      type: z.array(z.string().min(1)).optional().describe("The types of built-in variables to enable."),
    },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_clients_list",
    description: "Lists all GTM Clients of a GTM container workspace.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/clients",
    operationId: "tagmanager.accounts.containers.workspaces.clients.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_clients_create",
    description: "Creates a GTM Client.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/clients",
    operationId: "tagmanager.accounts.containers.workspaces.clients.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_list",
    description: "Lists all Containers that belongs to a GTM Account.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/containers",
    operationId: "tagmanager.accounts.containers.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_create",
    description: "Creates a Container.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/containers",
    operationId: "tagmanager.accounts.containers.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_destinations_list",
    description: "Lists all Destinations linked to a GTM Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/destinations",
    operationId: "tagmanager.accounts.containers.destinations.list",
    params: { parent: PARENT },
  },
  {
    name: "tagmanager_accounts_containers_destinations_link",
    description: "Adds a Destination to this Container and removes it from the Container to which it is currently linked.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/destinations:link",
    operationId: "tagmanager.accounts.containers.destinations.link",
    params: {
      parent: PARENT,
      allowUserPermissionFeatureUpdate: z
        .boolean()
        .optional()
        .describe("Must be true to allow features.user_permissions to change from false to true."),
      destinationId: z.string().optional().describe("Destination ID to be linked to the current container."),
    },
  },
  {
    name: "tagmanager_accounts_containers_environments_list",
    description: "Lists all GTM Environments of a GTM Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/environments",
    operationId: "tagmanager.accounts.containers.environments.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_environments_create",
    description: "Creates a GTM Environment.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/environments",
    operationId: "tagmanager.accounts.containers.environments.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_folders_list",
    description: "Lists all GTM Folders of a Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/folders",
    operationId: "tagmanager.accounts.containers.workspaces.folders.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_folders_create",
    description: "Creates a GTM Folder.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/folders",
    operationId: "tagmanager.accounts.containers.workspaces.folders.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_gtag_config_list",
    description: "Lists all Google tag configs in a Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/gtag_config",
    operationId: "tagmanager.accounts.containers.workspaces.gtag_config.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_gtag_config_create",
    description: "Creates a Google tag config.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/gtag_config",
    operationId: "tagmanager.accounts.containers.workspaces.gtag_config.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_tags_list",
    description: "Lists all GTM Tags of a Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/tags",
    operationId: "tagmanager.accounts.containers.workspaces.tags.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_tags_create",
    description: "Creates a GTM Tag.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/tags",
    operationId: "tagmanager.accounts.containers.workspaces.tags.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_templates_list",
    description: "Lists all GTM Templates of a GTM container workspace.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/templates",
    operationId: "tagmanager.accounts.containers.workspaces.templates.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_templates_create",
    description: "Creates a GTM Custom Template.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/templates",
    operationId: "tagmanager.accounts.containers.workspaces.templates.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_transformations_list",
    description: "Lists all GTM Transformations of a GTM container workspace.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/transformations",
    operationId: "tagmanager.accounts.containers.workspaces.transformations.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_transformations_create",
    description: "Creates a GTM Transformation.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/transformations",
    operationId: "tagmanager.accounts.containers.workspaces.transformations.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_triggers_list",
    description: "Lists all GTM Triggers of a Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/triggers",
    operationId: "tagmanager.accounts.containers.workspaces.triggers.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_triggers_create",
    description: "Creates a GTM Trigger.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/triggers",
    operationId: "tagmanager.accounts.containers.workspaces.triggers.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_user_permissions_list",
    description: "List all users that have access to the account along with Account and Container user access.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/user_permissions",
    operationId: "tagmanager.accounts.user_permissions.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_user_permissions_create",
    description: "Creates a user's Account & Container access.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/user_permissions",
    operationId: "tagmanager.accounts.user_permissions.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_variables_list",
    description: "Lists all GTM Variables of a Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/variables",
    operationId: "tagmanager.accounts.containers.workspaces.variables.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_variables_create",
    description: "Creates a GTM Variable.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/variables",
    operationId: "tagmanager.accounts.containers.workspaces.variables.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_version_headers_list",
    description: "Lists all Container Versions of a GTM Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/version_headers",
    operationId: "tagmanager.accounts.containers.version_headers.list",
    params: {
      parent: PARENT,
      includeDeleted: z.boolean().optional().describe("Also retrieve deleted (archived) versions when true."),
      pageToken,
    },
  },
  {
    name: "tagmanager_accounts_containers_version_headers_latest",
    description: "Gets the latest container version header.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/version_headers:latest",
    operationId: "tagmanager.accounts.containers.version_headers.latest",
    params: { parent: PARENT },
  },
  {
    name: "tagmanager_accounts_containers_versions_live",
    description: "Gets the live (i.e. published) container version.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/versions:live",
    operationId: "tagmanager.accounts.containers.versions.live",
    params: { parent: PARENT },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_list",
    description: "Lists all Workspaces that belong to a GTM Container.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/workspaces",
    operationId: "tagmanager.accounts.containers.workspaces.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_create",
    description: "Creates a Workspace.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/workspaces",
    operationId: "tagmanager.accounts.containers.workspaces.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_zones_list",
    description: "Lists all GTM Zones of a GTM container workspace.",
    method: "GET",
    path: "/tagmanager/v2/{parent}/zones",
    operationId: "tagmanager.accounts.containers.workspaces.zones.list",
    params: { parent: PARENT, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_zones_create",
    description: "Creates a GTM Zone.",
    method: "POST",
    path: "/tagmanager/v2/{parent}/zones",
    operationId: "tagmanager.accounts.containers.workspaces.zones.create",
    params: { parent: PARENT },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_user_permissions_delete",
    description: "Removes a user from the account, revoking access to it and all of its containers.",
    method: "DELETE",
    path: "/tagmanager/v2/{path}",
    operationId: "tagmanager.accounts.user_permissions.delete",
    params: {
      path: ENTITY_PATH,
      type: z.array(z.string().min(1)).optional().describe("The types of built-in variables to delete."),
    },
  },
  {
    name: "tagmanager_accounts_user_permissions_get",
    description: "Gets a user's Account & Container access.",
    method: "GET",
    path: "/tagmanager/v2/{path}",
    operationId: "tagmanager.accounts.user_permissions.get",
    params: {
      path: ENTITY_PATH,
      containerVersionId: z
        .string()
        .optional()
        .describe("The GTM ContainerVersion ID. Specify published to retrieve the currently published version."),
    },
  },
  {
    name: "tagmanager_accounts_user_permissions_update",
    description: "Updates a user's Account & Container access.",
    method: "PUT",
    path: "/tagmanager/v2/{path}",
    operationId: "tagmanager.accounts.user_permissions.update",
    params: {
      path: ENTITY_PATH,
      fingerprint: z.string().optional().describe("Must match the fingerprint of the stored entity when provided."),
    },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_built_in_variables_revert",
    description: "Reverts changes to a GTM Built-In Variables in a GTM Workspace.",
    method: "POST",
    path: "/tagmanager/v2/{path}/built_in_variables:revert",
    operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.revert",
    params: {
      path: ENTITY_PATH,
      type: z.string().optional().describe("The type of built-in variable to revert."),
    },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_getStatus",
    description: "Finds conflicting and modified entities in the workspace.",
    method: "GET",
    path: "/tagmanager/v2/{path}/status",
    operationId: "tagmanager.accounts.containers.workspaces.getStatus",
    params: { path: ENTITY_PATH },
  },
  {
    name: "tagmanager_accounts_containers_combine",
    description: "Combines Containers.",
    method: "POST",
    path: "/tagmanager/v2/{path}:combine",
    operationId: "tagmanager.accounts.containers.combine",
    params: {
      path: ENTITY_PATH,
      allowUserPermissionFeatureUpdate: z
        .boolean()
        .optional()
        .describe("Must be true to allow features.user_permissions to change from false to true."),
      containerId: z.string().optional().describe("ID of container that will be merged into the current container."),
      settingSource: z
        .enum(["settingSourceUnspecified", "current", "other"])
        .optional()
        .describe("Specify the source of config setting after combine."),
    },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_create_version",
    description: "Creates a Container Version from the entities present in the workspace and deletes the workspace.",
    method: "POST",
    path: "/tagmanager/v2/{path}:create_version",
    operationId: "tagmanager.accounts.containers.workspaces.create_version",
    params: { path: ENTITY_PATH },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_folders_entities",
    description: "List all entities in a GTM Folder.",
    method: "POST",
    path: "/tagmanager/v2/{path}:entities",
    operationId: "tagmanager.accounts.containers.workspaces.folders.entities",
    params: { path: ENTITY_PATH, pageToken },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_folders_move_entities_to_folder",
    description: "Moves entities to a GTM Folder, or out of the folder when the folder id equals 0.",
    method: "POST",
    path: "/tagmanager/v2/{path}:move_entities_to_folder",
    operationId: "tagmanager.accounts.containers.workspaces.folders.move_entities_to_folder",
    params: {
      path: ENTITY_PATH,
      tagId: z.array(z.string().min(1)).optional().describe("The tags to be moved to the folder."),
      triggerId: z.array(z.string().min(1)).optional().describe("The triggers to be moved to the folder."),
      variableId: z.array(z.string().min(1)).optional().describe("The variables to be moved to the folder."),
    },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_move_tag_id",
    description: "Move Tag ID out of a Container.",
    method: "POST",
    path: "/tagmanager/v2/{path}:move_tag_id",
    operationId: "tagmanager.accounts.containers.move_tag_id",
    params: {
      path: ENTITY_PATH,
      allowUserPermissionFeatureUpdate: z
        .boolean()
        .optional()
        .describe("Must be true to allow features.user_permissions to change from false to true."),
      copySettings: z.boolean().optional().describe("Whether to copy tag settings from this tag to the new tag."),
      copyTermsOfService: z
        .boolean()
        .optional()
        .describe("Must be true to accept all terms of service agreements copied from the current tag."),
      copyUsers: z.boolean().optional().describe("Whether to copy users from this tag to the new tag."),
      tagId: z.string().optional().describe("Tag ID to be removed from the current Container."),
      tagName: z.string().optional().describe("The name for the newly created tag."),
    },
  },
  {
    name: "tagmanager_accounts_containers_versions_publish",
    description: "Publishes a Container Version.",
    method: "POST",
    path: "/tagmanager/v2/{path}:publish",
    operationId: "tagmanager.accounts.containers.versions.publish",
    params: {
      path: ENTITY_PATH,
      fingerprint: z.string().optional().describe("Must match the fingerprint of the container version in storage."),
    },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_quick_preview",
    description: "Quick previews a workspace by creating a fake container version from all its entities.",
    method: "POST",
    path: "/tagmanager/v2/{path}:quick_preview",
    operationId: "tagmanager.accounts.containers.workspaces.quick_preview",
    params: { path: ENTITY_PATH },
  },
  {
    name: "tagmanager_accounts_containers_environments_reauthorize",
    description: "Re-generates the authorization code for a GTM Environment.",
    method: "POST",
    path: "/tagmanager/v2/{path}:reauthorize",
    operationId: "tagmanager.accounts.containers.environments.reauthorize",
    params: { path: ENTITY_PATH },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_resolve_conflict",
    description: "Resolves a merge conflict for a workspace entity by updating it to the resolved entity.",
    method: "POST",
    path: "/tagmanager/v2/{path}:resolve_conflict",
    operationId: "tagmanager.accounts.containers.workspaces.resolve_conflict",
    params: {
      path: ENTITY_PATH,
      fingerprint: z
        .string()
        .optional()
        .describe("Must match the fingerprint of the entity_in_workspace in the merge conflict."),
    },
    hasBody: true,
  },
  {
    name: "tagmanager_accounts_containers_workspaces_zones_revert",
    description: "Reverts changes to a GTM Zone in a GTM Workspace.",
    method: "POST",
    path: "/tagmanager/v2/{path}:revert",
    operationId: "tagmanager.accounts.containers.workspaces.zones.revert",
    params: {
      path: ENTITY_PATH,
      fingerprint: z.string().optional().describe("Must match the fingerprint of the zone in storage when provided."),
    },
  },
  {
    name: "tagmanager_accounts_containers_versions_set_latest",
    description: "Sets the latest version used for synchronization of workspaces when detecting conflicts and errors.",
    method: "POST",
    path: "/tagmanager/v2/{path}:set_latest",
    operationId: "tagmanager.accounts.containers.versions.set_latest",
    params: { path: ENTITY_PATH },
  },
  {
    name: "tagmanager_accounts_containers_snippet",
    description: "Gets the tagging snippet for a Container.",
    method: "GET",
    path: "/tagmanager/v2/{path}:snippet",
    operationId: "tagmanager.accounts.containers.snippet",
    params: { path: ENTITY_PATH },
  },
  {
    name: "tagmanager_accounts_containers_workspaces_sync",
    description:
      "Syncs a workspace to the latest container version, updating unmodified entities and displaying conflicts for modified ones.",
    method: "POST",
    path: "/tagmanager/v2/{path}:sync",
    operationId: "tagmanager.accounts.containers.workspaces.sync",
    params: { path: ENTITY_PATH },
  },
  {
    name: "tagmanager_accounts_containers_versions_undelete",
    description: "Undeletes a Container Version.",
    method: "POST",
    path: "/tagmanager/v2/{path}:undelete",
    operationId: "tagmanager.accounts.containers.versions.undelete",
    params: { path: ENTITY_PATH },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_CONFIGS.map((config) => makeTool(client, config));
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
