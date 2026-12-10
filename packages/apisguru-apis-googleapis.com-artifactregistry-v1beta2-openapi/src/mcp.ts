/**
 * Semantic MCP server for the Google Artifact Registry API (v1beta2).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ArtifactRegistryClient,
  type AptArtifact,
  type Binding,
  type Expr,
  type File,
  type Hash,
  type ImportAptArtifactsRequest,
  type ImportYumArtifactsRequest,
  type JsonObject,
  type Location,
  type MavenRepositoryConfig,
  type Operation,
  type Package,
  type Policy,
  type Repository,
  type RepositoryFormat,
  type Tag,
  type TestIamPermissionsResponse,
  type UploadAptArtifactMediaResponse,
  type UploadAptArtifactRequest,
  type UploadYumArtifactMediaResponse,
  type UploadYumArtifactRequest,
  type Version,
  type VersionView,
} from "./client";

const resourceNameSchema = z
  .string()
  .min(1)
  .regex(
    /^(projects|locations|repositories|packages|versions|files|tags|operations)\b/,
    "Must be a Google Cloud resource name starting with projects/ or locations/"
  )
  .describe(
    "Fully qualified resource name, e.g. projects/p1/locations/us-central1/repositories/repo1/packages/pkg1/versions/1.0."
  );

const viewSchema = z
  .enum(["VERSION_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .describe("View that should be returned in the response.");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(10_000)
  .describe("Maximum number of results to return.");

const pageTokenSchema = z
  .string()
  .min(1)
  .describe("next_page_token value returned from a previous list request.");

const filterSchema = z
  .string()
  .min(1)
  .describe("Filter expression, e.g. name=\"projects/p1/.../files/a/b/*\".");

const tagSchema = z
  .object({
    name: z.string().min(1).describe("The name of the tag."),
    version: z.string().min(1).describe("The version the tag refers to."),
  })
  .describe("A tag pointing at a version.");

const repositorySchema = z
  .object({
    name: z.string().min(1).describe("Repository name, e.g. projects/p1/locations/us/repositories/r1."),
    format: z
      .enum(["FORMAT_UNSPECIFIED", "DOCKER", "MAVEN", "NPM", "APT", "YUM", "GOOGET", "PYTHON"])
      .describe("Package format stored in the repository."),
    description: z.string().describe("User provided description."),
    labels: z.record(z.string()).describe("User defined labels."),
    kmsKeyName: z.string().describe("Cloud KMS key used to encrypt repository contents."),
    mavenConfig: z
      .object({
        allowSnapshotOverwrites: z.boolean().describe("Whether snapshot versions may be overwritten."),
        versionPolicy: z
          .enum(["VERSION_POLICY_UNSPECIFIED", "RELEASE", "SNAPSHOT"])
          .describe("Versions accepted by the registry."),
      })
      .describe("Maven specific repository configuration."),
  })
  .partial()
  .describe("A repository for storing artifacts with a specific format.");

const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).describe("Format version of the policy."),
    etag: z.string().describe("Optimistic concurrency token."),
    bindings: z
      .array(
        z.object({
          role: z.string().min(1).describe("IAM role assigned to the members."),
          members: z.array(z.string().min(1)).describe("Principals granted the role."),
          condition: z
            .object({
              expression: z.string().min(1),
              title: z.string().optional(),
              description: z.string().optional(),
              location: z.string().optional(),
            })
            .optional()
            .describe("Optional CEL condition for the binding."),
        })
      )
      .describe("Role bindings of the policy."),
  })
  .partial()
  .describe("An Identity and Access Management policy.");

const gcsSourceSchema = z
  .object({
    uris: z.array(z.string().min(1)).min(1).describe("Cloud Storage paths, e.g. gs://bucket/object."),
    useWildcards: z.boolean().describe("Support URI wildcards when matching objects."),
  })
  .partial()
  .describe("Cloud Storage location holding the artifacts to import.");

async function noop(): Promise<void> {
  return undefined;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ArtifactRegistryClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ArtifactRegistryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ArtifactRegistryClient) => Promise<unknown>;
}

let sharedClient: ArtifactRegistryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ArtifactRegistryClient {
  if (sharedClient === null) {
    sharedClient = new ArtifactRegistryClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: ArtifactRegistryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      await noop();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "deleteVersion",
    description: "Deletes a version and all of its content from an Artifact Registry package.",
    method: "DELETE",
    path: "/v1beta2/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the version to delete."),
      force: z
        .boolean()
        .optional()
        .describe("Delete the version and every tag pointing at it even when tagged."),
    }),
    handler: (input, client) =>
      client.deleteVersion(input.name, input.force === undefined ? {} : { force: input.force }),
  }),
  defineTool({
    name: "getVersion",
    description: "Gets a single version of an Artifact Registry package.",
    method: "GET",
    path: "/v1beta2/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the version to retrieve."),
      view: viewSchema.optional(),
    }),
    handler: (input, client) =>
      client.getVersion(input.name, input.view === undefined ? {} : { view: input.view }),
  }),
  defineTool({
    name: "patchTag",
    description: "Updates an Artifact Registry tag so it points at another version.",
    method: "PATCH",
    path: "/v1beta2/{name}",
    inputSchema: z.object({
      name: resourceNameSchema.describe("The name of the tag to update."),
      updateMask: z.string().min(1).optional().describe("Field mask limiting the update."),
      tag: tagSchema,
    }),
    handler: (input, client) =>
      client.patchTag(
        input.name,
        input.tag,
        input.updateMask === undefined ? {} : { updateMask: input.updateMask }
      ),
  }),
  defineTool({
    name: "listLocations",
    description: "Lists the Google Cloud locations that support Artifact Registry.",
    method: "GET",
    path: "/v1beta2/{name}/locations",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .describe("The resource that owns the locations collection, e.g. projects/p1."),
      filter: z.string().min(1).optional().describe("AIP-160 filter, e.g. displayName=tokyo."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "uploadAptArtifact",
    description: "Directly uploads an Apt artifact into an Artifact Registry repository.",
    method: "POST",
    path: "/v1beta2/{parent}/aptArtifacts:create",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The repository resource receiving the artifact."),
      body: z
        .record(z.unknown())
        .describe("UploadAptArtifactRequest payload (empty object for a media upload)."),
    }),
    handler: (input, client) =>
      client.uploadAptArtifact(input.parent, input.body as UploadAptArtifactRequest),
  }),
  defineTool({
    name: "importAptArtifacts",
    description: "Imports Apt artifacts from a Cloud Storage location into a repository.",
    method: "POST",
    path: "/v1beta2/{parent}/aptArtifacts:import",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The repository resource receiving the artifacts."),
      gcsSource: gcsSourceSchema,
    }),
    handler: (input, client) => {
      const body: ImportAptArtifactsRequest = {
        gcsSource: {
          uris: input.gcsSource.uris,
          useWildcards: input.gcsSource.useWildcards,
        },
      };
      return client.importAptArtifacts(input.parent, body);
    },
  }),
  defineTool({
    name: "listFiles",
    description: "Lists the files stored in an Artifact Registry repository.",
    method: "GET",
    path: "/v1beta2/{parent}/files",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The repository whose files will be listed."),
      filter: filterSchema.optional(),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listFiles(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "listPackages",
    description: "Lists the packages held by an Artifact Registry repository.",
    method: "GET",
    path: "/v1beta2/{parent}/packages",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent resource whose packages will be listed."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listPackages(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "listRepositories",
    description: "Lists the repositories inside a Google Cloud location.",
    method: "GET",
    path: "/v1beta2/{parent}/repositories",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent resource whose repositories will be listed."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listRepositories(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createRepository",
    description: "Creates an Artifact Registry repository and returns a long-running operation.",
    method: "POST",
    path: "/v1beta2/{parent}/repositories",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent resource where the repository is created."),
      repositoryId: z.string().min(1).describe("Required repository id."),
      repository: repositorySchema,
    }),
    handler: (input, client) =>
      client.createRepository(input.parent, input.repository as Repository, {
        repositoryId: input.repositoryId,
      }),
  }),
  defineTool({
    name: "listTags",
    description: "Lists the tags applied to versions of a package.",
    method: "GET",
    path: "/v1beta2/{parent}/tags",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent package whose tags will be listed."),
      filter: filterSchema.optional(),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listTags(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "createTag",
    description: "Creates a tag that points at a package version.",
    method: "POST",
    path: "/v1beta2/{parent}/tags",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent resource where the tag is created."),
      tagId: z.string().min(1).describe("The tag id to use."),
      tag: tagSchema,
    }),
    handler: (input, client) =>
      client.createTag(input.parent, input.tag, { tagId: input.tagId }),
  }),
  defineTool({
    name: "listVersions",
    description: "Lists the versions of an Artifact Registry package.",
    method: "GET",
    path: "/v1beta2/{parent}/versions",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The parent resource whose versions will be listed."),
      orderBy: z.string().min(1).optional().describe("Field to order the results by."),
      pageSize: pageSizeSchema.optional(),
      pageToken: pageTokenSchema.optional(),
      view: viewSchema.optional(),
    }),
    handler: (input, client) =>
      client.listVersions(input.parent, {
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "uploadYumArtifact",
    description: "Directly uploads a Yum artifact into an Artifact Registry repository.",
    method: "POST",
    path: "/v1beta2/{parent}/yumArtifacts:create",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The repository resource receiving the artifact."),
      body: z
        .record(z.unknown())
        .describe("UploadYumArtifactRequest payload (empty object for a media upload)."),
    }),
    handler: (input, client) =>
      client.uploadYumArtifact(input.parent, input.body as UploadYumArtifactRequest),
  }),
  defineTool({
    name: "importYumArtifacts",
    description: "Imports Yum (RPM) artifacts from a Cloud Storage location into a repository.",
    method: "POST",
    path: "/v1beta2/{parent}/yumArtifacts:import",
    inputSchema: z.object({
      parent: resourceNameSchema.describe("The repository resource receiving the artifacts."),
      gcsSource: gcsSourceSchema,
    }),
    handler: (input, client) => {
      const body: ImportYumArtifactsRequest = {
        gcsSource: {
          uris: input.gcsSource.uris,
          useWildcards: input.gcsSource.useWildcards,
        },
      };
      return client.importYumArtifacts(input.parent, body);
    },
  }),
  defineTool({
    name: "getIamPolicy",
    description: "Gets the IAM policy attached to an Artifact Registry resource.",
    method: "GET",
    path: "/v1beta2/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: resourceNameSchema.describe("The resource the policy is requested for."),
      requestedPolicyVersion: z
        .number()
        .int()
        .min(0)
        .max(3)
        .optional()
        .describe("Maximum policy version used to format the policy."),
    }),
    handler: (input, client) =>
      client.getIamPolicy(
        input.resource,
        input.requestedPolicyVersion === undefined
          ? {}
          : { requestedPolicyVersion: input.requestedPolicyVersion }
      ),
  }),
  defineTool({
    name: "setIamPolicy",
    description: "Replaces the IAM policy attached to an Artifact Registry resource.",
    method: "POST",
    path: "/v1beta2/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: resourceNameSchema.describe("The resource the policy applies to."),
      policy: policySchema,
    }),
    handler: (input, client) => client.setIamPolicy(input.resource, { policy: input.policy as Policy }),
  }),
  defineTool({
    name: "testIamPermissions",
    description: "Tests whether the caller holds a list of permissions on a resource.",
    method: "POST",
    path: "/v1beta2/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: resourceNameSchema.describe("The resource the permissions are checked on."),
      permissions: z
        .array(z.string().min(1))
        .min(1)
        .describe("Permission names to check, wildcards are not allowed."),
    }),
    handler: (input, client) =>
      client.testIamPermissions(input.resource, { permissions: input.permissions }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ArtifactRegistryClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Re-exported response types for MCP consumers. */
export type {
  AptArtifact,
  Binding,
  Expr,
  File,
  Hash,
  Location,
  MavenRepositoryConfig,
  Operation,
  Package,
  Policy,
  Repository,
  RepositoryFormat,
  Tag,
  TestIamPermissionsResponse,
  UploadAptArtifactMediaResponse,
  UploadYumArtifactMediaResponse,
  Version,
  VersionView,
};
