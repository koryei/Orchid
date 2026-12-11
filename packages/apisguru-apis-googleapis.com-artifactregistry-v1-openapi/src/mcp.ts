/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Artifact Registry API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ArtifactRegistryClient}. Untrusted arguments are bounded (depth, node
 * count, string length), stripped of prototype-polluting keys and validated
 * before they can reach the transport, and every handler error is scrubbed of
 * bearer credentials before it is surfaced.
 */
import { z } from "zod";
import type { ArtifactRegistryClient, RequestOptions } from "./client";
import { MAX_STRING_LENGTH, assertBoundedTree, assertNoUnsafeKeys, sanitizeJson } from "./security";

/** A single MCP tool exposing one Artifact Registry operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ArtifactRegistryClient) => Promise<unknown>;
}

interface ToolRow<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  build: (input: z.infer<S>) => RequestOptions;
}

/** Longest accepted resource name; Google resource names are hierarchical and short. */
const MAX_NAME_LENGTH = MAX_STRING_LENGTH;

/** Keeps only primitive query values, dropping `undefined` and nested objects. */
function queryOf(values: Record<string, unknown>): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Scrubs anything that looks like a bearer credential out of an error message. */
function toSafeError(err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err);
  const scrubbed = message.replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]");
  const safe = new Error(scrubbed);
  if (err instanceof Error) {
    safe.name = err.name;
  }
  return safe;
}

/**
 * Bounds and sanitises untrusted tool arguments before schema validation, so a
 * hostile payload can never exhaust the validator or pollute a prototype.
 */
function guardArgs(args: unknown): unknown {
  assertBoundedTree(args);
  assertNoUnsafeKeys(args);
  return sanitizeJson(args);
}

/** Builds a strongly typed {@link McpTool} from a table row. */
function defineTool<S extends z.ZodTypeAny>(row: ToolRow<S>): McpTool {
  return {
    name: row.name,
    description: row.description,
    method: row.method,
    path: row.path,
    inputSchema: row.inputSchema,
    handler: (args: unknown, client: ArtifactRegistryClient): Promise<unknown> => {
      const parsed = row.inputSchema.parse(guardArgs(args)) as z.infer<S>;
      return client.request<unknown>(row.method, row.path, row.build(parsed)).catch((err: unknown) => {
        throw toSafeError(err);
      });
    },
  };
}

// ---- shared parameter schemas ---------------------------------------------

const googleCommon = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().max(4096).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().max(256).optional().describe("JSONP callback name"),
  fields: z.string().max(4096).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().max(256).optional().describe("API key"),
  oauth_token: z.string().max(4096).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(256).optional().describe("Opaque quota identifier for the caller"),
  uploadType: z.string().max(64).optional().describe("Legacy upload protocol for media"),
  upload_protocol: z.string().max(64).optional().describe("Upload protocol for media"),
};

const commonSchema = z.object(googleCommon).strict();

const pagination = {
  pageSize: z.number().int().positive().max(10_000).optional().describe("Maximum number of results to return"),
  pageToken: z.string().max(4096).optional().describe("next_page_token from a previous list request"),
};

const nameParam = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .describe("Resource name, e.g. projects/p/locations/l/repositories/r/packages/p");

const parentParam = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .describe("Parent resource name, e.g. projects/p/locations/l/repositories/r");

const resourceParam = z.string().min(1).max(MAX_NAME_LENGTH).describe("Resource whose IAM policy is addressed");

