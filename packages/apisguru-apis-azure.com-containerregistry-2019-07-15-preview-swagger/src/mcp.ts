import { z } from "zod";
import { ApiError, RegistryClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const pagingSchema = z
  .object({
    last: z.string().min(1).optional().describe("Last item of the previous page; results are lexically after it"),
    n: z.number().int().positive().optional().describe("Maximum number of items to return"),
  })
  .strict();

const orderedPagingSchema = pagingSchema.extend({
  orderby: z.string().min(1).optional().describe("Field used to order the results"),
});

const tagListSchema = orderedPagingSchema.extend({
  digest: z.string().min(1).optional().describe("Filter tags by manifest digest"),
});

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Name of the image, including its namespace"),
  })
  .strict();

const nameReferenceSchema = z
  .object({
    name: z.string().min(1).describe("Name of the image, including its namespace"),
    reference: z.string().min(1).describe("Tag or digest pointing to a specific artifact"),
  })
  .strict();

const changeableAttributesSchema = z
  .object({
    deleteEnabled: z.boolean().optional().describe("Allow deletion"),
    listEnabled: z.boolean().optional().describe("Allow listing"),
    readEnabled: z.boolean().optional().describe("Allow reads"),
    writeEnabled: z.boolean().optional().describe("Allow writes"),
  })
  .strict();

const attributesSchema = nameSchema.extend({
  attributes: changeableAttributesSchema.describe("Attribute flags to apply"),
});

const referenceAttributesSchema = nameReferenceSchema.extend({
  attributes: changeableAttributesSchema.describe("Attribute flags to apply"),
});

const v2DescriptorSchema = z
  .object({
    digest: z.string().min(1).optional().describe("Layer digest"),
    mediaType: z.string().min(1).optional().describe("Layer media type"),
    size: z.number().int().nonnegative().optional().describe("Layer size in bytes"),
  })
  .strict();

const manifestSchema = z
  .object({
    schemaVersion: z.number().int().optional().describe("Manifest schema version"),
    mediaType: z.string().min(1).optional().describe("Manifest media type"),
    name: z.string().min(1).optional().describe("Image name"),
    tag: z.string().min(1).optional().describe("Image tag"),
    architecture: z.string().min(1).optional().describe("CPU architecture"),
    config: v2DescriptorSchema.optional().describe("Config descriptor"),
    layers: z.array(v2DescriptorSchema).optional().describe("Layer descriptors"),
  })
  .strict();

const refreshTokenSchema = z
  .object({
    grant_type: z
      .enum(["access_token_refresh_token", "access_token", "refresh_token"])
      .describe("Grant type of the exchange"),
    service: z.string().min(1).describe("Name of the Azure container registry"),
    tenant: z.string().min(1).optional().describe("AAD tenant of the AAD credentials"),
    refresh_token: z.string().min(1).optional().describe("AAD refresh token"),
    access_token: z.string().min(1).optional().describe("AAD access token"),
  })
  .strict();

const loginTokenSchema = z
  .object({
    service: z.string().min(1).describe("Name of the Azure container registry"),
    scope: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .describe("Requested scope, e.g. registry:catalog:*"),
  })
  .strict();

const accessTokenSchema = z
  .object({
    grant_type: z.literal("refresh_token").describe("Grant type, always refresh_token"),
    service: z.string().min(1).describe("Name of the Azure container registry"),
    scope: z.string().min(1).describe("Requested scope"),
    refresh_token: z.string().min(1).describe("Valid ACR refresh token"),
  })
  .strict();

const manifestReadSchema = nameReferenceSchema.extend({
  accept: z
    .string()
    .min(1)
    .optional()
    .describe("Accept header, e.g. application/vnd.docker.distribution.manifest.v2+json"),
});

