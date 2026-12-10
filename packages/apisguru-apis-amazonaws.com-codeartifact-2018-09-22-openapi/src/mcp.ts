/**
 * Semantic MCP server for the Amazon CodeArtifact API (2018-09-22).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CodeArtifactClient,
  type JsonObject,
  type OperationParams,
  type PackageFormat,
} from "./client";

const domainNameSchema = z
  .string()
  .min(2)
  .max(50)
  .regex(/^[a-z][a-z0-9-]{0,48}[a-z0-9]$/)
  .describe("Name of the CodeArtifact domain, e.g. my-domain.");

const domainOwnerSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .optional()
  .describe("12-digit account number of the account that owns the domain.");

const repositoryNameSchema = z
  .string()
  .min(2)
  .max(100)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,99}$/)
  .describe("Name of the repository, e.g. my-repo.");

const formatSchema = z
  .enum(["npm", "pypi", "maven", "nuget", "generic"])
  .describe("Package format of the package.");

const namespaceSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^#/\s]+$/)
  .optional()
  .describe("Package namespace: Maven groupId, npm scope or generic namespace.");

const packageNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^#/\s]+$/)
  .describe("Name of the package, e.g. webpack.");

const versionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^#/\s]+$/)
  .describe("Package version string, e.g. 3.5.2.");

const assetSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the asset file, e.g. package.tgz.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return per page.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2000)
  .optional()
  .describe("Pagination token from a previous response.");

const policyRevisionSchema = z
  .string()
  .min(1)
  .max(100)
  .optional()
  .describe("Current revision of the resource policy, used for optimistic locking.");

const policyDocumentSchema = z
  .string()
  .min(1)
  .max(7168)
  .describe("Displayable JSON policy document to set as the resource policy.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws[a-z-]*:codeartifact:/)
  .describe("ARN of a CodeArtifact resource, e.g. arn:aws:codeartifact:us-east-1:123456789012:domain/my-domain.");

const statusSchema = z
  .enum(["Published", "Unfinished", "Unlisted", "Archived", "Disposed", "Deleted"])
  .describe("Package version status.");

const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body fields serialized verbatim.");

const noBodySchema = z.object({}).describe("This operation takes no request body.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeArtifactClient) => Promise<unknown>;
}

/** A validated call: query/header parameters plus an optional body. */
interface Invocation {
  params: OperationParams;
  body?: unknown;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly toCall: (input: z.infer<S>) => Invocation;
}

let sharedClient: CodeArtifactClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeArtifactClient {
  if (sharedClient === null) {
    sharedClient = new CodeArtifactClient();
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
    handler: (input: unknown, client?: CodeArtifactClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const call = spec.toCall(parsed);
      return (client ?? getSharedClient()).invoke(spec.name, call.params, call.body);
    },
  };
}

