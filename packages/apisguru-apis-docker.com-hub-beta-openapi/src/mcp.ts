import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessToken,
  type JsonObject,
  type OrgSettings,
  type PostNamespacesDeleteImagesResponseSuccess,
  type Tag,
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

/** Semantic MCP server exposing every operation of the Docker Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-docker.com-hub-beta-openapi";
const SERVER_VERSION = "0.0.1";

const namespaceSchema = z.string().min(1).describe("Namespace of the repository");
const repositorySchema = z.string().min(1).describe("Name of the repository");
const uuidSchema = z.string().min(1).describe("UUID of the personal access token");
const pageSchema = z.number().int().min(1).optional().describe("Page number to get");
const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of items per page (max 100)");
const jsonObjectSchema = z.record(z.unknown()).describe("JSON object payload");
const scopesSchema = z
  .array(z.string().min(1))
  .min(1)
  .describe('Valid scopes: "repo:admin", "repo:write", "repo:read", "repo:public_read"');

const accessTokensInput = z.object({ page: pageSchema, page_size: pageSizeSchema }).strict();

const createAccessTokenInput = z
  .object({
    token_label: z.string().min(1).describe("Friendly name to identify the token"),
    scopes: scopesSchema,
  })
  .strict();

const accessTokenIdInput = z.object({ uuid: uuidSchema }).strict();

const patchAccessTokenInput = z
  .object({
    uuid: uuidSchema,
    is_active: z.boolean().optional().describe("Enable or disable the token"),
    token_label: z.string().min(1).optional().describe("New friendly name for the token"),
  })
  .strict();

const auditLogsInput = z
  .object({
    account: z.string().min(1).describe("Namespace to query audit logs for"),
    action: z.string().min(1).optional().describe('Filter by action name, one of ["repo.tag.push", ...]'),
    name: z.string().min(1).optional().describe("Filter events to a specific name"),
    actor: z.string().min(1).optional().describe("Filter events by the user who triggered them"),
    from: z.string().min(1).optional().describe("Start of the time window (date-time)"),
    to: z.string().min(1).optional().describe("End of the time window (date-time)"),
    page: pageSchema,
    page_size: pageSizeSchema,
  })
  .strict();

const auditAccountInput = z
  .object({ account: z.string().min(1).describe("Namespace to query audit log actions for") })
  .strict();

const deleteImagesInput = z
  .object({
    namespace: namespaceSchema,
    active_from: z.string().min(1).optional().describe("Reference time for the active image window"),
    dry_run: z.boolean().optional().describe("Validate the request without deleting anything"),
    ignore_warnings: z
      .array(
        z
          .object({
            repository: z.string().min(1),
            digest: z.string().min(1),
            warning: z.enum(["is_active", "current_tag"]),
            tags: z.array(z.string()).optional(),
          })
          .strict()
      )
      .optional()
      .describe("Warnings to ignore, copied from a previous response"),
    manifests: z
      .array(z.object({ repository: z.string().min(1), digest: z.string().min(1) }).strict())
      .optional()
      .describe("Image manifests to delete"),
  })
  .strict();

const repositoryImagesInput = z
  .object({
    namespace: namespaceSchema,
    repository: repositorySchema,
    status: z.enum(["active", "inactive"]).optional().describe("Only show images of this status"),
    currently_tagged: z.boolean().optional().describe("Only show images with (true) or without (false) tags"),
    ordering: z
      .enum(["last_activity", "-last_activity", "digest", "-digest"])
      .optional()
      .describe("Order results by this property; prefix with - for descending"),
    active_from: z.string().min(1).optional().describe("Time from which an image counts as active"),
    page: pageSchema,
    page_size: pageSizeSchema,
  })
  .strict();

const imagesSummaryInput = z
  .object({
    namespace: namespaceSchema,
    repository: repositorySchema,
    active_from: z.string().min(1).optional().describe("Time from which an image counts as active"),
  })
  .strict();

const imageTagsInput = z
  .object({
    namespace: namespaceSchema,
    repository: repositorySchema,
    digest: z.string().min(1).describe("Digest of the image"),
    page: pageSchema,
    page_size: pageSizeSchema,
  })
  .strict();

const repositoryTagsInput = z
  .object({
    namespace: namespaceSchema,
    repository: repositorySchema,
    page: pageSchema,
    page_size: pageSizeSchema,
  })
  .strict();

const repositoryRefInput = z.object({ namespace: namespaceSchema, repository: repositorySchema }).strict();

const repositoryTagInput = z
  .object({ namespace: namespaceSchema, repository: repositorySchema, tag: z.string().min(1).describe("Tag name") })
  .strict();

const orgNameInput = z.object({ name: z.string().min(1).describe("Name of the organization") }).strict();

const updateOrgSettingsInput = z
  .object({
    name: z.string().min(1).describe("Name of the organization"),
    restricted_images: z
      .object({
        enabled: z.boolean().describe("Restrict image usage for users in the organization"),
        allow_official_images: z.boolean().describe("Allow official images when enabled"),
        allow_verified_publishers: z.boolean().describe("Allow verified publisher images when enabled"),
      })
      .strict()
      .describe("Restricted images settings (business plans)"),
  })
  .strict();

const emptyInput = z.object({}).strict();

const scimResourceTypeInput = z.object({ name: z.string().min(1).describe("Resource type name") }).strict();

const scimSchemaInput = z
  .object({ id: z.string().min(1).describe("Schema ID, e.g. urn:ietf:params:scim:schemas:core:2.0:User") })
  .strict();

const scimUsersInput = z
  .object({
    startIndex: z.number().int().min(1).optional().describe("1-based index of the first result"),
    count: z.number().int().min(1).max(200).optional().describe("Number of results to return"),
    filter: z.string().min(1).optional().describe('Filter expression, e.g. userName eq "jon.snow@docker.com"'),
    attributes: z.string().min(1).optional().describe("Comma delimited list of attributes to limit to"),
    sortOrder: z.enum(["ascending", "descending"]).optional().describe("Sort direction"),
    sortBy: z.string().min(1).optional().describe("User attribute to sort by"),
  })
  .strict();

const scimUserCreateInput = z
  .object({
    userName: z.string().min(1).describe("The user's email address, reachable via email"),
    schemas: z.array(z.string().min(1)).min(1).describe("SCIM schemas, e.g. urn:ietf:params:scim:schemas:core:2.0:User"),
    name: z
      .object({ givenName: z.string().optional(), familyName: z.string().optional() })
      .strict()
      .optional()
      .describe("Structured user name"),
  })
  .strict();

const scimUserUpdateInput = z
  .object({
    id: z.string().min(1).describe("The user ID (v4 UUID)"),
    schemas: z.array(z.string().min(1)).min(1).describe("SCIM schemas"),
    enabled: z.boolean().optional().describe("Activate or deactivate the user (defaults to false)"),
    name: z
      .object({ givenName: z.string().optional(), familyName: z.string().optional() })
      .strict()
      .optional()
      .describe("Structured user name"),
  })
  .strict();

const loginInput = z
  .object({
    username: z.string().min(1).describe("Docker Hub username"),
    password: z.string().min(1).describe("Password or personal access token"),
  })
  .strict();

const login2faInput = z
  .object({
    login_2fa_token: z.string().min(1).describe("Intermediate 2FA token returned by /v2/users/login"),
    code: z.string().min(1).describe("Time-based one-time password"),
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_access_tokens",
      description: "Return a paginated list of personal access tokens (GET /v2/access-tokens).",
      method: "GET",
      path: "/v2/access-tokens",
      operationId: "get_v2_access-tokens",
      inputSchema: accessTokensInput,
      handler: (input) =>
        run(accessTokensInput, input, (p) => client.listAccessTokens({ page: p.page, page_size: p.page_size })),
    },
    {
      name: "create_access_token",
      description: "Create and return a personal access token (POST /v2/access-tokens).",
      method: "POST",
      path: "/v2/access-tokens",
      operationId: "post_v2_access-tokens",
      inputSchema: createAccessTokenInput,
      handler: (input) =>
        run(createAccessTokenInput, input, (p): Promise<AccessToken> =>
          client.createAccessToken({ token_label: p.token_label, scopes: p.scopes })
        ),
    },
    {
      name: "get_access_token",
      description: "Read one personal access token by UUID (GET /v2/access-tokens/{uuid}).",
      method: "GET",
      path: "/v2/access-tokens/{uuid}",
      operationId: "get_v2_access-tokens_uuid",
      inputSchema: accessTokenIdInput,
      handler: (input) =>
        run(accessTokenIdInput, input, (p): Promise<AccessToken> => client.getAccessToken(p.uuid)),
    },
    {
      name: "patch_access_token",
      description: "Partially update a token's label or active flag (PATCH /v2/access-tokens/{uuid}).",
      method: "PATCH",
      path: "/v2/access-tokens/{uuid}",
      operationId: "patch_v2_access-tokens_uuid",
      inputSchema: patchAccessTokenInput,
      handler: (input) =>
        run(patchAccessTokenInput, input, (p): Promise<AccessToken> =>
          client.patchAccessToken(p.uuid, { is_active: p.is_active, token_label: p.token_label })
        ),
    },
    {
      name: "delete_access_token",
      description: "Permanently delete a personal access token (DELETE /v2/access-tokens/{uuid}).",
      method: "DELETE",
      path: "/v2/access-tokens/{uuid}",
      operationId: "delete_v2_access-tokens_uuid",
      inputSchema: accessTokenIdInput,
      handler: (input) =>
        run(accessTokenIdInput, input, async (p): Promise<string> => {
          await client.deleteAccessToken(p.uuid);
          return `deleted ${p.uuid}`;
        }),
    },
    {
      name: "get_audit_logs",
      description: "Return audit log events for a namespace with optional filters (GET /v2/auditlogs/{account}).",
      method: "GET",
      path: "/v2/auditlogs/{account}",
      operationId: "AuditLogs_GetAuditLogs",
      inputSchema: auditLogsInput,
      handler: (input) =>
        run(auditLogsInput, input, (p) =>
          client.getAuditLogs({
            account: p.account,
            action: p.action,
            name: p.name,
            actor: p.actor,
            from: p.from,
            to: p.to,
            page: p.page,
            page_size: p.page_size,
          })
        ),
    },
    {
      name: "get_audit_actions",
      description: "Return the audit log actions usable as filters for a namespace (GET /v2/auditlogs/{account}/actions).",
      method: "GET",
      path: "/v2/auditlogs/{account}/actions",
      operationId: "AuditLogs_GetAuditActions",
      inputSchema: auditAccountInput,
      handler: (input) =>
        run(auditAccountInput, input, (p) => client.getAuditActions(p.account)),
    },
    {
      name: "delete_images",
      description: "Delete one or more images within a namespace, with dry-run and warning handling (POST /v2/namespaces/{namespace}/delete-images).",
      method: "POST",
      path: "/v2/namespaces/{namespace}/delete-images",
      operationId: "PostNamespacesDeleteImages",
      inputSchema: deleteImagesInput,
      handler: (input) =>
        run(deleteImagesInput, input, (p): Promise<PostNamespacesDeleteImagesResponseSuccess> =>
          client.deleteImages(p.namespace, {
            active_from: p.active_from,
            dry_run: p.dry_run,
            ignore_warnings: p.ignore_warnings,
            manifests: p.manifests,
          })
        ),
    },
    {
      name: "list_repository_images",
      description: "List the images of a repository with filtering and ordering (GET /v2/namespaces/{namespace}/repositories/{repository}/images).",
      method: "GET",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/images",
      operationId: "GetNamespacesRepositoriesImages",
      inputSchema: repositoryImagesInput,
      handler: (input) =>
        run(repositoryImagesInput, input, (p) =>
          client.listRepositoryImages({
            namespace: p.namespace,
            repository: p.repository,
            status: p.status,
            currently_tagged: p.currently_tagged,
            ordering: p.ordering,
            active_from: p.active_from,
            page: p.page,
            page_size: p.page_size,
          })
        ),
    },
    {
      name: "get_repository_images_summary",
      description: "Return total, active and inactive image counts for a repository (GET /v2/namespaces/{namespace}/repositories/{repository}/images-summary).",
      method: "GET",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/images-summary",
      operationId: "GetNamespacesRepositoriesImagesSummary",
      inputSchema: imagesSummaryInput,
      handler: (input) =>
        run(imagesSummaryInput, input, (p) =>
          client.getRepositoryImagesSummary({
            namespace: p.namespace,
            repository: p.repository,
            active_from: p.active_from,
          })
        ),
    },
    {
      name: "list_image_tags",
      description: "Return the current and historical tags of an image (GET /v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags).",
      method: "GET",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/images/{digest}/tags",
      operationId: "GetNamespacesRepositoriesImagesTags",
      inputSchema: imageTagsInput,
      handler: (input) =>
        run(imageTagsInput, input, (p) =>
          client.listImageTags({
            namespace: p.namespace,
            repository: p.repository,
            digest: p.digest,
            page: p.page,
            page_size: p.page_size,
          })
        ),
    },
    {
      name: "list_repository_tags",
      description: "List the tags of a repository (GET /v2/namespaces/{namespace}/repositories/{repository}/tags).",
      method: "GET",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/tags",
      operationId: "get_v2_namespaces_namespace_repositories_repository_tags",
      inputSchema: repositoryTagsInput,
      handler: (input) =>
        run(repositoryTagsInput, input, (p) =>
          client.listRepositoryTags({
            namespace: p.namespace,
            repository: p.repository,
            page: p.page,
            page_size: p.page_size,
          })
        ),
    },
    {
      name: "check_repository_tags",
      description: "Check whether a repository contains tags (HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags).",
      method: "HEAD",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/tags",
      operationId: "head_v2_namespaces_namespace_repositories_repository_tags",
      inputSchema: repositoryRefInput,
      handler: (input) =>
        run(repositoryRefInput, input, async (p): Promise<string> =>
          (await client.checkRepositoryTags({ namespace: p.namespace, repository: p.repository }))
            ? "tags present"
            : "no tags"
        ),
    },
    {
      name: "get_repository_tag",
      description: "Read one tag of a repository (GET /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}).",
      method: "GET",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
      operationId: "get_v2_namespaces_namespace_repositories_repository_tags_tag",
      inputSchema: repositoryTagInput,
      handler: (input) =>
        run(repositoryTagInput, input, (p): Promise<Tag> =>
          client.getRepositoryTag({ namespace: p.namespace, repository: p.repository, tag: p.tag })
        ),
    },
    {
      name: "check_repository_tag",
      description: "Check whether one tag of a repository exists (HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}).",
      method: "HEAD",
      path: "/v2/namespaces/{namespace}/repositories/{repository}/tags/{tag}",
      operationId: "head_v2_namespaces_namespace_repositories_repository_tags_tag",
      inputSchema: repositoryTagInput,
      handler: (input) =>
        run(repositoryTagInput, input, async (p): Promise<string> =>
          (
            await client.checkRepositoryTag({
              namespace: p.namespace,
              repository: p.repository,
              tag: p.tag,
            })
          )
            ? "tag present"
            : "tag absent"
        ),
    },
    {
      name: "get_org_settings",
      description: "Return organization settings by name (GET /v2/orgs/{name}/settings).",
      method: "GET",
      path: "/v2/orgs/{name}/settings",
      operationId: "get_v2_orgs_name_settings",
      inputSchema: orgNameInput,
      handler: (input) =>
        run(orgNameInput, input, (p): Promise<OrgSettings> => client.getOrgSettings(p.name)),
    },
    {
      name: "update_org_settings",
      description: "Update organization settings; owners only (PUT /v2/orgs/{name}/settings).",
      method: "PUT",
      path: "/v2/orgs/{name}/settings",
      operationId: "put_v2_orgs_name_settings",
      inputSchema: updateOrgSettingsInput,
      handler: (input) =>
        run(updateOrgSettingsInput, input, (p): Promise<OrgSettings> =>
          client.updateOrgSettings(p.name, {
            restricted_images: {
              enabled: p.restricted_images.enabled,
              allow_official_images: p.restricted_images.allow_official_images,
              allow_verified_publishers: p.restricted_images.allow_verified_publishers,
            },
          })
        ),
    },
    {
      name: "list_scim_resource_types",
      description: "List every SCIM resource type supported by Docker Hub (GET /v2/scim/2.0/ResourceTypes).",
      method: "GET",
      path: "/v2/scim/2.0/ResourceTypes",
      operationId: "get_v2_scim_2.0_ResourceTypes",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, (): Promise<JsonObject> => client.listScimResourceTypes()),
    },
    {
      name: "get_scim_resource_type",
      description: "Return one SCIM resource type by name (GET /v2/scim/2.0/ResourceTypes/{name}).",
      method: "GET",
      path: "/v2/scim/2.0/ResourceTypes/{name}",
      operationId: "get_v2_scim_2.0_ResourceTypes_name",
      inputSchema: scimResourceTypeInput,
      handler: (input) =>
        run(scimResourceTypeInput, input, (p): Promise<JsonObject> => client.getScimResourceType(p.name)),
    },
    {
      name: "list_scim_schemas",
      description: "List every SCIM schema supported by Docker Hub (GET /v2/scim/2.0/Schemas).",
      method: "GET",
      path: "/v2/scim/2.0/Schemas",
      operationId: "get_v2_scim_2.0_Schemas",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, (): Promise<JsonObject> => client.listScimSchemas()),
    },
    {
      name: "get_scim_schema",
      description: "Return one SCIM schema by ID (GET /v2/scim/2.0/Schemas/{id}).",
      method: "GET",
      path: "/v2/scim/2.0/Schemas/{id}",
      operationId: "get_v2_scim_2.0_Schemas_id",
      inputSchema: scimSchemaInput,
      handler: (input) =>
        run(scimSchemaInput, input, (p): Promise<JsonObject> => client.getScimSchema(p.id)),
    },
    {
      name: "get_scim_service_provider_config",
      description: "Return Docker's SCIM service provider configuration (GET /v2/scim/2.0/ServiceProviderConfig).",
      method: "GET",
      path: "/v2/scim/2.0/ServiceProviderConfig",
      operationId: "get_v2_scim_2.0_ServiceProviderConfig",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, (): Promise<JsonObject> => client.getScimServiceProviderConfig()),
    },
    {
      name: "list_scim_users",
      description: "List, filter and sort the SCIM users of an organization (GET /v2/scim/2.0/Users).",
      method: "GET",
      path: "/v2/scim/2.0/Users",
      operationId: "get_v2_scim_2.0_Users",
      inputSchema: scimUsersInput,
      handler: (input) =>
        run(scimUsersInput, input, (p) =>
          client.listScimUsers({
            startIndex: p.startIndex,
            count: p.count,
            filter: p.filter,
            attributes: p.attributes,
            sortOrder: p.sortOrder,
            sortBy: p.sortBy,
          })
        ),
    },
    {
      name: "create_scim_user",
      description: "Create a SCIM user, assigning existing emails to the company team (POST /v2/scim/2.0/Users).",
      method: "POST",
      path: "/v2/scim/2.0/Users",
      operationId: "post_v2_scim_2.0_Users",
      inputSchema: scimUserCreateInput,
      handler: (input) =>
        run(scimUserCreateInput, input, (p): Promise<JsonObject> =>
          client.createScimUser({ userName: p.userName, schemas: p.schemas, ...(p.name ? { name: p.name } : {}) })
        ),
    },
    {
      name: "get_scim_user",
      description: "Return one SCIM user by ID (GET /v2/scim/2.0/Users/{id}).",
      method: "GET",
      path: "/v2/scim/2.0/Users/{id}",
      operationId: "get_v2_scim_2.0_Users_id",
      inputSchema: scimSchemaInput,
      handler: (input) => run(scimSchemaInput, input, (p): Promise<JsonObject> => client.getScimUser(p.id)),
    },
    {
      name: "update_scim_user",
      description: "Update a SCIM user's name or activation state (PUT /v2/scim/2.0/Users/{id}).",
      method: "PUT",
      path: "/v2/scim/2.0/Users/{id}",
      operationId: "put_v2_scim_2.0_Users_id",
      inputSchema: scimUserUpdateInput,
      handler: (input) =>
        run(scimUserUpdateInput, input, (p): Promise<JsonObject> =>
          client.updateScimUser(p.id, {
            schemas: p.schemas,
            enabled: p.enabled ?? false,
            ...(p.name ? { name: p.name } : {}),
          })
        ),
    },
    {
      name: "login",
      description: "Exchange Docker Hub credentials for a bearer token (POST /v2/users/login).",
      method: "POST",
      path: "/v2/users/login",
      operationId: "PostUsersLogin",
      inputSchema: loginInput,
      handler: (input) =>
        run(loginInput, input, (p) => client.login({ username: p.username, password: p.password })),
    },
    {
      name: "login_2fa",
      description: "Complete a second factor login challenge (POST /v2/users/2fa-login).",
      method: "POST",
      path: "/v2/users/2fa-login",
      operationId: "PostUsers2FALogin",
      inputSchema: login2faInput,
      handler: (input) =>
        run(login2faInput, input, (p) =>
          client.login2fa({ login_2fa_token: p.login_2fa_token, code: p.code })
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

export type { AccessToken, JsonObject, OrgSettings, Tag };