const manifestWriteSchema = nameReferenceSchema.extend({
  manifest: manifestSchema.describe("Manifest payload to push"),
});

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RegistryClient): readonly McpTool[] {
  return [
    {
      name: "get_acr_repositories",
      description: "List the repositories of the registry from GET /acr/v1/_catalog.",
      method: "GET",
      path: "/acr/v1/_catalog",
      operationId: "GetAcrRepositories",
      inputSchema: pagingSchema,
      handler: (input) => run(pagingSchema, input, (parsed) => client.getAcrRepositories(parsed)),
    },
    {
      name: "delete_acr_repository",
      description: "Delete the repository identified by name from DELETE /acr/v1/{name}.",
      method: "DELETE",
      path: "/acr/v1/{name}",
      operationId: "DeleteAcrRepository",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, (parsed) => client.deleteAcrRepository(parsed.name)),
    },
    {
      name: "get_acr_repository_attributes",
      description: "Read repository attributes from GET /acr/v1/{name}.",
      method: "GET",
      path: "/acr/v1/{name}",
      operationId: "GetAcrRepositoryAttributes",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, (parsed) => client.getAcrRepositoryAttributes(parsed.name)),
    },
    {
      name: "update_acr_repository_attributes",
      description: "Update repository attributes with PATCH /acr/v1/{name}.",
      method: "PATCH",
      path: "/acr/v1/{name}",
      operationId: "UpdateAcrRepositoryAttributes",
      inputSchema: attributesSchema,
      handler: (input) =>
        run(attributesSchema, input, async (parsed) => {
          await client.updateAcrRepositoryAttributes(parsed.name, parsed.attributes);
        }),
    },
    {
      name: "get_acr_manifests",
      description: "List the manifests of a repository from GET /acr/v1/{name}/_manifests.",
      method: "GET",
      path: "/acr/v1/{name}/_manifests",
      operationId: "GetAcrManifests",
      inputSchema: nameSchema.merge(orderedPagingSchema),
      handler: (input) =>
        run(nameSchema.merge(orderedPagingSchema), input, (parsed) =>
          client.getAcrManifests(parsed.name, { last: parsed.last, n: parsed.n, orderby: parsed.orderby })
        ),
    },
    {
      name: "get_acr_manifest_attributes",
      description: "Read manifest attributes from GET /acr/v1/{name}/_manifests/{reference}.",
      method: "GET",
      path: "/acr/v1/{name}/_manifests/{reference}",
      operationId: "GetAcrManifestAttributes",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, (parsed) =>
          client.getAcrManifestAttributes(parsed.name, parsed.reference)
        ),
    },
    {
      name: "update_acr_manifest_attributes",
      description: "Update manifest attributes with PATCH /acr/v1/{name}/_manifests/{reference}.",
      method: "PATCH",
      path: "/acr/v1/{name}/_manifests/{reference}",
      operationId: "UpdateAcrManifestAttributes",
      inputSchema: referenceAttributesSchema,
      handler: (input) =>
        run(referenceAttributesSchema, input, async (parsed) => {
          await client.updateAcrManifestAttributes(parsed.name, parsed.reference, parsed.attributes);
        }),
    },
    {
      name: "get_acr_tags",
      description: "List the tags of a repository from GET /acr/v1/{name}/_tags.",
      method: "GET",
      path: "/acr/v1/{name}/_tags",
      operationId: "GetAcrTags",
      inputSchema: nameSchema.merge(tagListSchema),
      handler: (input) =>
        run(nameSchema.merge(tagListSchema), input, (parsed) =>
          client.getAcrTags(parsed.name, {
            last: parsed.last,
            n: parsed.n,
            orderby: parsed.orderby,
            digest: parsed.digest,
          })
        ),
    },
    {
      name: "delete_acr_tag",
      description: "Delete a tag with DELETE /acr/v1/{name}/_tags/{reference}.",
      method: "DELETE",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "DeleteAcrTag",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, async (parsed) => {
          await client.deleteAcrTag(parsed.name, parsed.reference);
        }),
    },
    {
      name: "get_acr_tag_attributes",
      description: "Read tag attributes from GET /acr/v1/{name}/_tags/{reference}.",
      method: "GET",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "GetAcrTagAttributes",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, (parsed) => client.getAcrTagAttributes(parsed.name, parsed.reference)),
    },
    {
      name: "update_acr_tag_attributes",
      description: "Update tag attributes with PATCH /acr/v1/{name}/_tags/{reference}.",
      method: "PATCH",
      path: "/acr/v1/{name}/_tags/{reference}",
      operationId: "UpdateAcrTagAttributes",
      inputSchema: referenceAttributesSchema,
      handler: (input) =>
        run(referenceAttributesSchema, input, async (parsed) => {
          await client.updateAcrTagAttributes(parsed.name, parsed.reference, parsed.attributes);
        }),
    },
    {
      name: "get_acr_refresh_token_from_exchange",
      description: "Exchange AAD tokens for an ACR refresh token via POST /oauth2/exchange.",
      method: "POST",
      path: "/oauth2/exchange",
      operationId: "GetAcrRefreshTokenFromExchange",
      inputSchema: refreshTokenSchema,
      handler: (input) => run(refreshTokenSchema, input, (parsed) => client.getAcrRefreshTokenFromExchange(parsed)),
    },
    {
      name: "get_acr_access_token_from_login",
      description:
        "Exchange user name, password and scope for an ACR access token via GET /oauth2/token.",
      method: "GET",
      path: "/oauth2/token",
      operationId: "GetAcrAccessTokenFromLogin",
      inputSchema: loginTokenSchema,
      handler: (input) => run(loginTokenSchema, input, (parsed) => client.getAcrAccessTokenFromLogin(parsed)),
    },
    {
      name: "get_acr_access_token",
      description: "Exchange an ACR refresh token for an access token via POST /oauth2/token.",
      method: "POST",
      path: "/oauth2/token",
      operationId: "GetAcrAccessToken",
      inputSchema: accessTokenSchema,
      handler: (input) => run(accessTokenSchema, input, (parsed) => client.getAcrAccessToken(parsed)),
    },
    {
      name: "get_docker_registry_v2_support",
      description: "Check that the registry supports Docker Registry HTTP API v2 via GET /v2/.",
      method: "GET",
      path: "/v2/",
      operationId: "GetDockerRegistryV2Support",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async () => {
          await client.getDockerRegistryV2Support();
        }),
    },
    {
      name: "get_repositories",
      description: "List repositories through the Docker Registry API from GET /v2/_catalog.",
      method: "GET",
      path: "/v2/_catalog",
      operationId: "GetRepositories",
      inputSchema: pagingSchema,
      handler: (input) => run(pagingSchema, input, (parsed) => client.getRepositories(parsed)),
    },
    {
      name: "delete_manifest",
      description: "Delete a manifest by digest with DELETE /v2/{name}/manifests/{reference}.",
      method: "DELETE",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "DeleteManifest",
      inputSchema: nameReferenceSchema,
      handler: (input) =>
        run(nameReferenceSchema, input, async (parsed) => {
          await client.deleteManifest(parsed.name, parsed.reference);
        }),
    },
    {
      name: "get_manifest",
      description: "Pull the manifest of an image from GET /v2/{name}/manifests/{reference}.",
      method: "GET",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "GetManifest",
      inputSchema: manifestReadSchema,
      handler: (input) =>
        run(manifestReadSchema, input, (parsed) =>
          client.getManifest(parsed.name, parsed.reference, { accept: parsed.accept })
        ),
    },
    {
      name: "create_manifest",
      description: "Push a manifest with PUT /v2/{name}/manifests/{reference}.",
      method: "PUT",
      path: "/v2/{name}/manifests/{reference}",
      operationId: "CreateManifest",
      inputSchema: manifestWriteSchema,
      handler: (input) =>
        run(manifestWriteSchema, input, async (parsed) => {
          await client.createManifest(parsed.name, parsed.reference, parsed.manifest);
        }),
    },
    {
      name: "get_tag_list",
      description: "List the tags of a repository from GET /v2/{name}/tags/list.",
      method: "GET",
      path: "/v2/{name}/tags/list",
      operationId: "GetTagList",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, (parsed) => client.getTagList(parsed.name)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RegistryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RegistryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RegistryClient());

export type { ClientOptions };
