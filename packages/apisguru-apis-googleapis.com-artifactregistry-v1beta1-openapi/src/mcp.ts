import { z } from "zod";
import { ApiError, ArtifactRegistryClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Artifact Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-artifactregistry-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const hashSchema = z
  .object({
    type: z.enum(["HASH_TYPE_UNSPECIFIED", "SHA256", "MD5"]).optional(),
    value: z.string().optional(),
  })
  .strict();

const repositorySchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    format: z
      .enum(["FORMAT_UNSPECIFIED", "DOCKER", "MAVEN", "NPM", "APT", "YUM", "GOOGET", "PYTHON"])
      .optional(),
    kmsKeyName: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    sizeBytes: z.string().optional(),
    satisfiesPzs: z.boolean().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const tagSchema = z
  .object({
    name: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const exprSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const bindingSchema = z
  .object({
    role: z.string().optional(),
    members: z.array(z.string()).optional(),
    condition: exprSchema.optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional(),
  })
  .strict();

const systemShape = {
  access_token: z.string().optional().describe("OAuth access token query override"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().optional().describe("API key overriding the client key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

const viewSchema = z.enum(["VERSION_VIEW_UNSPECIFIED", "BASIC", "FULL"]);

const paging = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results"),
  pageToken: z.string().optional().describe("Token from a previous page of results"),
};

function withSystem<T extends z.ZodRawShape>(shape: T): z.ZodObject<T & typeof systemShape> {
  return z.object({ ...shape, ...systemShape }).strict();
}

const listLocationsSchema = withSystem({
  name: z.string().min(1).describe("The resource that owns the locations collection"),
  filter: z.string().optional().describe("Filter in AIP-160 syntax, e.g. displayName=tokyo"),
  ...paging,
});

const listRepositoriesSchema = withSystem({
  parent: z.string().min(1).describe("Parent resource, e.g. projects/p1/locations/us-central1"),
  ...paging,
});

const createRepositorySchema = withSystem({
  parent: z.string().min(1).describe("Parent resource where the repository is created"),
  repositoryId: z.string().optional().describe("The repository id to use"),
  body: repositorySchema.optional().describe("Repository resource to create"),
});

const listFilesSchema = withSystem({
  parent: z.string().min(1).describe("Repository whose files are listed"),
  filter: z.string().optional().describe("Filter expression on name or owner"),
  ...paging,
});

const listPackagesSchema = withSystem({
  parent: z.string().min(1).describe("Parent resource whose packages are listed"),
  ...paging,
});

const listVersionsSchema = withSystem({
  parent: z.string().min(1).describe("Parent resource whose versions are listed"),
  orderBy: z.string().optional().describe("Field to order results by"),
  view: viewSchema.optional().describe("View to return in the response"),
  ...paging,
});

const listTagsSchema = withSystem({
  parent: z.string().min(1).describe("Parent package whose tags are listed"),
  filter: z.string().optional().describe("Filter expression on version"),
  ...paging,
});

const createTagSchema = withSystem({
  parent: z.string().min(1).describe("Parent resource where the tag is created"),
  tagId: z.string().optional().describe("The tag id to use"),
  body: tagSchema.optional().describe("Tag resource to create"),
});

const deleteVersionSchema = withSystem({
  name: z.string().min(1).describe("The name of the version to delete"),
  force: z.boolean().optional().describe("Delete the version and every tag pointing to it"),
});

const getVersionSchema = withSystem({
  name: z.string().min(1).describe("The name of the version to retrieve"),
  view: viewSchema.optional().describe("View to return in the response"),
});

const patchTagSchema = withSystem({
  name: z.string().min(1).describe("The name of the tag to update"),
  updateMask: z.string().optional().describe("Fields to update (FieldMask)"),
  body: tagSchema.optional().describe("Tag resource with the new values"),
});

const getIamPolicySchema = withSystem({
  resource: z.string().min(1).describe("Resource whose policy is requested"),
  "options.requestedPolicyVersion": z
    .number()
    .int()
    .optional()
    .describe("Maximum policy version to format the policy with"),
});

const setIamPolicySchema = withSystem({
  resource: z.string().min(1).describe("Resource whose policy is being specified"),
  body: z
    .object({ policy: policySchema.optional() })
    .strict()
    .optional()
    .describe("Complete policy to apply to the resource"),
});

const testIamPermissionsSchema = withSystem({
  resource: z.string().min(1).describe("Resource whose permissions are checked"),
  body: z
    .object({ permissions: z.array(z.string()).optional() })
    .strict()
    .optional()
    .describe("Permissions to check for the resource"),
});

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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ArtifactRegistryClient): readonly McpTool[] {
  return [
    {
      name: "list_locations",
      description:
        "Lists information about the supported locations for Artifact Registry (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "artifactregistry.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) => run(listLocationsSchema, input, (parsed) => client.listLocations(parsed)),
    },
    {
      name: "list_repositories",
      description: "Lists repositories under a location (GET /v1beta1/{parent}/repositories).",
      method: "GET",
      path: "/v1beta1/{parent}/repositories",
      operationId: "artifactregistry.projects.locations.repositories.list",
      inputSchema: listRepositoriesSchema,
      handler: (input) => run(listRepositoriesSchema, input, (parsed) => client.listRepositories(parsed)),
    },
    {
      name: "create_repository",
      description:
        "Creates a repository, returning a long-running Operation (POST /v1beta1/{parent}/repositories).",
      method: "POST",
      path: "/v1beta1/{parent}/repositories",
      operationId: "artifactregistry.projects.locations.repositories.create",
      inputSchema: createRepositorySchema,
      handler: (input) => run(createRepositorySchema, input, (parsed) => client.createRepository(parsed)),
    },
    {
      name: "list_files",
      description: "Lists files in a repository (GET /v1beta1/{parent}/files).",
      method: "GET",
      path: "/v1beta1/{parent}/files",
      operationId: "artifactregistry.projects.locations.repositories.files.list",
      inputSchema: listFilesSchema,
      handler: (input) => run(listFilesSchema, input, (parsed) => client.listFiles(parsed)),
    },
    {
      name: "list_packages",
      description: "Lists packages in a repository (GET /v1beta1/{parent}/packages).",
      method: "GET",
      path: "/v1beta1/{parent}/packages",
      operationId: "artifactregistry.projects.locations.repositories.packages.list",
      inputSchema: listPackagesSchema,
      handler: (input) => run(listPackagesSchema, input, (parsed) => client.listPackages(parsed)),
    },
    {
      name: "list_versions",
      description: "Lists versions of a package (GET /v1beta1/{parent}/versions).",
      method: "GET",
      path: "/v1beta1/{parent}/versions",
      operationId: "artifactregistry.projects.locations.repositories.packages.versions.list",
      inputSchema: listVersionsSchema,
      handler: (input) => run(listVersionsSchema, input, (parsed) => client.listVersions(parsed)),
    },
    {
      name: "list_tags",
      description: "Lists tags of a package (GET /v1beta1/{parent}/tags).",
      method: "GET",
      path: "/v1beta1/{parent}/tags",
      operationId: "artifactregistry.projects.locations.repositories.packages.tags.list",
      inputSchema: listTagsSchema,
      handler: (input) => run(listTagsSchema, input, (parsed) => client.listTags(parsed)),
    },
    {
      name: "create_tag",
      description: "Creates a tag pointing at a version (POST /v1beta1/{parent}/tags).",
      method: "POST",
      path: "/v1beta1/{parent}/tags",
      operationId: "artifactregistry.projects.locations.repositories.packages.tags.create",
      inputSchema: createTagSchema,
      handler: (input) => run(createTagSchema, input, (parsed) => client.createTag(parsed)),
    },
    {
      name: "delete_version",
      description: "Deletes a version and all of its content (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "artifactregistry.projects.locations.repositories.packages.versions.delete",
      inputSchema: deleteVersionSchema,
      handler: (input) => run(deleteVersionSchema, input, (parsed) => client.deleteVersion(parsed)),
    },
    {
      name: "get_version",
      description: "Gets a version (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "artifactregistry.projects.locations.repositories.packages.versions.get",
      inputSchema: getVersionSchema,
      handler: (input) => run(getVersionSchema, input, (parsed) => client.getVersion(parsed)),
    },
    {
      name: "patch_tag",
      description: "Updates a tag (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "artifactregistry.projects.locations.repositories.packages.tags.patch",
      inputSchema: patchTagSchema,
      handler: (input) => run(patchTagSchema, input, (parsed) => client.patchTag(parsed)),
    },
    {
      name: "get_iam_policy",
      description: "Gets the IAM policy for a resource (GET /v1beta1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "artifactregistry.projects.locations.repositories.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) => run(getIamPolicySchema, input, (parsed) => client.getIamPolicy(parsed)),
    },
    {
      name: "set_iam_policy",
      description: "Updates the IAM policy for a resource (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "artifactregistry.projects.locations.repositories.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) => run(setIamPolicySchema, input, (parsed) => client.setIamPolicy(parsed)),
    },
    {
      name: "test_iam_permissions",
      description:
        "Tests the caller's permissions on a resource (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "artifactregistry.projects.locations.repositories.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) => run(testIamPermissionsSchema, input, (parsed) => client.testIamPermissions(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ArtifactRegistryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ArtifactRegistryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ArtifactRegistryClient());

export type { ClientOptions };
