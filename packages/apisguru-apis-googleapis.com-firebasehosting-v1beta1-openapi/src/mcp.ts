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

/** Semantic MCP server exposing every operation of the Firebase Hosting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const nameParam = z
  .string()
  .min(1)
  .describe("Fully-qualified resource name, e.g. sites/SITE_ID/versions/VERSION_ID");
const parentParam = z
  .string()
  .min(1)
  .describe("Fully-qualified parent resource name, e.g. sites/SITE_ID or projects/PROJECT_ID");
const pageSizeParam = z.number().int().min(1).max(1000).optional().describe("Maximum number of entities to return");
const pageTokenParam = z.string().min(1).optional().describe("Token from a previous call used to resume listing");
const validateOnlyParam = z.boolean().optional().describe("Validate the request without mutating any resource");
const filterParam = z.string().min(1).optional().describe("Standard list filter expression");
const jsonBody = z.record(z.unknown()).optional().describe("JSON request payload");

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Pull a human-readable message out of a Google API error envelope. */
function extractApiMessage(body: unknown): string | null {
  if (typeof body === "string") {
    return body.length > 0 ? body : null;
  }
  if (!body || typeof body !== "object") {
    return null;
  }
  const record = body as Record<string, unknown>;
  const nested = record.error;
  if (nested && typeof nested === "object") {
    const message = (nested as Record<string, unknown>).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  const direct = record.message;
  if (typeof direct === "string" && direct.length > 0) {
    return direct;
  }
  return null;
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof ApiError) {
    const detail = extractApiMessage(error.body);
    const text = detail === null ? `${error.status}: ${message}` : `${error.status}: ${message} - ${detail}`;
    return { content: [{ type: "text", text }], isError: true };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>, client: OrchidClient) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(client: OrchidClient, def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(`Invalid input (${detail})`));
      }
      try {
        return textResult(await def.run(parsed.data, client));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const operationsSchema = z
    .object({
      name: nameParam,
      filter: filterParam,
      pageSize: pageSizeParam,
      pageToken: pageTokenParam,
    })
    .strict();

  const undeleteSchema = z
    .object({
      name: nameParam,
      body: z
        .object({
          etag: z.string().min(1).optional(),
          validateOnly: z.boolean().optional(),
        })
        .strict()
        .optional()
        .describe("UndeleteCustomDomainRequest payload"),
    })
    .strict();

  const listChannelsSchema = z
    .object({ parent: parentParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
    .strict();

  const createChannelSchema = z
    .object({
      parent: parentParam,
      channelId: z.string().min(1).optional().describe("Immutable unique channel ID within the site"),
      body: jsonBody,
    })
    .strict();

  const listCustomDomainsSchema = z
    .object({
      parent: parentParam,
      pageSize: pageSizeParam,
      pageToken: pageTokenParam,
      showDeleted: z.boolean().optional().describe("Include soft-deleted custom domains"),
    })
    .strict();

  const createCustomDomainSchema = z
    .object({
      parent: parentParam,
      customDomainId: z.string().min(1).optional().describe("Domain name to use with Firebase Hosting"),
      validateOnly: validateOnlyParam,
      body: jsonBody,
    })
    .strict();

  const listDomainsSchema = z
    .object({ parent: parentParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
    .strict();

  const createDomainSchema = z.object({ parent: parentParam, body: jsonBody }).strict();

  const listFilesSchema = z
    .object({
      parent: parentParam,
      pageSize: pageSizeParam,
      pageToken: pageTokenParam,
      status: z.enum(["STATUS_UNSPECIFIED", "EXPECTED", "ACTIVE"]).optional().describe("File status filter"),
    })
    .strict();

  const listReleasesSchema = z
    .object({ parent: parentParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
    .strict();

  const createReleaseSchema = z
    .object({
      parent: parentParam,
      versionName: z.string().min(1).optional().describe("Version identifier, e.g. sites/SITE_ID/versions/VERSION_ID"),
      body: jsonBody,
    })
    .strict();

  const listSitesSchema = z
    .object({ parent: parentParam, pageSize: pageSizeParam, pageToken: pageTokenParam })
    .strict();

  const createSiteSchema = z
    .object({
      parent: parentParam,
      siteId: z.string().min(1).optional().describe("Globally unique Hosting site identifier"),
      validateOnly: validateOnlyParam,
      body: jsonBody,
    })
    .strict();

  const listVersionsSchema = z
    .object({
      parent: parentParam,
      filter: filterParam,
      pageSize: pageSizeParam,
      pageToken: pageTokenParam,
    })
    .strict();

  const createVersionSchema = z
    .object({
      parent: parentParam,
      sizeBytes: z.string().min(1).optional().describe("Self-reported version size in bytes"),
      versionId: z.string().min(1).optional().describe("Unique version ID, blank for modern uploads"),
      body: jsonBody,
    })
    .strict();

  const cloneVersionSchema = z.object({ parent: parentParam, body: jsonBody }).strict();

  const populateFilesSchema = z
    .object({
      parent: parentParam,
      files: z
        .record(z.string())
        .optional()
        .describe("Map of file path to gzipped SHA256 content hash (empty hash removes the path)"),
    })
    .strict();

  const deleteVersionSchema = z
    .object({
      name: nameParam,
      allowMissing: z.boolean().optional().describe("Succeed even when the resource does not exist"),
      etag: z.string().min(1).optional().describe("Tag representing the known state of the resource"),
      validateOnly: validateOnlyParam,
    })
    .strict();

  const getVersionSchema = z.object({ name: nameParam }).strict();

  const patchVersionSchema = z
    .object({
      name: nameParam,
      updateMask: z.string().min(1).optional().describe("Comma-separated field names to update"),
      validateOnly: validateOnlyParam,
      body: jsonBody,
    })
    .strict();

  const updateDomainSchema = z.object({ name: nameParam, body: jsonBody }).strict();

  return [
    makeTool(client, {
      name: "list_operations",
      description:
        "List long-running operations that match a filter for a parent resource (GET /v1beta1/{name}/operations).",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "firebasehosting.projects.sites.customDomains.operations.list",
      inputSchema: operationsSchema,
      run: (input) =>
        client.listOperations({
          name: input.name,
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    makeTool(client, {
      name: "undelete_custom_domain",
      description:
        "Restore a soft-deleted custom domain within its 30-day retention window (POST /v1beta1/{name}:undelete).",
      method: "POST",
      path: "/v1beta1/{name}:undelete",
      operationId: "firebasehosting.projects.sites.customDomains.undelete",
      inputSchema: undeleteSchema,
      run: (input) =>
        client.undeleteCustomDomain({ name: input.name }, (input.body ?? {}) as Record<string, unknown>),
    }),
    makeTool(client, {
      name: "list_channels",
      description: "List the preview and live channels of a site (GET /v1beta1/{parent}/channels).",
      method: "GET",
      path: "/v1beta1/{parent}/channels",
      operationId: "firebasehosting.sites.channels.list",
      inputSchema: listChannelsSchema,
      run: (input) =>
        client.listChannels({ parent: input.parent, pageSize: input.pageSize, pageToken: input.pageToken }),
    }),
    makeTool(client, {
      name: "create_channel",
      description: "Create a new preview channel in a site (POST /v1beta1/{parent}/channels).",
      method: "POST",
      path: "/v1beta1/{parent}/channels",
      operationId: "firebasehosting.sites.channels.create",
      inputSchema: createChannelSchema,
      run: (input) =>
        client.createChannel(
          { parent: input.parent, channelId: input.channelId },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "list_custom_domains",
      description: "List the custom domains associated with a Hosting site (GET /v1beta1/{parent}/customDomains).",
      method: "GET",
      path: "/v1beta1/{parent}/customDomains",
      operationId: "firebasehosting.projects.sites.customDomains.list",
      inputSchema: listCustomDomainsSchema,
      run: (input) =>
        client.listCustomDomains({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          showDeleted: input.showDeleted,
        }),
    }),
    makeTool(client, {
      name: "create_custom_domain",
      description:
        "Create a custom domain and start its certificate provisioning (POST /v1beta1/{parent}/customDomains).",
      method: "POST",
      path: "/v1beta1/{parent}/customDomains",
      operationId: "firebasehosting.projects.sites.customDomains.create",
      inputSchema: createCustomDomainSchema,
      run: (input) =>
        client.createCustomDomain(
          { parent: input.parent, customDomainId: input.customDomainId, validateOnly: input.validateOnly },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "list_domains",
      description: "List the domain mappings of a site (GET /v1beta1/{parent}/domains).",
      method: "GET",
      path: "/v1beta1/{parent}/domains",
      operationId: "firebasehosting.sites.domains.list",
      inputSchema: listDomainsSchema,
      run: (input) =>
        client.listDomains({ parent: input.parent, pageSize: input.pageSize, pageToken: input.pageToken }),
    }),
    makeTool(client, {
      name: "create_domain",
      description: "Create a domain mapping on a site (POST /v1beta1/{parent}/domains).",
      method: "POST",
      path: "/v1beta1/{parent}/domains",
      operationId: "firebasehosting.sites.domains.create",
      inputSchema: createDomainSchema,
      run: (input) => client.createDomain({ parent: input.parent }, (input.body ?? {}) as Record<string, unknown>),
    }),
    makeTool(client, {
      name: "list_version_files",
      description: "List the remaining files to upload for a version (GET /v1beta1/{parent}/files).",
      method: "GET",
      path: "/v1beta1/{parent}/files",
      operationId: "firebasehosting.sites.versions.files.list",
      inputSchema: listFilesSchema,
      run: (input) =>
        client.listVersionFiles({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          status: input.status,
        }),
    }),
    makeTool(client, {
      name: "list_releases",
      description: "List the releases of a site or channel (GET /v1beta1/{parent}/releases).",
      method: "GET",
      path: "/v1beta1/{parent}/releases",
      operationId: "firebasehosting.sites.releases.list",
      inputSchema: listReleasesSchema,
      run: (input) =>
        client.listReleases({ parent: input.parent, pageSize: input.pageSize, pageToken: input.pageToken }),
    }),
    makeTool(client, {
      name: "create_release",
      description: "Create a release that makes a version live on a site or channel (POST /v1beta1/{parent}/releases).",
      method: "POST",
      path: "/v1beta1/{parent}/releases",
      operationId: "firebasehosting.sites.releases.create",
      inputSchema: createReleaseSchema,
      run: (input) =>
        client.createRelease(
          { parent: input.parent, versionName: input.versionName },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "list_sites",
      description: "List the Hosting sites of a Firebase project (GET /v1beta1/{parent}/sites).",
      method: "GET",
      path: "/v1beta1/{parent}/sites",
      operationId: "firebasehosting.projects.sites.list",
      inputSchema: listSitesSchema,
      run: (input) => client.listSites({ parent: input.parent, pageSize: input.pageSize, pageToken: input.pageToken }),
    }),
    makeTool(client, {
      name: "create_site",
      description: "Create a new Hosting site in a Firebase project (POST /v1beta1/{parent}/sites).",
      method: "POST",
      path: "/v1beta1/{parent}/sites",
      operationId: "firebasehosting.projects.sites.create",
      inputSchema: createSiteSchema,
      run: (input) =>
        client.createSite(
          { parent: input.parent, siteId: input.siteId, validateOnly: input.validateOnly },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "list_versions",
      description: "List the versions of a site or channel (GET /v1beta1/{parent}/versions).",
      method: "GET",
      path: "/v1beta1/{parent}/versions",
      operationId: "firebasehosting.sites.versions.list",
      inputSchema: listVersionsSchema,
      run: (input) =>
        client.listVersions({
          parent: input.parent,
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    makeTool(client, {
      name: "create_version",
      description: "Create a new version for a site before uploading its files (POST /v1beta1/{parent}/versions).",
      method: "POST",
      path: "/v1beta1/{parent}/versions",
      operationId: "firebasehosting.sites.versions.create",
      inputSchema: createVersionSchema,
      run: (input) =>
        client.createVersion(
          { parent: input.parent, sizeBytes: input.sizeBytes, versionId: input.versionId },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "clone_version",
      description: "Clone an existing version onto a target site (POST /v1beta1/{parent}/versions:clone).",
      method: "POST",
      path: "/v1beta1/{parent}/versions:clone",
      operationId: "firebasehosting.sites.versions.clone",
      inputSchema: cloneVersionSchema,
      run: (input) => client.cloneVersion({ parent: input.parent }, (input.body ?? {}) as Record<string, unknown>),
    }),
    makeTool(client, {
      name: "populate_version_files",
      description: "Register content files with a version and receive the upload URL (POST /v1beta1/{parent}:populateFiles).",
      method: "POST",
      path: "/v1beta1/{parent}:populateFiles",
      operationId: "firebasehosting.sites.versions.populateFiles",
      inputSchema: populateFilesSchema,
      run: (input) =>
        client.populateVersionFiles({ parent: input.parent }, input.files === undefined ? {} : { files: input.files }),
    }),
    makeTool(client, {
      name: "delete_version",
      description: "Delete a version and mark it DELETED (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "firebasehosting.sites.versions.delete",
      inputSchema: deleteVersionSchema,
      run: (input) =>
        client.deleteVersion({
          name: input.name,
          allowMissing: input.allowMissing,
          etag: input.etag,
          validateOnly: input.validateOnly,
        }),
    }),
    makeTool(client, {
      name: "get_version",
      description: "Get a version created for a site (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "firebasehosting.sites.versions.get",
      inputSchema: getVersionSchema,
      run: (input) => client.getVersion({ name: input.name }),
    }),
    makeTool(client, {
      name: "patch_version",
      description: "Update version metadata, for example CREATED to FINALIZED (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "firebasehosting.sites.versions.patch",
      inputSchema: patchVersionSchema,
      run: (input) =>
        client.patchVersion(
          { name: input.name, updateMask: input.updateMask, validateOnly: input.validateOnly },
          (input.body ?? {}) as Record<string, unknown>
        ),
    }),
    makeTool(client, {
      name: "update_domain",
      description: "Update a domain mapping, creating it when absent (PUT /v1beta1/{name}).",
      method: "PUT",
      path: "/v1beta1/{name}",
      operationId: "firebasehosting.sites.domains.update",
      inputSchema: updateDomainSchema,
      run: (input) => client.updateDomain({ name: input.name }, (input.body ?? {}) as Record<string, unknown>),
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