const versionView = z
  .enum(["VERSION_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("The view that should be returned in the response");

const tagSchema = z
  .object({
    name: z.string().max(MAX_NAME_LENGTH).optional().describe("The tag name"),
    version: z.string().max(MAX_NAME_LENGTH).optional().describe("The version the tag refers to"),
  })
  .strict();

const repositorySchema = z
  .object({
    name: z.string().max(MAX_NAME_LENGTH).optional(),
    description: z.string().max(MAX_STRING_LENGTH).optional(),
    format: z
      .enum(["FORMAT_UNSPECIFIED", "DOCKER", "MAVEN", "NPM", "APT", "YUM", "GOOGET", "PYTHON", "KFP", "GO"])
      .optional(),
    mode: z.enum(["MODE_UNSPECIFIED", "STANDARD_REPOSITORY", "VIRTUAL_REPOSITORY", "REMOTE_REPOSITORY"]).optional(),
    kmsKeyName: z.string().max(MAX_NAME_LENGTH).optional(),
    labels: z.record(z.string().max(256), z.string().max(1024)).optional(),
    cleanupPolicyDryRun: z.boolean().optional(),
    disallowUnspecifiedMode: z.boolean().optional(),
    dockerConfig: z.object({ immutableTags: z.boolean().optional() }).strict().optional(),
    mavenConfig: z
      .object({
        allowSnapshotOverwrites: z.boolean().optional(),
        versionPolicy: z.enum(["VERSION_POLICY_UNSPECIFIED", "RELEASE", "SNAPSHOT"]).optional(),
      })
      .strict()
      .optional(),
    remoteRepositoryConfig: z
      .object({
        description: z.string().max(MAX_STRING_LENGTH).optional(),
        dockerRepository: z
          .object({ publicRepository: z.enum(["PUBLIC_REPOSITORY_UNSPECIFIED", "DOCKER_HUB"]).optional() })
          .strict()
          .optional(),
        mavenRepository: z
          .object({ publicRepository: z.enum(["PUBLIC_REPOSITORY_UNSPECIFIED", "MAVEN_CENTRAL"]).optional() })
          .strict()
          .optional(),
        npmRepository: z
          .object({ publicRepository: z.enum(["PUBLIC_REPOSITORY_UNSPECIFIED", "NPMJS"]).optional() })
          .strict()
          .optional(),
        pythonRepository: z
          .object({ publicRepository: z.enum(["PUBLIC_REPOSITORY_UNSPECIFIED", "PYPI"]).optional() })
          .strict()
          .optional(),
        aptRepository: z
          .object({
            publicRepository: z
              .object({
                repositoryBase: z
                  .enum(["REPOSITORY_BASE_UNSPECIFIED", "DEBIAN", "UBUNTU", "DEBIAN_SNAPSHOT"])
                  .optional(),
                repositoryPath: z.string().max(1024).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        yumRepository: z
          .object({
            publicRepository: z
              .object({
                repositoryBase: z
                  .enum([
                    "REPOSITORY_BASE_UNSPECIFIED",
                    "CENTOS",
                    "CENTOS_DEBUG",
                    "CENTOS_VAULT",
                    "CENTOS_STREAM",
                    "ROCKY",
                    "EPEL",
                  ])
                  .optional(),
                repositoryPath: z.string().max(1024).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        upstreamCredentials: z
          .object({
            usernamePasswordCredentials: z
              .object({
                passwordSecretVersion: z.string().max(MAX_NAME_LENGTH).optional(),
                username: z.string().max(256).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    virtualRepositoryConfig: z
      .object({
        upstreamPolicies: z
          .array(
            z
              .object({
                id: z.string().max(256).optional(),
                priority: z.number().int().optional(),
                repository: z.string().max(MAX_NAME_LENGTH).optional(),
              })
              .strict()
          )
          .max(100)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const artifactUploadBody = z
  .string()
  .min(1)
  .max(MAX_STRING_LENGTH)
  .describe("Raw artifact bytes as a text payload, sent as application/octet-stream");

const gcsImportRequest = z
  .object({
    gcsSource: z
      .object({
        uris: z.array(z.string().max(MAX_STRING_LENGTH)).max(1_024).optional(),
        useWildcards: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchDeleteRequest = z
  .object({
    names: z
      .array(z.string().max(MAX_NAME_LENGTH))
      .max(1_024)
      .optional()
      .describe("Required. The names of the versions to delete"),
    validateOnly: z.boolean().optional().describe("If true, the request is performed without deleting data"),
  })
  .strict();

const kfpUploadRequest = z
  .object({
    description: z.string().max(MAX_STRING_LENGTH).optional().describe("Description of the package version"),
    tags: z.array(z.string().max(256)).max(256).optional().describe("Tags to be created with the version"),
  })
  .strict();

const setIamPolicyRequest = z
  .object({
    policy: z
      .object({
        etag: z.string().max(1024).optional(),
        version: z.number().int().optional(),
        bindings: z
          .array(
            z
              .object({
                role: z.string().max(256).optional(),
                members: z.array(z.string().max(1024)).max(1_024).optional(),
                condition: z
                  .object({
                    title: z.string().max(256).optional(),
                    description: z.string().max(MAX_STRING_LENGTH).optional(),
                    expression: z.string().max(MAX_STRING_LENGTH).optional(),
                    location: z.string().max(256).optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .max(256)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const testIamPermissionsRequest = z
  .object({
    permissions: z.array(z.string().max(256)).max(256).optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "artifactregistry_versions_delete",
    description: "Deletes a version and all of its content.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: nameParam, force: z.boolean().optional(), ...googleCommon }).strict(),
    build: ({ name, force, ...common }) => ({ pathParams: { name }, query: queryOf({ force, ...common }) }),
  }),
  defineTool({
    name: "artifactregistry_pythonPackages_get",
    description: "Gets a python package.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: nameParam, view: versionView, ...googleCommon }).strict(),
    build: ({ name, view, ...common }) => ({ pathParams: { name }, query: queryOf({ view, ...common }) }),
  }),
  defineTool({
    name: "artifactregistry_tags_patch",
    description: "Updates a tag.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: nameParam, updateMask: z.string().max(1024).optional(), body: tagSchema, ...googleCommon })
      .strict(),
    build: ({ name, updateMask, body, ...common }) => ({
      pathParams: { name },
      query: queryOf({ updateMask, ...common }),
      body,
    }),
  }),
  defineTool({
    name: "artifactregistry_locations_list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({ name: nameParam, filter: z.string().max(1024).optional(), ...pagination, ...googleCommon })
      .strict(),
    build: ({ name, ...rest }) => ({ pathParams: { name }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_aptArtifacts_upload",
    description: "Directly uploads an Apt artifact.",
    method: "POST",
    path: "/v1/{parent}/aptArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf(common),
      body,
      contentType: "application/octet-stream",
    }),
  }),
  defineTool({
    name: "artifactregistry_aptArtifacts_import",
    description: "Imports Apt artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/aptArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: gcsImportRequest, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({ pathParams: { parent }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_dockerImages_list",
    description: "Lists docker images.",
    method: "GET",
    path: "/v1/{parent}/dockerImages",
    inputSchema: z
      .object({ parent: parentParam, orderBy: z.string().max(1024).optional(), ...pagination, ...googleCommon })
      .strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_files_list",
    description: "Lists files.",
    method: "GET",
    path: "/v1/{parent}/files",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(1024).optional(),
        orderBy: z.string().max(1024).optional(),
        ...pagination,
        ...googleCommon,
      })
      .strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_goModules_upload",
    description: "Directly uploads a Go module.",
    method: "POST",
    path: "/v1/{parent}/goModules:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf(common),
      body,
      contentType: "application/octet-stream",
    }),
  }),
  defineTool({
    name: "artifactregistry_googetArtifacts_upload",
    description: "Directly uploads a GooGet artifact.",
    method: "POST",
    path: "/v1/{parent}/googetArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf(common),
      body,
      contentType: "application/octet-stream",
    }),
  }),
  defineTool({
    name: "artifactregistry_googetArtifacts_import",
    description: "Imports GooGet artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/googetArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: gcsImportRequest, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({ pathParams: { parent }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_kfpArtifacts_upload",
    description: "Directly uploads a KFP artifact.",
    method: "POST",
    path: "/v1/{parent}/kfpArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: kfpUploadRequest, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({ pathParams: { parent }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_mavenArtifacts_list",
    description: "Lists maven artifacts.",
    method: "GET",
    path: "/v1/{parent}/mavenArtifacts",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_npmPackages_list",
    description: "Lists npm packages.",
    method: "GET",
    path: "/v1/{parent}/npmPackages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_packages_list",
    description: "Lists packages.",
    method: "GET",
    path: "/v1/{parent}/packages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_pythonPackages_list",
    description: "Lists python packages.",
    method: "GET",
    path: "/v1/{parent}/pythonPackages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_repositories_list",
    description: "Lists repositories.",
    method: "GET",
    path: "/v1/{parent}/repositories",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_repositories_create",
    description: "Creates a repository. The returned Operation finishes with the created Repository.",
    method: "POST",
    path: "/v1/{parent}/repositories",
    inputSchema: z
      .object({
        parent: parentParam,
        repositoryId: z.string().max(256).optional().describe("Required. The repository id to use for this repository"),
        body: repositorySchema,
        ...googleCommon,
      })
      .strict(),
    build: ({ parent, repositoryId, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf({ repositoryId, ...common }),
      body,
    }),
  }),
  defineTool({
    name: "artifactregistry_tags_list",
    description: "Lists tags.",
    method: "GET",
    path: "/v1/{parent}/tags",
    inputSchema: z
      .object({ parent: parentParam, filter: z.string().max(1024).optional(), ...pagination, ...googleCommon })
      .strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_tags_create",
    description: "Creates a tag.",
    method: "POST",
    path: "/v1/{parent}/tags",
    inputSchema: z
      .object({ parent: parentParam, tagId: z.string().max(256).optional(), body: tagSchema, ...googleCommon })
      .strict(),
    build: ({ parent, tagId, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf({ tagId, ...common }),
      body,
    }),
  }),
  defineTool({
    name: "artifactregistry_versions_list",
    description: "Lists versions.",
    method: "GET",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent: parentParam,
        orderBy: z.string().max(1024).optional(),
        view: versionView,
        ...pagination,
        ...googleCommon,
      })
      .strict(),
    build: ({ parent, ...rest }) => ({ pathParams: { parent }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_versions_batchDelete",
    description: "Deletes multiple versions across a repository.",
    method: "POST",
    path: "/v1/{parent}/versions:batchDelete",
    inputSchema: z.object({ parent: parentParam, body: batchDeleteRequest, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({ pathParams: { parent }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_yumArtifacts_upload",
    description: "Directly uploads a Yum artifact.",
    method: "POST",
    path: "/v1/{parent}/yumArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({
      pathParams: { parent },
      query: queryOf(common),
      body,
      contentType: "application/octet-stream",
    }),
  }),
  defineTool({
    name: "artifactregistry_yumArtifacts_import",
    description: "Imports Yum (RPM) artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/yumArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: gcsImportRequest, ...googleCommon }).strict(),
    build: ({ parent, body, ...common }) => ({ pathParams: { parent }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_iamPolicy_get",
    description: "Gets the IAM policy for a given resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceParam,
        "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
        ...googleCommon,
      })
      .strict(),
    build: ({ resource, ...rest }) => ({ pathParams: { resource }, query: queryOf(rest) }),
  }),
  defineTool({
    name: "artifactregistry_iamPolicy_set",
    description: "Updates the IAM policy for a given resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceParam, body: setIamPolicyRequest, ...googleCommon }).strict(),
    build: ({ resource, body, ...common }) => ({ pathParams: { resource }, query: queryOf(common), body }),
  }),
  defineTool({
    name: "artifactregistry_iamPermissions_test",
    description: "Tests if the caller has a list of permissions on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceParam, body: testIamPermissionsRequest, ...googleCommon }).strict(),
    build: ({ resource, body, ...common }) => ({ pathParams: { resource }, query: queryOf(common), body }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Strict schema for the common Google query parameters. */
export const COMMON_PARAMS_SCHEMA = commonSchema;

/** Longest accepted tool name, used to short-circuit absurd lookups. */
const MAX_TOOL_NAME_LENGTH = 256;

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ArtifactRegistryClient): Promise<unknown> {
  if (typeof name !== "string" || name.length === 0 || name.length > MAX_TOOL_NAME_LENGTH) {
    throw new Error("Invalid MCP tool name");
  }
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name.slice(0, 64)}`);
  }
  return tool.handler(args, client);
}
