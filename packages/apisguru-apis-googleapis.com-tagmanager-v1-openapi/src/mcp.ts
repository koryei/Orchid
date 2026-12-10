import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Container,
  type ContainerVersion,
  type CreateContainerVersionRequestVersionOptions,
  type Environment,
  type Folder,
  type Tag,
  type Trigger,
  type UserAccess,
  type Variable,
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

/** Semantic MCP server exposing every operation of the Google Tag Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tagmanager-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every Google Tag Manager v1 operation. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string for quota purposes, at most 40 characters."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. media, multipart)."),
};

const accountId = z.string().min(1).describe("The GTM Account ID.");
const containerId = z.string().min(1).describe("The GTM Container ID.");
const environmentId = z.string().min(1).describe("The GTM Environment ID.");
const folderId = z.string().min(1).describe("The GTM Folder ID.");
const tagId = z.string().min(1).describe("The GTM Tag ID.");
const triggerId = z.string().min(1).describe("The GTM Trigger ID.");
const variableId = z.string().min(1).describe("The GTM Variable ID.");
const containerVersionId = z.string().min(1).describe("The GTM Container Version ID.");
const permissionId = z.string().min(1).describe("The GTM User ID.");
const fingerprint = z
  .string()
  .optional()
  .describe("When provided, this fingerprint must match the fingerprint of the stored resource.");

function params(shape: z.ZodRawShape): z.ZodObject<z.ZodRawShape, "strict"> {
  return z.object({ ...commonQueryShape, ...shape }).strict();
}

function jsonBody<T extends object>(description: string): z.ZodType<T> {
  return z
    .custom<T>(
      (value) => typeof value === "object" && value !== null && !Array.isArray(value),
      { message: "Expected a JSON object body" }
    )
    .describe(description);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly run: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const op = <Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (parsed) => def.run(client, parsed)),
  });

  return [
    op({
      name: "accounts_list",
      description: "Lists all GTM Accounts that a user has access to (GET /tagmanager/v1/accounts).",
      method: "GET",
      path: "/tagmanager/v1/accounts",
      operationId: "tagmanager.accounts.list",
      schema: params({}),
      run: (c, i) => c.accountsList(i),
    }),
    op({
      name: "accounts_get",
      description: "Gets a GTM Account (GET /tagmanager/v1/accounts/{accountId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}",
      operationId: "tagmanager.accounts.get",
      schema: params({ accountId }),
      run: (c, i) => c.accountsGet(i.accountId, i),
    }),
    op({
      name: "accounts_update",
      description: "Updates a GTM Account (PUT /tagmanager/v1/accounts/{accountId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}",
      operationId: "tagmanager.accounts.update",
      schema: params({ accountId, fingerprint, body: jsonBody("GTM Account resource") }),
      run: (c, i) => c.accountsUpdate(i.accountId, i.body, i),
    }),
    op({
      name: "containers_list",
      description: "Lists all Containers that belong to a GTM Account (GET .../containers).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers",
      operationId: "tagmanager.accounts.containers.list",
      schema: params({ accountId }),
      run: (c, i) => c.containersList(i.accountId, i),
    }),
    op({
      name: "containers_create",
      description: "Creates a Container (POST .../containers).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers",
      operationId: "tagmanager.accounts.containers.create",
      schema: params({ accountId, body: jsonBody<Container>("GTM Container resource") }),
      run: (c, i) => c.containersCreate(i.accountId, i.body, i),
    }),
    op({
      name: "containers_delete",
      description: "Deletes a Container (DELETE .../containers/{containerId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
      operationId: "tagmanager.accounts.containers.delete",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.containersDelete(i.accountId, i.containerId, i),
    }),
    op({
      name: "containers_get",
      description: "Gets a Container (GET .../containers/{containerId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
      operationId: "tagmanager.accounts.containers.get",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.containersGet(i.accountId, i.containerId, i),
    }),
    op({
      name: "containers_update",
      description: "Updates a Container (PUT .../containers/{containerId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}",
      operationId: "tagmanager.accounts.containers.update",
      schema: params({
        accountId,
        containerId,
        fingerprint,
        body: jsonBody<Container>("GTM Container resource"),
      }),
      run: (c, i) => c.containersUpdate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "environments_list",
      description: "Lists all GTM Environments of a GTM Container (GET .../environments).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments",
      operationId: "tagmanager.accounts.containers.environments.list",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.environmentsList(i.accountId, i.containerId, i),
    }),
    op({
      name: "environments_create",
      description: "Creates a GTM Environment (POST .../environments).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments",
      operationId: "tagmanager.accounts.containers.environments.create",
      schema: params({ accountId, containerId, body: jsonBody<Environment>("GTM Environment resource") }),
      run: (c, i) => c.environmentsCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "environments_delete",
      description: "Deletes a GTM Environment (DELETE .../environments/{environmentId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
      operationId: "tagmanager.accounts.containers.environments.delete",
      schema: params({ accountId, containerId, environmentId }),
      run: (c, i) => c.environmentsDelete(i.accountId, i.containerId, i.environmentId, i),
    }),
    op({
      name: "environments_get",
      description: "Gets a GTM Environment (GET .../environments/{environmentId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
      operationId: "tagmanager.accounts.containers.environments.get",
      schema: params({ accountId, containerId, environmentId }),
      run: (c, i) => c.environmentsGet(i.accountId, i.containerId, i.environmentId, i),
    }),
    op({
      name: "environments_update",
      description: "Updates a GTM Environment (PUT .../environments/{environmentId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}",
      operationId: "tagmanager.accounts.containers.environments.update",
      schema: params({
        accountId,
        containerId,
        environmentId,
        fingerprint,
        body: jsonBody<Environment>("GTM Environment resource"),
      }),
      run: (c, i) => c.environmentsUpdate(i.accountId, i.containerId, i.environmentId, i.body, i),
    }),
    op({
      name: "folders_list",
      description: "Lists all GTM Folders of a Container (GET .../folders).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders",
      operationId: "tagmanager.accounts.containers.folders.list",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.foldersList(i.accountId, i.containerId, i),
    }),
    op({
      name: "folders_create",
      description: "Creates a GTM Folder (POST .../folders).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders",
      operationId: "tagmanager.accounts.containers.folders.create",
      schema: params({ accountId, containerId, body: jsonBody<Folder>("GTM Folder resource") }),
      run: (c, i) => c.foldersCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "folders_delete",
      description: "Deletes a GTM Folder (DELETE .../folders/{folderId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
      operationId: "tagmanager.accounts.containers.folders.delete",
      schema: params({ accountId, containerId, folderId }),
      run: (c, i) => c.foldersDelete(i.accountId, i.containerId, i.folderId, i),
    }),
    op({
      name: "folders_get",
      description: "Gets a GTM Folder (GET .../folders/{folderId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
      operationId: "tagmanager.accounts.containers.folders.get",
      schema: params({ accountId, containerId, folderId }),
      run: (c, i) => c.foldersGet(i.accountId, i.containerId, i.folderId, i),
    }),
    op({
      name: "folders_update",
      description: "Updates a GTM Folder (PUT .../folders/{folderId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}",
      operationId: "tagmanager.accounts.containers.folders.update",
      schema: params({
        accountId,
        containerId,
        folderId,
        fingerprint,
        body: jsonBody<Folder>("GTM Folder resource"),
      }),
      run: (c, i) => c.foldersUpdate(i.accountId, i.containerId, i.folderId, i.body, i),
    }),
    op({
      name: "folder_entities_list",
      description: "List all entities in a GTM Folder (GET .../folders/{folderId}/entities).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}/entities",
      operationId: "tagmanager.accounts.containers.folders.entities.list",
      schema: params({ accountId, containerId, folderId }),
      run: (c, i) => c.folderEntitiesList(i.accountId, i.containerId, i.folderId, i),
    }),
    op({
      name: "move_folders_update",
      description: "Moves entities to a GTM Folder (PUT .../move_folders/{folderId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/move_folders/{folderId}",
      operationId: "tagmanager.accounts.containers.move_folders.update",
      schema: params({
        accountId,
        containerId,
        folderId,
        tagId: z.array(z.string()).optional().describe("The tags to be moved to the folder."),
        triggerId: z.array(z.string()).optional().describe("The triggers to be moved to the folder."),
        variableId: z.array(z.string()).optional().describe("The variables to be moved to the folder."),
        body: jsonBody<Folder>("GTM Folder resource"),
      }),
      run: (c, i) => c.moveFoldersUpdate(i.accountId, i.containerId, i.folderId, i.body, i),
    }),
    op({
      name: "reauthorize_environments_update",
      description: "Re-generates the authorization code for a GTM Environment (PUT .../reauthorize_environments/{environmentId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/reauthorize_environments/{environmentId}",
      operationId: "tagmanager.accounts.containers.reauthorize_environments.update",
      schema: params({
        accountId,
        containerId,
        environmentId,
        body: jsonBody<Environment>("GTM Environment resource"),
      }),
      run: (c, i) => c.reauthorizeEnvironmentsUpdate(i.accountId, i.containerId, i.environmentId, i.body, i),
    }),
    op({
      name: "tags_list",
      description: "Lists all GTM Tags of a Container (GET .../tags).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags",
      operationId: "tagmanager.accounts.containers.tags.list",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.tagsList(i.accountId, i.containerId, i),
    }),
    op({
      name: "tags_create",
      description: "Creates a GTM Tag (POST .../tags).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags",
      operationId: "tagmanager.accounts.containers.tags.create",
      schema: params({ accountId, containerId, body: jsonBody<Tag>("GTM Tag resource") }),
      run: (c, i) => c.tagsCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "tags_delete",
      description: "Deletes a GTM Tag (DELETE .../tags/{tagId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
      operationId: "tagmanager.accounts.containers.tags.delete",
      schema: params({ accountId, containerId, tagId }),
      run: (c, i) => c.tagsDelete(i.accountId, i.containerId, i.tagId, i),
    }),
    op({
      name: "tags_get",
      description: "Gets a GTM Tag (GET .../tags/{tagId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
      operationId: "tagmanager.accounts.containers.tags.get",
      schema: params({ accountId, containerId, tagId }),
      run: (c, i) => c.tagsGet(i.accountId, i.containerId, i.tagId, i),
    }),
    op({
      name: "tags_update",
      description: "Updates a GTM Tag (PUT .../tags/{tagId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}",
      operationId: "tagmanager.accounts.containers.tags.update",
      schema: params({ accountId, containerId, tagId, fingerprint, body: jsonBody<Tag>("GTM Tag resource") }),
      run: (c, i) => c.tagsUpdate(i.accountId, i.containerId, i.tagId, i.body, i),
    }),
    op({
      name: "triggers_list",
      description: "Lists all GTM Triggers of a Container (GET .../triggers).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers",
      operationId: "tagmanager.accounts.containers.triggers.list",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.triggersList(i.accountId, i.containerId, i),
    }),
    op({
      name: "triggers_create",
      description: "Creates a GTM Trigger (POST .../triggers).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers",
      operationId: "tagmanager.accounts.containers.triggers.create",
      schema: params({ accountId, containerId, body: jsonBody<Trigger>("GTM Trigger resource") }),
      run: (c, i) => c.triggersCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "triggers_delete",
      description: "Deletes a GTM Trigger (DELETE .../triggers/{triggerId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
      operationId: "tagmanager.accounts.containers.triggers.delete",
      schema: params({ accountId, containerId, triggerId }),
      run: (c, i) => c.triggersDelete(i.accountId, i.containerId, i.triggerId, i),
    }),
    op({
      name: "triggers_get",
      description: "Gets a GTM Trigger (GET .../triggers/{triggerId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
      operationId: "tagmanager.accounts.containers.triggers.get",
      schema: params({ accountId, containerId, triggerId }),
      run: (c, i) => c.triggersGet(i.accountId, i.containerId, i.triggerId, i),
    }),
    op({
      name: "triggers_update",
      description: "Updates a GTM Trigger (PUT .../triggers/{triggerId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/triggers/{triggerId}",
      operationId: "tagmanager.accounts.containers.triggers.update",
      schema: params({
        accountId,
        containerId,
        triggerId,
        fingerprint,
        body: jsonBody<Trigger>("GTM Trigger resource"),
      }),
      run: (c, i) => c.triggersUpdate(i.accountId, i.containerId, i.triggerId, i.body, i),
    }),
    op({
      name: "variables_list",
      description: "Lists all GTM Variables of a Container (GET .../variables).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables",
      operationId: "tagmanager.accounts.containers.variables.list",
      schema: params({ accountId, containerId }),
      run: (c, i) => c.variablesList(i.accountId, i.containerId, i),
    }),
    op({
      name: "variables_create",
      description: "Creates a GTM Variable (POST .../variables).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables",
      operationId: "tagmanager.accounts.containers.variables.create",
      schema: params({ accountId, containerId, body: jsonBody<Variable>("GTM Variable resource") }),
      run: (c, i) => c.variablesCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "variables_delete",
      description: "Deletes a GTM Variable (DELETE .../variables/{variableId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
      operationId: "tagmanager.accounts.containers.variables.delete",
      schema: params({ accountId, containerId, variableId }),
      run: (c, i) => c.variablesDelete(i.accountId, i.containerId, i.variableId, i),
    }),
    op({
      name: "variables_get",
      description: "Gets a GTM Variable (GET .../variables/{variableId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
      operationId: "tagmanager.accounts.containers.variables.get",
      schema: params({ accountId, containerId, variableId }),
      run: (c, i) => c.variablesGet(i.accountId, i.containerId, i.variableId, i),
    }),
    op({
      name: "variables_update",
      description: "Updates a GTM Variable (PUT .../variables/{variableId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/variables/{variableId}",
      operationId: "tagmanager.accounts.containers.variables.update",
      schema: params({
        accountId,
        containerId,
        variableId,
        fingerprint,
        body: jsonBody<Variable>("GTM Variable resource"),
      }),
      run: (c, i) => c.variablesUpdate(i.accountId, i.containerId, i.variableId, i.body, i),
    }),
    op({
      name: "versions_list",
      description: "Lists all Container Versions of a GTM Container (GET .../versions).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions",
      operationId: "tagmanager.accounts.containers.versions.list",
      schema: params({
        accountId,
        containerId,
        headers: z.boolean().optional().describe("Retrieve headers only when true."),
        includeDeleted: z.boolean().optional().describe("Also retrieve deleted (archived) versions when true."),
      }),
      run: (c, i) => c.versionsList(i.accountId, i.containerId, i),
    }),
    op({
      name: "versions_create",
      description: "Creates a Container Version (POST .../versions).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions",
      operationId: "tagmanager.accounts.containers.versions.create",
      schema: params({
        accountId,
        containerId,
        body: jsonBody<CreateContainerVersionRequestVersionOptions>("Version creation options"),
      }),
      run: (c, i) => c.versionsCreate(i.accountId, i.containerId, i.body, i),
    }),
    op({
      name: "versions_delete",
      description: "Deletes a Container Version (DELETE .../versions/{containerVersionId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
      operationId: "tagmanager.accounts.containers.versions.delete",
      schema: params({ accountId, containerId, containerVersionId }),
      run: (c, i) => c.versionsDelete(i.accountId, i.containerId, i.containerVersionId, i),
    }),
    op({
      name: "versions_get",
      description: "Gets a Container Version (GET .../versions/{containerVersionId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
      operationId: "tagmanager.accounts.containers.versions.get",
      schema: params({ accountId, containerId, containerVersionId }),
      run: (c, i) => c.versionsGet(i.accountId, i.containerId, i.containerVersionId, i),
    }),
    op({
      name: "versions_update",
      description: "Updates a Container Version (PUT .../versions/{containerVersionId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}",
      operationId: "tagmanager.accounts.containers.versions.update",
      schema: params({
        accountId,
        containerId,
        containerVersionId,
        fingerprint,
        body: jsonBody<ContainerVersion>("GTM Container Version resource"),
      }),
      run: (c, i) => c.versionsUpdate(i.accountId, i.containerId, i.containerVersionId, i.body, i),
    }),
    op({
      name: "versions_publish",
      description: "Publishes a Container Version (POST .../versions/{containerVersionId}/publish).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/publish",
      operationId: "tagmanager.accounts.containers.versions.publish",
      schema: params({ accountId, containerId, containerVersionId, fingerprint }),
      run: (c, i) => c.versionsPublish(i.accountId, i.containerId, i.containerVersionId, i),
    }),
    op({
      name: "versions_restore",
      description: "Restores a Container Version (POST .../versions/{containerVersionId}/restore).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/restore",
      operationId: "tagmanager.accounts.containers.versions.restore",
      schema: params({ accountId, containerId, containerVersionId }),
      run: (c, i) => c.versionsRestore(i.accountId, i.containerId, i.containerVersionId, i),
    }),
    op({
      name: "versions_undelete",
      description: "Undeletes a Container Version (POST .../versions/{containerVersionId}/undelete).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/containers/{containerId}/versions/{containerVersionId}/undelete",
      operationId: "tagmanager.accounts.containers.versions.undelete",
      schema: params({ accountId, containerId, containerVersionId }),
      run: (c, i) => c.versionsUndelete(i.accountId, i.containerId, i.containerVersionId, i),
    }),
    op({
      name: "permissions_list",
      description: "Lists all users that have access to the account along with their permissions (GET .../permissions).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/permissions",
      operationId: "tagmanager.accounts.permissions.list",
      schema: params({ accountId }),
      run: (c, i) => c.permissionsList(i.accountId, i),
    }),
    op({
      name: "permissions_create",
      description: "Creates a user's Account & Container Permissions (POST .../permissions).",
      method: "POST",
      path: "/tagmanager/v1/accounts/{accountId}/permissions",
      operationId: "tagmanager.accounts.permissions.create",
      schema: params({ accountId, body: jsonBody<UserAccess>("GTM User Access resource") }),
      run: (c, i) => c.permissionsCreate(i.accountId, i.body, i),
    }),
    op({
      name: "permissions_delete",
      description: "Removes a user from the account, revoking access to it and all of its containers (DELETE .../permissions/{permissionId}).",
      method: "DELETE",
      path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
      operationId: "tagmanager.accounts.permissions.delete",
      schema: params({ accountId, permissionId }),
      run: (c, i) => c.permissionsDelete(i.accountId, i.permissionId, i),
    }),
    op({
      name: "permissions_get",
      description: "Gets a user's Account & Container Permissions (GET .../permissions/{permissionId}).",
      method: "GET",
      path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
      operationId: "tagmanager.accounts.permissions.get",
      schema: params({ accountId, permissionId }),
      run: (c, i) => c.permissionsGet(i.accountId, i.permissionId, i),
    }),
    op({
      name: "permissions_update",
      description: "Updates a user's Account & Container Permissions (PUT .../permissions/{permissionId}).",
      method: "PUT",
      path: "/tagmanager/v1/accounts/{accountId}/permissions/{permissionId}",
      operationId: "tagmanager.accounts.permissions.update",
      schema: params({
        accountId,
        permissionId,
        body: jsonBody<UserAccess>("GTM User Access resource"),
      }),
      run: (c, i) => c.permissionsUpdate(i.accountId, i.permissionId, i.body, i),
    }),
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
