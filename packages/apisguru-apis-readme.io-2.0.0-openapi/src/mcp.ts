import { z } from "zod";
import {
  ApiError,
  ReadmeClient,
  type ChangelogInput,
  type ClientOptions,
  type CustomPageInput,
  type DocInput,
  type JsonRecord,
  type JsonValue,
  type VersionInput,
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

/** Semantic MCP server exposing every operation of the ReadMe API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-readme.io-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Slug/identifier path segment: lowercase words separated by hyphens. */
const slug = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be a plain slug or ID`)
    .describe(`${label} (example: ${example})`);

const id = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const version = z
  .string()
  .min(1)
  .max(64)
  .regex(/^v?[0-9]+(\.[0-9]+)*$/, "version must look like v3.0")
  .optional()
  .describe("Docs project version header (`x-readme-version`), for example v3.0");

const pagination = {
  page: z.number().int().min(1).optional().describe("Page number, starts at 1"),
  perPage: z.number().int().min(1).max(100).optional().describe("Items per page (max 100)"),
};

const emptySchema = z.object({}).strict();

const versionedSchema = z.object({ version }).strict();

const pagedSchema = z.object({ ...pagination }).strict();

const pagedVersionedSchema = z.object({ ...pagination, version }).strict();

const slugSchema = z.object({ slug: slug("slug", "getting-started"), version }).strict();

const slugOnlySchema = z.object({ slug: slug("slug", "new-features") }).strict();

const idSchema = z.object({ id: id("id", "63a1c2b4d5e6f7a8b9c0d1e2") }).strict();

const idFileSchema = z
  .object({
    id: id("id", "63a1c2b4d5e6f7a8b9c0d1e2"),
    spec: z.string().min(1).describe("OpenAPI or Swagger document contents"),
  })
  .strict();

const uploadSchema = z
  .object({
    spec: z.string().min(1).describe("OpenAPI or Swagger document contents"),
    version,
  })
  .strict();

const swaggerUploadSchema = z
  .object({ swagger: z.string().min(1).describe("Swagger document contents") })
  .strict();

const swaggerUpdateSchema = z
  .object({
    id: id("id", "63a1c2b4d5e6f7a8b9c0d1e2"),
    swagger: z.string().min(1).describe("Swagger document contents"),
  })
  .strict();

const changelogSchema = z
  .object({
    title: z.string().min(1).describe("Title of the changelog"),
    body: z.string().min(1).describe("Body content of the changelog"),
    hidden: z.boolean().optional().describe("Visibility of the changelog"),
    type: z.enum(["", "added", "fixed", "improved", "deprecated", "removed"]).optional(),
  })
  .strict();

const changelogUpdateSchema = changelogSchema
  .extend({ slug: slug("slug", "new-features") })
  .strict();

const customPageSchema = z
  .object({
    title: z.string().min(1).describe("Title of the custom page"),
    body: z.string().optional().describe("Body formatted in Markdown"),
    html: z.string().optional().describe("Body formatted in HTML"),
    hidden: z.boolean().optional().describe("Visibility of the custom page"),
    htmlmode: z.boolean().optional().describe("Display `html` instead of `body`"),
  })
  .strict();

const customPageUpdateSchema = customPageSchema
  .extend({ slug: slug("slug", "about-us") })
  .strict();

const docSchema = z
  .object({
    title: z.string().min(1).describe("Title of the page"),
    category: id("category", "63a1c2b4d5e6f7a8b9c0d1e2"),
    body: z.string().optional().describe("Markdown body of the page"),
    hidden: z.boolean().optional().describe("Visibility of the page"),
    parentDoc: id("parentDoc", "63a1c2b4d5e6f7a8b9c0d1e2").optional(),
    type: z.enum(["basic", "error", "link"]).optional(),
    version,
  })
  .strict();

const docUpdateSchema = docSchema
  .extend({ slug: slug("slug", "new-features") })
  .strict();

const docGetSchema = z.object({ slug: slug("slug", "new-features"), version }).strict();

const searchSchema = z
  .object({
    search: z.string().min(1).max(500).describe("Search string to look for"),
    version,
  })
  .strict();

const versionBodySchema = z
  .object({
    version: z
      .string()
      .min(1)
      .max(64)
      .regex(/^v?[0-9]+(\.[0-9]+)*$/, "version must be a semantic version")
      .describe("Semantic version, for example v2.0"),
    from: z
      .string()
      .min(1)
      .max(64)
      .regex(/^v?[0-9]+(\.[0-9]+)*$/, "from must be a semantic version")
      .describe("Semantic version to use as the base fork"),
    codename: z.string().max(255).optional().describe("Dubbed name of the version"),
    is_beta: z.boolean().optional(),
    is_deprecated: z.boolean().optional(),
    is_hidden: z.boolean().optional(),
    is_stable: z.boolean().optional(),
  })
  .strict();

const versionIdSchema = z
  .object({
    versionId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "versionId must be a plain identifier")
      .describe("Semver version identifier (example: v2.0)"),
  })
  .strict();

const versionUpdateSchema = versionBodySchema.extend(versionIdSchema.shape).strict();

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: ReadmeClient): readonly McpTool[] {
  return [
    {
      name: "get_project",
      description: "Get metadata about the current project from GET /.",
      method: "GET",
      path: "/",
      operationId: "getProject",
      inputSchema: versionedSchema,
      handler: (input) =>
        run(versionedSchema, input, async (parsed): Promise<JsonRecord> =>
          client.getProject({ version: parsed.version })
        ),
    },
    {
      name: "get_api_specification",
      description: "Get metadata for the uploaded API specifications from GET /api-specification.",
      method: "GET",
      path: "/api-specification",
      operationId: "getAPISpecification",
      inputSchema: pagedVersionedSchema,
      handler: (input) =>
        run(pagedVersionedSchema, input, async (parsed): Promise<JsonValue> =>
          client.getApiSpecification({
            page: parsed.page,
            perPage: parsed.perPage,
            version: parsed.version,
          })
        ),
    },
    {
      name: "upload_api_specification",
      description: "Upload an API specification to ReadMe from POST /api-specification.",
      method: "POST",
      path: "/api-specification",
      operationId: "uploadAPISpecification",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<JsonValue> =>
          client.uploadApiSpecification(parsed.spec, { version: parsed.version })
        ),
    },
    {
      name: "delete_api_specification",
      description: "Delete an API specification from DELETE /api-specification/{id}.",
      method: "DELETE",
      path: "/api-specification/{id}",
      operationId: "deleteAPISpecification",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<null> => {
          await client.deleteApiSpecification(parsed.id);
          return null;
        }),
    },
    {
      name: "update_api_specification",
      description: "Update an API specification from PUT /api-specification/{id}.",
      method: "PUT",
      path: "/api-specification/{id}",
      operationId: "updateAPISpecification",
      inputSchema: idFileSchema,
      handler: (input) =>
        run(idFileSchema, input, async (parsed): Promise<JsonValue> =>
          client.updateApiSpecification(parsed.id, parsed.spec)
        ),
    },
    {
      name: "get_category",
      description: "Get the category with this slug from GET /categories/{slug}.",
      method: "GET",
      path: "/categories/{slug}",
      operationId: "getCategory",
      inputSchema: slugSchema,
      handler: (input) =>
        run(slugSchema, input, async (parsed): Promise<JsonRecord> =>
          client.getCategory(parsed.slug, { version: parsed.version })
        ),
    },
    {
      name: "get_category_docs",
      description: "Get docs and child docs within a category from GET /categories/{slug}/docs.",
      method: "GET",
      path: "/categories/{slug}/docs",
      operationId: "getCategoryDocs",
      inputSchema: slugSchema,
      handler: (input) =>
        run(slugSchema, input, async (parsed): Promise<JsonValue> =>
          client.getCategoryDocs(parsed.slug, { version: parsed.version })
        ),
    },
    {
      name: "get_changelogs",
      description: "List changelogs for the project from GET /changelogs.",
      method: "GET",
      path: "/changelogs",
      operationId: "getChangelogs",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<JsonValue> =>
          client.getChangelogs({ page: parsed.page, perPage: parsed.perPage })
        ),
    },
    {
      name: "create_changelog",
      description: "Create a changelog inside this project from POST /changelogs.",
      method: "POST",
      path: "/changelogs",
      operationId: "createChangelog",
      inputSchema: changelogSchema,
      handler: (input) =>
        run(changelogSchema, input, async (parsed): Promise<JsonRecord> =>
          client.createChangelog(parsed as ChangelogInput)
        ),
    },
    {
      name: "delete_changelog",
      description: "Delete the changelog with this slug from DELETE /changelogs/{slug}.",
      method: "DELETE",
      path: "/changelogs/{slug}",
      operationId: "deleteChangelog",
      inputSchema: slugOnlySchema,
      handler: (input) =>
        run(slugOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteChangelog(parsed.slug);
          return null;
        }),
    },
    {
      name: "get_changelog",
      description: "Get the changelog with this slug from GET /changelogs/{slug}.",
      method: "GET",
      path: "/changelogs/{slug}",
      operationId: "getChangelog",
      inputSchema: slugOnlySchema,
      handler: (input) =>
        run(slugOnlySchema, input, async (parsed): Promise<JsonRecord> =>
          client.getChangelog(parsed.slug)
        ),
    },
    {
      name: "update_changelog",
      description: "Update the changelog with this slug from PUT /changelogs/{slug}.",
      method: "PUT",
      path: "/changelogs/{slug}",
      operationId: "updateChangelog",
      inputSchema: changelogUpdateSchema,
      handler: (input) =>
        run(changelogUpdateSchema, input, async (parsed): Promise<JsonRecord> => {
          const { slug: pageSlug, ...body } = parsed;
          return client.updateChangelog(pageSlug, body as ChangelogInput);
        }),
    },
    {
      name: "get_custom_pages",
      description: "List custom pages for the project from GET /custompages.",
      method: "GET",
      path: "/custompages",
      operationId: "getCustomPages",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<JsonValue> =>
          client.getCustomPages({ page: parsed.page, perPage: parsed.perPage })
        ),
    },
    {
      name: "create_custom_page",
      description: "Create a custom page inside this project from POST /custompages.",
      method: "POST",
      path: "/custompages",
      operationId: "createCustomPage",
      inputSchema: customPageSchema,
      handler: (input) =>
        run(customPageSchema, input, async (parsed): Promise<JsonRecord> =>
          client.createCustomPage(parsed as CustomPageInput)
        ),
    },
    {
      name: "delete_custom_page",
      description: "Delete the custom page with this slug from DELETE /custompages/{slug}.",
      method: "DELETE",
      path: "/custompages/{slug}",
      operationId: "deleteCustomPage",
      inputSchema: slugOnlySchema,
      handler: (input) =>
        run(slugOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteCustomPage(parsed.slug);
          return null;
        }),
    },
    {
      name: "get_custom_page",
      description: "Get the custom page with this slug from GET /custompages/{slug}.",
      method: "GET",
      path: "/custompages/{slug}",
      operationId: "getCustomPage",
      inputSchema: slugOnlySchema,
      handler: (input) =>
        run(slugOnlySchema, input, async (parsed): Promise<JsonRecord> =>
          client.getCustomPage(parsed.slug)
        ),
    },
    {
      name: "update_custom_page",
      description: "Update the custom page with this slug from PUT /custompages/{slug}.",
      method: "PUT",
      path: "/custompages/{slug}",
      operationId: "updateCustomPage",
      inputSchema: customPageUpdateSchema,
      handler: (input) =>
        run(customPageUpdateSchema, input, async (parsed): Promise<JsonRecord> => {
          const { slug: pageSlug, ...body } = parsed;
          return client.updateCustomPage(pageSlug, body as CustomPageInput);
        }),
    },
    {
      name: "create_doc",
      description: "Create a new doc inside this project from POST /docs.",
      method: "POST",
      path: "/docs",
      operationId: "createDoc",
      inputSchema: docSchema,
      handler: (input) =>
        run(docSchema, input, async (parsed): Promise<JsonRecord> => {
          const { version: docVersion, ...body } = parsed;
          return client.createDoc(body as DocInput, { version: docVersion });
        }),
    },
    {
      name: "search_docs",
      description: "Return all docs matching the search string from POST /docs/search.",
      method: "POST",
      path: "/docs/search",
      operationId: "searchDocs",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<JsonValue> =>
          client.searchDocs(parsed.search, { version: parsed.version })
        ),
    },
    {
      name: "delete_doc",
      description: "Delete the doc with this slug from DELETE /docs/{slug}.",
      method: "DELETE",
      path: "/docs/{slug}",
      operationId: "deleteDoc",
      inputSchema: docGetSchema,
      handler: (input) =>
        run(docGetSchema, input, async (parsed): Promise<null> => {
          await client.deleteDoc(parsed.slug, { version: parsed.version });
          return null;
        }),
    },
    {
      name: "get_doc",
      description: "Get the doc with this slug from GET /docs/{slug}.",
      method: "GET",
      path: "/docs/{slug}",
      operationId: "getDoc",
      inputSchema: docGetSchema,
      handler: (input) =>
        run(docGetSchema, input, async (parsed): Promise<JsonRecord> =>
          client.getDoc(parsed.slug, { version: parsed.version })
        ),
    },
    {
      name: "update_doc",
      description: "Update the doc with this slug from PUT /docs/{slug}.",
      method: "PUT",
      path: "/docs/{slug}",
      operationId: "updateDoc",
      inputSchema: docUpdateSchema,
      handler: (input) =>
        run(docUpdateSchema, input, async (parsed): Promise<JsonRecord> => {
          const { slug: docSlug, version: docVersion, ...body } = parsed;
          return client.updateDoc(docSlug, body as DocInput, { version: docVersion });
        }),
    },
    {
      name: "get_errors",
      description: "Get all error page types for this project from GET /errors.",
      method: "GET",
      path: "/errors",
      operationId: "getErrors",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<JsonValue> => client.getErrors()),
    },
    {
      name: "upload_swagger",
      description: "Deprecated Swagger upload from POST /swagger.",
      method: "POST",
      path: "/swagger",
      operationId: "uploadSwagger",
      inputSchema: swaggerUploadSchema,
      handler: (input) =>
        run(swaggerUploadSchema, input, async (parsed): Promise<JsonValue> =>
          client.uploadSwagger(parsed.swagger)
        ),
    },
    {
      name: "delete_swagger",
      description: "Deprecated Swagger delete from DELETE /swagger/{id}.",
      method: "DELETE",
      path: "/swagger/{id}",
      operationId: "deleteSwagger",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<null> => {
          await client.deleteSwagger(parsed.id);
          return null;
        }),
    },
    {
      name: "update_swagger",
      description: "Deprecated Swagger update from PUT /swagger/{id}.",
      method: "PUT",
      path: "/swagger/{id}",
      operationId: "updateSwagger",
      inputSchema: swaggerUpdateSchema,
      handler: (input) =>
        run(swaggerUpdateSchema, input, async (parsed): Promise<JsonValue> =>
          client.updateSwagger(parsed.id, parsed.swagger)
        ),
    },
    {
      name: "get_versions",
      description: "List versions for the project from GET /version.",
      method: "GET",
      path: "/version",
      operationId: "getVersions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<JsonValue> => client.getVersions()),
    },
    {
      name: "create_version",
      description: "Create a new version from POST /version.",
      method: "POST",
      path: "/version",
      operationId: "createVersion",
      inputSchema: versionBodySchema,
      handler: (input) =>
        run(versionBodySchema, input, async (parsed): Promise<JsonValue> =>
          client.createVersion(parsed as VersionInput)
        ),
    },
    {
      name: "delete_version",
      description: "Delete a version from DELETE /version/{versionId}.",
      method: "DELETE",
      path: "/version/{versionId}",
      operationId: "deleteVersion",
      inputSchema: versionIdSchema,
      handler: (input) =>
        run(versionIdSchema, input, async (parsed): Promise<JsonValue> =>
          client.deleteVersion(parsed.versionId)
        ),
    },
    {
      name: "get_version",
      description: "Return the version with this ID from GET /version/{versionId}.",
      method: "GET",
      path: "/version/{versionId}",
      operationId: "getVersion",
      inputSchema: versionIdSchema,
      handler: (input) =>
        run(versionIdSchema, input, async (parsed): Promise<JsonValue> =>
          client.getVersion(parsed.versionId)
        ),
    },
    {
      name: "update_version",
      description: "Update an existing version from PUT /version/{versionId}.",
      method: "PUT",
      path: "/version/{versionId}",
      operationId: "updateVersion",
      inputSchema: versionUpdateSchema,
      handler: (input) =>
        run(versionUpdateSchema, input, async (parsed): Promise<JsonValue> => {
          const { versionId: target, ...body } = parsed;
          return client.updateVersion(target, body as VersionInput);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ReadmeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ReadmeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ReadmeClient());

export type { ClientOptions };
