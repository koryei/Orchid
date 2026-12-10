import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Manifest,
  type RegistryResult,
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

/** Semantic MCP server exposing every operation of the registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const nameSchema = z.string().min(1).describe("Name of the image (including the namespace)");
const referenceSchema = z.string().min(1).describe("A tag or a digest pointing to a specific image");
const pageSchema = {
  last: z.string().min(1).optional().describe("Last item of the previous page"),
  n: z.number().int().positive().optional().describe("Maximum number of items to return"),
};
const orderSchema = z.string().min(1).optional().describe("orderby query parameter");

const changeableAttributesSchema = z
  .object({
    deleteEnabled: z.boolean().optional(),
    listEnabled: z.boolean().optional(),
    readEnabled: z.boolean().optional(),
    writeEnabled: z.boolean().optional(),
  })
  .strict()
  .describe("Changeable attributes of the resource");

const emptySchema = z.object({}).strict();
const nameSchemaObj = z.object({ name: nameSchema }).strict();
const nameReferenceSchema = z.object({ name: nameSchema, reference: referenceSchema }).strict();
const nameAttributesSchema = z
  .object({ name: nameSchema, attributes: changeableAttributesSchema })
  .strict();
const nameReferenceAttributesSchema = z
  .object({ name: nameSchema, reference: referenceSchema, attributes: changeableAttributesSchema })
  .strict();
const catalogSchema = z.object(pageSchema).strict();
const manifestsSchema = z.object({ name: nameSchema, ...pageSchema, orderby: orderSchema }).strict();
const tagsSchema = z
  .object({
    name: nameSchema,
    ...pageSchema,
    orderby: orderSchema,
    digest: z.string().min(1).optional().describe("Filter by digest"),
  })
  .strict();
const exchangeSchema = z
  .object({
    grant_type: z.enum(["access_token_refresh_token", "access_token", "refresh_token"]),
    service: z.string().min(1).describe("Name of the Azure container registry"),
    tenant: z.string().min(1).optional().describe("AAD tenant of the AAD credentials"),
    refresh_token: z.string().min(1).optional().describe("AAD refresh token"),
    access_token: z.string().min(1).optional().describe("AAD access token"),
  })
  .strict();
const loginTokenSchema = z
  .object({
    service: z.string().min(1).describe("Name of the Azure container registry"),
    scope: z.string().min(1).describe("Requested scope, e.g. registry:catalog:*"),
  })
  .strict();
const refreshTokenSchema = z
  .object({
    grant_type: z.literal("refresh_token"),
    service: z.string().min(1),
    scope: z.string().min(1),
    refresh_token: z.string().min(1),
  })
  .strict();
const blobNameDigestSchema = z
  .object({ name: nameSchema, digest: z.string().min(1).describe("Digest of the blob") })
  .strict();
const mountSchema = z
  .object({
    name: nameSchema,
    from: z.string().min(1).describe("Name of the source repository"),
    mount: z.string().min(1).describe("Digest of the blob to mount"),
  })
  .strict();
const manifestGetSchema = z
  .object({
    name: nameSchema,
    reference: referenceSchema,
    accept: z.string().min(1).optional().describe("Accept header value for the manifest media type"),
  })
  .strict();
const manifestPutSchema = z
  .object({
    name: nameSchema,
    reference: referenceSchema,
    manifest: z
      .object({ schemaVersion: z.number().int().optional(), mediaType: z.string().optional() })
      .catchall(z.unknown())
      .describe("Manifest body"),
  })
  .strict();
const locationSchema = z
  .object({
    location: z
      .string()
      .min(1)
      .describe("Upload link from a previous response, without the leading slash"),
  })
  .strict();
const uploadChunkSchema = z
  .object({
    location: z.string().min(1).describe("Upload link from a previous response"),
    data: z.string().describe("Raw chunk of blob data"),
  })
  .strict();
const endUploadSchema = z
  .object({
    location: z.string().min(1).describe("Upload link from a previous response"),
    digest: z.string().min(1).describe("Digest of the completed blob"),
    data: z.string().optional().describe("Optional raw blob data completing the upload"),
  })
  .strict();

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function summarize(result: RegistryResult): Record<string, unknown> {
  const parsed = result.text.length === 0 ? null : safeJson(result.text);
  return {
    status: result.status,
    headers: Object.fromEntries(result.headers.entries()),
    body: parsed === undefined ? result.text : parsed,
  };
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    return errorResult(new Error(issues.join("; ")));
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
      name: "repository_get_list",
      description: "List repositories in the registry (GET /acr/v1/_catalog).",
      method: "GET",
      path: "/acr/v1/_catalog",
      operationId: "Repository_GetList",
      inputSchema: catalogSchema,
      handler: (input) =>
        run(catalogSchema, input, (p) => client.getCatalog({ last: p.last, n: p.n })),
    },
    {
      name: "repository_delete",
      description: "Delete the repository identified by name (DELETE /acr/v1/{name}).",
      method: "DELETE",
      path: "/acr/v1/{name}",
      operationId: "Repository_Delete",
      inputSchema: nameSchemaObj,
      handler: (input) => run(nameSchemaObj, input, (p) => client.deleteRepository(p.name)),
    },
    {
      name: "repository_get_attributes",
      description: "Get repository attributes (GET /acr/v1/{name}).",
      method: "GET",
      path: "/acr/v1/{name}",
      operationId: "Repository_GetAttributes",
      inputSchema: nameSchemaObj,
      handler: (input) => run(nameSchemaObj, input, (p) => client.getRepositoryAttributes(p.name)),
    },
    {
      name: "repository_update_attributes",
      description: "Update repository attributes (PATCH /acr/v1/{name}).",
      method: "PATCH",
      path: "/acr/v1/{name}",
      operationId: "Repository_UpdateAttributes",
      inputSchema: nameAttributesSchema,
      handler: (input) =>
        run(nameAttributesSchema, input, async (p) =>
          summarize(await client.updateRepositoryAttributes(p.name, p.attributes))
        ),
    },
    {
      name: "manifests_get_list",
      description: "List manifests of a repository (GET /acr/v1/{name}/_manifests).",
      method: "GET",
      path: "/acr/v1/{name}/_manifests",
      operationId: "Manifests_GetList",
      inputSchema: manifestsSchema,
      handler: (input) =>
        run(manifestsSchema, input, (p) =>
          client.listManifests(p.name, { last: p.last, n: p.n, orderby: p.orderby })
        ),
    },
    {
      name: "manifests_get_attributes",
      description: "Get manifest attributes (GET /acr/v1/{name}/_manifests/{reference}).",
      method: "GET",
      path: "/acr/v1/{name}/_manifests/{reference}",
      operationId: "Manifests_GetAttributes",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, (p) => client.getManifestAttributes(p.name, p.reference)),
    },
    {
      name: "manifests_update_attributes",
      description: "Update manifest attributes (PATCH /acr/v1/{name}/_manifests/{reference}).",
      method: "PATCH",
      path: "/acr/v1/{name}/_manifests/{reference}",
      operationId: "Manifests_UpdateAttributes",
      inputSchema: nameReferenceAttributesSchema,
      handler: (input) =>
        run(nameReferenceAttributesSchema, input, async (p) =>
          summarize(await client.updateManifestAttributes(p.name, p.reference, p.attributes))
        ),
    },
    {
      name: "tag_get_list",
      description: "List tags of a repository (GET /acr/v1/{name}/_tags).",
      method: "GET",
      path: "/acr/v1/{name}/_tags",
      operationId: "Tag_GetList",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, (p) =>
          client.listTags(p.name, { last: p.last, n: p.n, orderby: p.orderby, digest: p.digest })
        ),
    },
    {
      name: "tag_delete",
      description: "Delete a tag (DELETE /acr/v1/{name}/_tags/{reference}).",
      method: "DELETE",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "Tag_Delete",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, (p) => client.deleteTag(p.name, p.reference)),
    },
    {
      name: "tag_get_attributes",
      description: "Get tag attributes (GET /acr/v1/{name}/_tags/{reference}).",
      method: "GET",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "Tag_GetAttributes",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, (p) => client.getTagAttributes(p.name, p.reference)),
    },
    {
      name: "tag_update_attributes",
      description: "Update tag attributes (PATCH /acr/v1/{name}/_tags/{reference}).",
      method: "PATCH",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "Tag_UpdateAttributes",
      inputSchema: nameReferenceAttributesSchema,
      handler: (input) =>
        run(nameReferenceAttributesSchema, input, async (p) =>
          summarize(await client.updateTagAttributes(p.name, p.reference, p.attributes))
        ),
    },
    {
      name: "refresh_tokens_get_from_exchange",
      description: "Exchange AAD tokens for an ACR refresh token (POST /oauth2/exchange).",
      method: "POST",
      path: "/oauth2/exchange",
      operationId: "RefreshTokens_GetFromExchange",
      inputSchema: exchangeSchema,
      handler: (input) => run(exchangeSchema, input, (p) => client.exchangeAadToken(p)),
    },
    {
      name: "access_tokens_get_from_login",
      description: "Exchange username, password and scope for an access token (GET /oauth2/token).",
      method: "GET",
      path: "/oauth2/token",
      operationId: "AccessTokens_GetFromLogin",
      inputSchema: loginTokenSchema,
      handler: (input) =>
        run(loginTokenSchema, input, (p) =>
          client.getAccessTokenFromLogin({ service: p.service, scope: p.scope })
        ),
    },
    {
      name: "access_tokens_get",
      description: "Exchange an ACR refresh token for an access token (POST /oauth2/token).",
      method: "POST",
      path: "/oauth2/token",
      operationId: "AccessTokens_Get",
      inputSchema: refreshTokenSchema,
      handler: (input) => run(refreshTokenSchema, input, (p) => client.getAccessToken(p)),
    },
    {
      name: "v2_support_check",
      description: "Check whether the registry supports the Docker Registry HTTP API v2 (GET /v2/).",
      method: "GET",
      path: "/v2/",
      operationId: "V2Support_Check",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => summarize(await client.checkV2Support())),
    },
    {
      name: "blob_mount",
      description: "Mount a blob from another repository (POST /v2/{name}/blobs/uploads/).",
      method: "POST",
      path: "/v2/{name}/blobs/uploads/",
      operationId: "Blob_Mount",
      inputSchema: mountSchema,
      handler: (input) =>
        run(mountSchema, input, async (p) =>
          summarize(await client.mountBlob(p.name, { from: p.from, mount: p.mount }))
        ),
    },
    {
      name: "blob_delete",
      description: "Remove an already uploaded blob (DELETE /v2/{name}/blobs/{digest}).",
      method: "DELETE",
      path: "/v2/{name}/blobs/{digest}",
      operationId: "Blob_Delete",
      inputSchema: blobNameDigestSchema,
      handler: (input) =>
        run(blobNameDigestSchema, input, async (p) =>
          summarize(await client.deleteBlob(p.name, p.digest))
        ),
    },
    {
      name: "blob_get",
      description: "Retrieve a blob by digest (GET /v2/{name}/blobs/{digest}).",
      method: "GET",
      path: "/v2/{name}/blobs/{digest}",
      operationId: "Blob_Get",
      inputSchema: blobNameDigestSchema,
      handler: (input) =>
        run(blobNameDigestSchema, input, async (p) => summarize(await client.getBlob(p.name, p.digest))),
    },
    {
      name: "blob_check",
      description: "Check a blob exists and return only headers (HEAD /v2/{name}/blobs/{digest}).",
      method: "HEAD",
      path: "/v2/{name}/blobs/{digest}",
      operationId: "Blob_Check",
      inputSchema: blobNameDigestSchema,
      handler: (input) =>
        run(blobNameDigestSchema, input, async (p) =>
          summarize(await client.checkBlob(p.name, p.digest))
        ),
    },
    {
      name: "manifests_delete",
      description: "Delete a manifest by digest (DELETE /v2/{name}/manifests/{reference}).",
      method: "DELETE",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "Manifests_Delete",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, async (p) =>
          summarize(await client.deleteManifest(p.name, p.reference))
        ),
    },
    {
      name: "manifests_get",
      description: "Get a manifest by tag or digest (GET /v2/{name}/manifests/{reference}).",
      method: "GET",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "Manifests_Get",
      inputSchema: manifestGetSchema,
      handler: (input) =>
        run(manifestGetSchema, input, (p) => client.getManifest(p.name, p.reference, p.accept)),
    },
    {
      name: "manifests_create",
      description: "Create or update a manifest (PUT /v2/{name}/manifests/{reference}).",
      method: "PUT",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "Manifests_Create",
      inputSchema: manifestPutSchema,
      handler: (input) =>
        run(manifestPutSchema, input, async (p) =>
          summarize(await client.createManifest(p.name, p.reference, p.manifest as Manifest))
        ),
    },
    {
      name: "blob_cancel_upload",
      description: "Cancel an outstanding blob upload (DELETE /{nextBlobUuidLink}).",
      method: "DELETE",
      path: "/{nextBlobUuidLink}",
      operationId: "Blob_CancelUpload",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (p) => summarize(await client.cancelBlobUpload(p.location))),
    },
    {
      name: "blob_get_status",
      description: "Get the status of a resumable upload (GET /{nextBlobUuidLink}).",
      method: "GET",
      path: "/{nextBlobUuidLink}",
      operationId: "Blob_GetStatus",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (p) =>
          summarize(await client.getBlobUploadStatus(p.location))
        ),
    },
    {
      name: "blob_upload",
      description:
        "Upload a stream of blob data without completing the upload (PATCH /{nextBlobUuidLink}).",
      method: "PATCH",
      path: "/{nextBlobUuidLink}",
      operationId: "Blob_Upload",
      inputSchema: uploadChunkSchema,
      handler: (input) =>
        run(uploadChunkSchema, input, async (p) =>
          summarize(await client.uploadBlobChunk(p.location, p.data))
        ),
    },
    {
      name: "blob_end_upload",
      description: "Complete a blob upload with an optional final chunk (PUT /{nextBlobUuidLink}).",
      method: "PUT",
      path: "/{nextBlobUuidLink}",
      operationId: "Blob_EndUpload",
      inputSchema: endUploadSchema,
      handler: (input) =>
        run(endUploadSchema, input, async (p) =>
          summarize(await client.endBlobUpload(p.location, { digest: p.digest, data: p.data }))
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

export type { ClientOptions };
