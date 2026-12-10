/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Artifact Registry API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ArtifactRegistryClient}.
 */
import { z } from "zod";
import { ArtifactRegistryClient } from "./client";
import type { UploadBody } from "./client";

/** A single MCP tool exposing one Artifact Registry operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ArtifactRegistryClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ArtifactRegistryClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ArtifactRegistryClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const googleCommon = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Opaque quota identifier for the caller"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
};

const commonSchema = z.object(googleCommon).strict();

const pagination = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of results to return"),
  pageToken: z.string().optional().describe("next_page_token from a previous list request"),
};

const nameParam = z.string().min(1).describe("Resource name, e.g. projects/p/locations/l/repositories/r/packages/p");

const parentParam = z.string().min(1).describe("Parent resource name, e.g. projects/p/locations/l/repositories/r");

const resourceParam = z.string().min(1).describe("Resource whose IAM policy is addressed");

const versionView = z
  .enum(["VERSION_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("The view that should be returned in the response");

const tagSchema = z
  .object({
    name: z.string().optional().describe("The tag name"),
    version: z.string().optional().describe("The version the tag refers to"),
  })
  .strict();

const repositorySchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    format: z
      .enum(["FORMAT_UNSPECIFIED", "DOCKER", "MAVEN", "NPM", "APT", "YUM", "GOOGET", "PYTHON", "KFP", "GO"])
      .optional(),
    mode: z.enum(["MODE_UNSPECIFIED", "STANDARD_REPOSITORY", "VIRTUAL_REPOSITORY", "REMOTE_REPOSITORY"]).optional(),
    kmsKeyName: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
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
        description: z.string().optional(),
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
                repositoryPath: z.string().optional(),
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
                repositoryPath: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        upstreamCredentials: z
          .object({
            usernamePasswordCredentials: z
              .object({ passwordSecretVersion: z.string().optional(), username: z.string().optional() })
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
                id: z.string().optional(),
                priority: z.number().int().optional(),
                repository: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const artifactUploadBody = z
  .string()
  .min(1)
  .describe("Raw artifact bytes as a text payload, sent as application/octet-stream");

const aptImportRequest = z
  .object({
    gcsSource: z
      .object({ uris: z.array(z.string()).optional(), useWildcards: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const googetImportRequest = aptImportRequest;
const yumImportRequest = aptImportRequest;

const batchDeleteRequest = z
  .object({
    names: z.array(z.string()).optional().describe("Required. The names of the versions to delete"),
    validateOnly: z.boolean().optional().describe("If true, the request is performed without deleting data"),
  })
  .strict();

const kfpUploadRequest = z
  .object({
    description: z.string().optional().describe("Description of the package version"),
    tags: z.array(z.string()).optional().describe("Tags to be created with the version"),
  })
  .strict();

const setIamPolicyRequest = z
  .object({
    policy: z
      .object({
        etag: z.string().optional(),
        version: z.number().int().optional(),
        bindings: z
          .array(
            z
              .object({
                role: z.string().optional(),
                members: z.array(z.string()).optional(),
                condition: z
                  .object({
                    title: z.string().optional(),
                    description: z.string().optional(),
                    expression: z.string().optional(),
                    location: z.string().optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const testIamPermissionsRequest = z
  .object({ permissions: z.array(z.string()).optional() })
  .strict();

/** Converts a validated upload payload into the SDK's binary body type. */
function toUploadBody(value: string): UploadBody {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  new Uint8Array(buffer).set(encoded);
  return buffer;
}

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "artifactregistry_versions_delete",
    description: "Deletes a version and all of its content.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: nameParam, force: z.boolean().optional(), ...googleCommon }).strict(),
    handler: (input, client) => {
      const { name, force, ...common } = input;
      return client.deleteVersion(name, { force, ...common });
    },
  }),
  defineTool({
    name: "artifactregistry_pythonPackages_get",
    description: "Gets a python package.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: nameParam, view: versionView, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { name, view, ...common } = input;
      return client.getPythonPackage(name, { view, ...common });
    },
  }),
  defineTool({
    name: "artifactregistry_tags_patch",
    description: "Updates a tag.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: nameParam, updateMask: z.string().optional(), body: tagSchema, ...googleCommon })
      .strict(),
    handler: (input, client) => {
      const { name, updateMask, body, ...common } = input;
      return client.updateTag(name, body, { updateMask, ...common });
    },
  }),
  defineTool({
    name: "artifactregistry_locations_list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: nameParam, filter: z.string().optional(), ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.listLocations(name, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_aptArtifacts_upload",
    description: "Directly uploads an Apt artifact.",
    method: "POST",
    path: "/v1/{parent}/aptArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.uploadAptArtifact(parent, toUploadBody(body), common);
    },
  }),
  defineTool({
    name: "artifactregistry_aptArtifacts_import",
    description: "Imports Apt artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/aptArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: aptImportRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.importAptArtifacts(parent, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_dockerImages_list",
    description: "Lists docker images.",
    method: "GET",
    path: "/v1/{parent}/dockerImages",
    inputSchema: z
      .object({ parent: parentParam, orderBy: z.string().optional(), ...pagination, ...googleCommon })
      .strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listDockerImages(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_files_list",
    description: "Lists files.",
    method: "GET",
    path: "/v1/{parent}/files",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        ...pagination,
        ...googleCommon,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listFiles(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_goModules_upload",
    description: "Directly uploads a Go module.",
    method: "POST",
    path: "/v1/{parent}/goModules:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.uploadGoModule(parent, toUploadBody(body), common);
    },
  }),
  defineTool({
    name: "artifactregistry_googetArtifacts_upload",
    description: "Directly uploads a GooGet artifact.",
    method: "POST",
    path: "/v1/{parent}/googetArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.uploadGoogetArtifact(parent, toUploadBody(body), common);
    },
  }),
  defineTool({
    name: "artifactregistry_googetArtifacts_import",
    description: "Imports GooGet artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/googetArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: googetImportRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.importGoogetArtifacts(parent, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_kfpArtifacts_upload",
    description: "Directly uploads a KFP artifact.",
    method: "POST",
    path: "/v1/{parent}/kfpArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: kfpUploadRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.uploadKfpArtifact(parent, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_mavenArtifacts_list",
    description: "Lists maven artifacts.",
    method: "GET",
    path: "/v1/{parent}/mavenArtifacts",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listMavenArtifacts(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_npmPackages_list",
    description: "Lists npm packages.",
    method: "GET",
    path: "/v1/{parent}/npmPackages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listNpmPackages(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_packages_list",
    description: "Lists packages.",
    method: "GET",
    path: "/v1/{parent}/packages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listPackages(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_pythonPackages_list",
    description: "Lists python packages.",
    method: "GET",
    path: "/v1/{parent}/pythonPackages",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listPythonPackages(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_repositories_list",
    description: "Lists repositories.",
    method: "GET",
    path: "/v1/{parent}/repositories",
    inputSchema: z.object({ parent: parentParam, ...pagination, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listRepositories(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_repositories_create",
    description: "Creates a repository. The returned Operation finishes with the created Repository.",
    method: "POST",
    path: "/v1/{parent}/repositories",
    inputSchema: z
      .object({
        parent: parentParam,
        repositoryId: z.string().optional().describe("Required. The repository id to use for this repository"),
        body: repositorySchema,
        ...googleCommon,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, repositoryId, body, ...common } = input;
      return client.createRepository(parent, body, { repositoryId, ...common });
    },
  }),
  defineTool({
    name: "artifactregistry_tags_list",
    description: "Lists tags.",
    method: "GET",
    path: "/v1/{parent}/tags",
    inputSchema: z
      .object({ parent: parentParam, filter: z.string().optional(), ...pagination, ...googleCommon })
      .strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listTags(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_tags_create",
    description: "Creates a tag.",
    method: "POST",
    path: "/v1/{parent}/tags",
    inputSchema: z.object({ parent: parentParam, tagId: z.string().optional(), body: tagSchema, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, tagId, body, ...common } = input;
      return client.createTag(parent, body, { tagId, ...common });
    },
  }),
  defineTool({
    name: "artifactregistry_versions_list",
    description: "Lists versions.",
    method: "GET",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent: parentParam,
        orderBy: z.string().optional(),
        view: versionView,
        ...pagination,
        ...googleCommon,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listVersions(parent, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_versions_batchDelete",
    description: "Deletes multiple versions across a repository.",
    method: "POST",
    path: "/v1/{parent}/versions:batchDelete",
    inputSchema: z.object({ parent: parentParam, body: batchDeleteRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.batchDeleteVersions(parent, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_yumArtifacts_upload",
    description: "Directly uploads a Yum artifact.",
    method: "POST",
    path: "/v1/{parent}/yumArtifacts:create",
    inputSchema: z.object({ parent: parentParam, body: artifactUploadBody, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.uploadYumArtifact(parent, toUploadBody(body), common);
    },
  }),
  defineTool({
    name: "artifactregistry_yumArtifacts_import",
    description: "Imports Yum (RPM) artifacts from Google Cloud Storage.",
    method: "POST",
    path: "/v1/{parent}/yumArtifacts:import",
    inputSchema: z.object({ parent: parentParam, body: yumImportRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { parent, body, ...common } = input;
      return client.importYumArtifacts(parent, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_iamPolicy_get",
    description: "Gets the IAM policy for a given resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceParam,
        "options.requestedPolicyVersion": z.number().int().optional(),
        ...googleCommon,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, ...rest } = input;
      return client.getIamPolicy(resource, rest);
    },
  }),
  defineTool({
    name: "artifactregistry_iamPolicy_set",
    description: "Updates the IAM policy for a given resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceParam, body: setIamPolicyRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { resource, body, ...common } = input;
      return client.setIamPolicy(resource, body, common);
    },
  }),
  defineTool({
    name: "artifactregistry_iamPermissions_test",
    description: "Tests if the caller has a list of permissions on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceParam, body: testIamPermissionsRequest, ...googleCommon }).strict(),
    handler: (input, client) => {
      const { resource, body, ...common } = input;
      return client.testIamPermissions(resource, body, common);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Strict schema for the common Google query parameters. */
export const COMMON_PARAMS_SCHEMA = commonSchema;

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ArtifactRegistryClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