/** Drops undefined entries so only provided parameters are serialized. */
function compact(params: OperationParams): OperationParams {
  const out: OperationParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

const domainFields = {
  domain: domainNameSchema,
  domainOwner: domainOwnerSchema,
};

const repositoryFields = {
  ...domainFields,
  repository: repositoryNameSchema,
};

const packageFields = {
  ...repositoryFields,
  format: formatSchema,
  namespace: namespaceSchema,
  package: packageNameSchema,
};

const packageVersionFields = {
  ...packageFields,
  version: versionSchema,
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateExternalConnection",
    description:
      "Adds an existing external connection, such as public:npmjs, to a CodeArtifact repository.",
    method: "POST",
    path: "/v1/repository/external-connection#domain&repository&external-connection",
    inputSchema: z.object({
      ...repositoryFields,
      externalConnection: z
        .string()
        .min(2)
        .max(100)
        .describe("External connection name, e.g. public:npmjs."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        "external-connection": input.externalConnection,
      }),
    }),
  }),
  defineTool({
    name: "DisassociateExternalConnection",
    description: "Removes an external connection from a CodeArtifact repository.",
    method: "DELETE",
    path: "/v1/repository/external-connection#domain&repository&external-connection",
    inputSchema: z.object({
      ...repositoryFields,
      externalConnection: z
        .string()
        .min(2)
        .max(100)
        .describe("External connection name to remove, e.g. public:pypi."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        "external-connection": input.externalConnection,
      }),
    }),
  }),
  defineTool({
    name: "CopyPackageVersions",
    description:
      "Copies package versions from one repository to another repository in the same domain.",
    method: "POST",
    path: "/v1/package/versions/copy#domain&source-repository&destination-repository&format&package",
    inputSchema: z.object({
      ...domainFields,
      sourceRepository: repositoryNameSchema,
      destinationRepository: repositoryNameSchema,
      format: formatSchema,
      namespace: namespaceSchema,
      package: packageNameSchema,
      body: z
        .object({
          versions: z.array(z.string()).max(100).optional(),
          versionRevisions: z.record(z.string()).optional(),
          allowOverwrite: z.boolean().optional(),
          includeFromUpstream: z.boolean().optional(),
        })
        .describe("Versions or version revisions to copy, plus overwrite flags."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        "source-repository": input.sourceRepository,
        "destination-repository": input.destinationRepository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "CreateDomain",
    description:
      "Creates a CodeArtifact domain that aggregates repositories and applies shared permissions.",
    method: "POST",
    path: "/v1/domain#domain",
    inputSchema: z.object({
      domain: domainNameSchema,
      body: z
        .object({
          encryptionKey: z.string().min(1).max(1011).optional(),
          tags: z.array(z.object({ key: z.string(), value: z.string() })).max(200).optional(),
        })
        .describe("Optional KMS encryption key and tags for the new domain."),
    }),
    toCall: (input) => ({ params: { domain: input.domain }, body: input.body }),
  }),
  defineTool({
    name: "DeleteDomain",
    description: "Deletes a CodeArtifact domain that contains no repositories.",
    method: "DELETE",
    path: "/v1/domain#domain",
    inputSchema: z.object(domainFields),
    toCall: (input) => ({
      params: compact({ domain: input.domain, "domain-owner": input.domainOwner }),
    }),
  }),
  defineTool({
    name: "DescribeDomain",
    description: "Returns a DomainDescription for the requested domain.",
    method: "GET",
    path: "/v1/domain#domain",
    inputSchema: z.object(domainFields),
    toCall: (input) => ({
      params: compact({ domain: input.domain, "domain-owner": input.domainOwner }),
    }),
  }),
  defineTool({
    name: "CreateRepository",
    description: "Creates a CodeArtifact repository inside a domain.",
    method: "POST",
    path: "/v1/repository#domain&repository",
    inputSchema: z.object({
      ...repositoryFields,
      body: z
        .object({
          description: z.string().max(1000).optional(),
          upstreams: z.array(z.object({ repositoryName: z.string() })).optional(),
          tags: z.array(z.object({ key: z.string(), value: z.string() })).max(200).optional(),
        })
        .describe("Optional description, upstream repositories and tags."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "DeleteRepository",
    description: "Deletes a CodeArtifact repository.",
    method: "DELETE",
    path: "/v1/repository#domain&repository",
    inputSchema: z.object(repositoryFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
    }),
  }),
  defineTool({
    name: "DescribeRepository",
    description: "Returns a RepositoryDescription for the requested repository.",
    method: "GET",
    path: "/v1/repository#domain&repository",
    inputSchema: z.object(repositoryFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
    }),
  }),
  defineTool({
    name: "UpdateRepository",
    description: "Updates the description or upstream repositories of a repository.",
    method: "PUT",
    path: "/v1/repository#domain&repository",
    inputSchema: z.object({
      ...repositoryFields,
      body: z
        .object({
          description: z.string().max(1000).optional(),
          upstreams: z.array(z.object({ repositoryName: z.string() })).optional(),
        })
        .describe("Updated description and upstream repository list."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "DeleteDomainPermissionsPolicy",
    description: "Deletes the resource policy that is set on a domain.",
    method: "DELETE",
    path: "/v1/domain/permissions/policy#domain",
    inputSchema: z.object({
      ...domainFields,
      policyRevision: policyRevisionSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        "policy-revision": input.policyRevision,
      }),
    }),
  }),
  defineTool({
    name: "GetDomainPermissionsPolicy",
    description: "Returns the resource policy attached to the specified domain.",
    method: "GET",
    path: "/v1/domain/permissions/policy#domain",
    inputSchema: z.object(domainFields),
    toCall: (input) => ({
      params: compact({ domain: input.domain, "domain-owner": input.domainOwner }),
    }),
  }),
  defineTool({
    name: "DeletePackage",
    description: "Deletes a package and all of its associated package versions.",
    method: "DELETE",
    path: "/v1/package#domain&repository&format&package",
    inputSchema: z.object(packageFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
    }),
  }),
  defineTool({
    name: "DescribePackage",
    description: "Returns a PackageDescription for the requested package.",
    method: "GET",
    path: "/v1/package#domain&repository&format&package",
    inputSchema: z.object(packageFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
    }),
  }),
  defineTool({
    name: "PutPackageOriginConfiguration",
    description:
      "Sets the upstream and publish origin restrictions that control how new package versions enter a repository.",
    method: "POST",
    path: "/v1/package#domain&repository&format&package",
    inputSchema: z.object({
      ...packageFields,
      body: z
        .object({
          restrictions: z.object({
            publish: z.enum(["ALLOW", "BLOCK"]),
            upstream: z.enum(["ALLOW", "BLOCK"]),
          }),
        })
        .describe("Origin restrictions to apply to the package."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "DeletePackageVersions",
    description: "Deletes one or more versions of a package permanently.",
    method: "POST",
    path: "/v1/package/versions/delete#domain&repository&format&package",
    inputSchema: z.object({
      ...packageFields,
      body: z
        .object({
          versions: z.array(z.string()).max(100),
          expectedStatus: statusSchema.optional(),
        })
        .describe("Package versions to delete and their expected status."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "DeleteRepositoryPermissionsPolicy",
    description: "Deletes the resource policy that is set on a repository.",
    method: "DELETE",
    path: "/v1/repository/permissions/policies#domain&repository",
    inputSchema: z.object({
      ...repositoryFields,
      policyRevision: policyRevisionSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        "policy-revision": input.policyRevision,
      }),
    }),
  }),
  defineTool({
    name: "DescribePackageVersion",
    description: "Returns a PackageVersionDescription for the requested package version.",
    method: "GET",
    path: "/v1/package/version#domain&repository&format&package&version",
    inputSchema: z.object(packageVersionFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
      }),
    }),
  }),
  defineTool({
    name: "DisposePackageVersions",
    description:
      "Deletes the assets of package versions and sets their status to Disposed, which cannot be restored.",
    method: "POST",
    path: "/v1/package/versions/dispose#domain&repository&format&package",
    inputSchema: z.object({
      ...packageFields,
      body: z
        .object({
          versions: z.array(z.string()).max(100),
          versionRevisions: z.record(z.string()).optional(),
          expectedStatus: statusSchema.optional(),
        })
        .describe("Package versions to dispose, with optional revisions and expected status."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "GetAuthorizationToken",
    description:
      "Generates a temporary authorization token for accessing repositories in a domain.",
    method: "POST",
    path: "/v1/authorization-token#domain",
    inputSchema: z.object({
      ...domainFields,
      duration: z
        .number()
        .int()
        .min(0)
        .max(43200)
        .optional()
        .describe("Token lifetime in seconds: 0 or 900 to 43200."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        duration: input.duration,
      }),
    }),
  }),
  defineTool({
    name: "GetPackageVersionAsset",
    description: "Downloads one asset, such as a JAR or tarball, from a package version.",
    method: "GET",
    path: "/v1/package/version/asset#domain&repository&format&package&version&asset",
    inputSchema: z.object({
      ...packageVersionFields,
      asset: assetSchema,
      revision: z.string().min(1).max(50).optional().describe("Package version revision."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
        asset: input.asset,
        revision: input.revision,
      }),
    }),
  }),
  defineTool({
    name: "GetPackageVersionReadme",
    description: "Returns the readme file or descriptive text for a package version.",
    method: "GET",
    path: "/v1/package/version/readme#domain&repository&format&package&version",
    inputSchema: z.object(packageVersionFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
      }),
    }),
  }),
  defineTool({
    name: "GetRepositoryEndpoint",
    description: "Returns the repository endpoint URL for one package format.",
    method: "GET",
    path: "/v1/repository/endpoint#domain&repository&format",
    inputSchema: z.object({
      ...repositoryFields,
      format: formatSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
      }),
    }),
  }),
  defineTool({
    name: "GetRepositoryPermissionsPolicy",
    description: "Returns the resource policy that is set on a repository.",
    method: "GET",
    path: "/v1/repository/permissions/policy#domain&repository",
    inputSchema: z.object(repositoryFields),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
    }),
  }),
  defineTool({
    name: "PutRepositoryPermissionsPolicy",
    description: "Sets the resource policy on a repository that specifies permissions to access it.",
    method: "PUT",
    path: "/v1/repository/permissions/policy#domain&repository",
    inputSchema: z.object({
      ...repositoryFields,
      body: z
        .object({
          policyDocument: policyDocumentSchema,
          policyRevision: z.string().min(1).max(100).optional(),
        })
        .describe("Policy document to attach and optional optimistic-lock revision."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "ListDomains",
    description: "Lists DomainSummary objects for every domain owned by the calling account.",
    method: "POST",
    path: "/v1/domains",
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      body: z
        .object({
          maxResults: z.number().int().min(1).max(1000).optional(),
          nextToken: z.string().min(1).max(2000).optional(),
        })
        .describe("Pagination limit and continuation token."),
    }),
    toCall: (input) => ({
      params: compact({ maxResults: input.maxResults, nextToken: input.nextToken }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "ListPackageVersionAssets",
    description: "Lists AssetSummary objects for the assets in a package version.",
    method: "POST",
    path: "/v1/package/version/assets#domain&repository&format&package&version",
    inputSchema: z.object({
      ...packageVersionFields,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListPackageVersionDependencies",
    description: "Returns the direct dependencies of a package version as PackageDependency objects.",
    method: "POST",
    path: "/v1/package/version/dependencies#domain&repository&format&package&version",
    inputSchema: z.object({
      ...packageVersionFields,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
        "next-token": input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListPackageVersions",
    description: "Lists PackageVersionSummary objects for a package in a repository.",
    method: "POST",
    path: "/v1/package/versions#domain&repository&format&package",
    inputSchema: z.object({
      ...packageFields,
      status: statusSchema.optional(),
      sortBy: z.enum(["PUBLISHED_TIME"]).optional().describe("Sort order for the returned versions."),
      originType: z
        .enum(["INTERNAL", "EXTERNAL", "UNKNOWN"])
        .optional()
        .describe("Filter package versions by origin type."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        status: input.status,
        sortBy: input.sortBy,
        originType: input.originType,
        "max-results": input.maxResults,
        "next-token": input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListPackages",
    description: "Lists PackageSummary objects for packages in a repository that match the filters.",
    method: "POST",
    path: "/v1/packages#domain&repository",
    inputSchema: z.object({
      ...repositoryFields,
      format: formatSchema.optional(),
      namespace: namespaceSchema,
      packagePrefix: z.string().min(1).max(255).optional().describe("Package name prefix filter."),
      publish: z.enum(["ALLOW", "BLOCK"]).optional().describe("Publish origin restriction filter."),
      upstream: z
        .enum(["ALLOW", "BLOCK"])
        .optional()
        .describe("Upstream origin restriction filter."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        "package-prefix": input.packagePrefix,
        publish: input.publish,
        upstream: input.upstream,
        "max-results": input.maxResults,
        "next-token": input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListRepositories",
    description: "Lists RepositorySummary objects for repositories in the calling account.",
    method: "POST",
    path: "/v1/repositories",
    inputSchema: z.object({
      repositoryPrefix: z.string().min(2).max(100).optional().describe("Repository name prefix."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        "repository-prefix": input.repositoryPrefix,
        "max-results": input.maxResults,
        "next-token": input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListRepositoriesInDomain",
    description: "Lists RepositorySummary objects for repositories inside one domain.",
    method: "POST",
    path: "/v1/domain/repositories#domain",
    inputSchema: z.object({
      ...domainFields,
      administratorAccount: z
        .string()
        .regex(/^[0-9]{12}$/)
        .optional()
        .describe("Only list repositories managed by this account ID."),
      repositoryPrefix: z.string().min(2).max(100).optional().describe("Repository name prefix."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        "administrator-account": input.administratorAccount,
        "repository-prefix": input.repositoryPrefix,
        "max-results": input.maxResults,
        "next-token": input.nextToken,
      }),
    }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets the tags of a CodeArtifact resource identified by its ARN.",
    method: "POST",
    path: "/v1/tags#resourceArn",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    toCall: (input) => ({ params: { resourceArn: input.resourceArn } }),
  }),
  defineTool({
    name: "PublishPackageVersion",
    description: "Publishes one asset of a generic package version.",
    method: "POST",
    path: "/v1/package/version/publish#domain&repository&format&package&version&asset&x-amz-content-sha256",
    inputSchema: z.object({
      ...packageVersionFields,
      asset: assetSchema,
      contentSha256: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .describe("SHA256 hash of the asset content, sent as the X-Amz-Content-Sha256 header."),
      unfinished: z
        .boolean()
        .optional()
        .describe("Keep the package version in the Unfinished state after publishing."),
      body: z
        .object({ assetContent: z.string() })
        .describe("The asset content to publish."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
        version: input.version,
        asset: input.asset,
        "x-amz-content-sha256": input.contentSha256,
        unfinished: input.unfinished,
      }),
      body: input.body,
    }),
  }),
  defineTool({
    name: "PutDomainPermissionsPolicy",
    description: "Sets a resource policy on a domain that specifies permissions to access it.",
    method: "PUT",
    path: "/v1/domain/permissions/policy",
    inputSchema: z.object({
      body: z
        .object({
          domain: domainNameSchema,
          domainOwner: z.string().regex(/^[0-9]{12}$/).optional(),
          policyRevision: z.string().min(1).max(100).optional(),
          policyDocument: policyDocumentSchema,
        })
        .describe("Domain name, optional owner and revision, and the policy document."),
    }),
    toCall: (input) => ({ params: {}, body: input.body }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or updates tags for a resource in CodeArtifact.",
    method: "POST",
    path: "/v1/tag#resourceArn",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      body: z
        .object({
          tags: z.array(z.object({ key: z.string(), value: z.string() })).max(200),
        })
        .describe("Tags to add or update on the resource."),
    }),
    toCall: (input) => ({
      params: { resourceArn: input.resourceArn },
      body: input.body,
    }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource in CodeArtifact.",
    method: "POST",
    path: "/v1/untag#resourceArn",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      body: z
        .object({ tagKeys: z.array(z.string()).max(200) })
        .describe("Tag keys to remove from the resource."),
    }),
    toCall: (input) => ({
      params: { resourceArn: input.resourceArn },
      body: input.body,
    }),
  }),
  defineTool({
    name: "UpdatePackageVersionsStatus",
    description:
      "Updates package versions to Archived, Published or Unlisted, either per version or by expected status.",
    method: "POST",
    path: "/v1/package/versions/update_status#domain&repository&format&package",
    inputSchema: z.object({
      ...packageFields,
      body: z
        .object({
          versions: z.array(z.string()).max(100),
          versionRevisions: z.record(z.string()).optional(),
          expectedStatus: statusSchema.optional(),
          targetStatus: statusSchema,
        })
        .describe("Versions to update and the target status."),
    }),
    toCall: (input) => ({
      params: compact({
        domain: input.domain,
        "domain-owner": input.domainOwner,
        repository: input.repository,
        format: input.format,
        namespace: input.namespace,
        package: input.package,
      }),
      body: input.body,
    }),
  }),
];

const TOOL_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool] as const)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return TOOL_BY_NAME.get(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CodeArtifactClient
): Promise<unknown> {
  const tool = TOOL_BY_NAME.get(name);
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

/** Alias kept for callers that prefer the explicit package format type. */
export type { PackageFormat };
