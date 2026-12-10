import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Api,
  type ApiDeployment,
  type ApiSpec,
  type ApiVersion,
  type Artifact,
  type RollbackApiDeploymentRequest,
  type RollbackApiSpecRequest,
  type TagApiDeploymentRevisionRequest,
  type TagApiSpecRevisionRequest,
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

/** Semantic MCP server exposing every operation of the Apigee Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apigee.local-registry-0.0.1-openapi";
const SERVER_VERSION = "0.0.1";

const projectSchema = z.string().min(1).describe("The project id");
const locationSchema = z.string().min(1).describe("The location id");
const apiIdSchema = z.string().min(1).describe("The api id");
const versionIdSchema = z.string().min(1).describe("The version id");
const specIdSchema = z.string().min(1).describe("The spec id");
const deploymentIdSchema = z.string().min(1).describe("The deployment id");
const artifactIdSchema = z.string().min(1).describe("The artifact id");

const stringMapSchema = z.record(z.string(), z.string()).describe("String key/value pairs");

const apiBodySchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    availability: z.string().optional(),
    recommendedVersion: z.string().optional(),
    recommendedDeployment: z.string().optional(),
    labels: stringMapSchema.optional(),
    annotations: stringMapSchema.optional(),
  })
  .strict()
  .describe("The Api resource to write");

const apiVersionBodySchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    state: z.string().optional(),
    labels: stringMapSchema.optional(),
    annotations: stringMapSchema.optional(),
  })
  .strict()
  .describe("The ApiVersion resource to write");

const apiSpecBodySchema = z
  .object({
    name: z.string().optional(),
    filename: z.string().optional(),
    description: z.string().optional(),
    mimeType: z.string().optional(),
    sourceUri: z.string().optional(),
    contents: z.string().optional().describe("Base64-encoded spec contents"),
    labels: stringMapSchema.optional(),
    annotations: stringMapSchema.optional(),
  })
  .strict()
  .describe("The ApiSpec resource to write");

const apiDeploymentBodySchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    apiSpecRevision: z.string().optional(),
    endpointUri: z.string().optional(),
    externalChannelUri: z.string().optional(),
    intendedAudience: z.string().optional(),
    accessGuidance: z.string().optional(),
    labels: stringMapSchema.optional(),
    annotations: stringMapSchema.optional(),
  })
  .strict()
  .describe("The ApiDeployment resource to write");

const artifactBodySchema = z
  .object({
    name: z.string().optional(),
    mimeType: z.string().optional(),
    contents: z.string().optional().describe("Base64-encoded artifact contents"),
  })
  .strict()
  .describe("The Artifact resource to write");

const rollbackDeploymentBodySchema = z
  .object({ name: z.string().min(1), revisionId: z.string().min(1) })
  .strict()
  .describe("The deployment to roll back and the revision id to restore");

const rollbackSpecBodySchema = z
  .object({ name: z.string().min(1), revisionId: z.string().min(1) })
  .strict()
  .describe("The spec to roll back and the revision id to restore");

const tagBodySchema = z
  .object({
    name: z.string().min(1).describe("Resource name including the revision id"),
    tag: z.string().min(1).describe("The tag to apply"),
  })
  .strict();

const pageSchema = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().optional().describe("Token from a previous list call"),
};

const filterSchema = {
  filter: z.string().optional().describe("Common Expression Language filter expression"),
};

const updateSchema = {
  updateMask: z.string().optional().describe("Comma-separated list of fields to update"),
  allowMissing: z.boolean().optional().describe("Create the resource when it does not exist"),
};

const forceSchema = {
  force: z.boolean().optional().describe("Also delete child resources"),
};

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string; schema: Schema },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: (input) => run(meta.schema, input, execute),
  };
}

const APIS = "/v1/projects/{project}/locations/{location}/apis";
const API = `${APIS}/{api}`;
const DEPLOYMENTS = `${API}/deployments`;
const DEPLOYMENT = `${DEPLOYMENTS}/{deployment}`;
const VERSIONS = `${API}/versions`;
const VERSION = `${VERSIONS}/{version}`;
const SPECS = `${VERSION}/specs`;
const SPEC = `${SPECS}/{spec}`;
const ARTIFACTS = "/v1/projects/{project}/locations/{location}/artifacts";
const ARTIFACT = `${ARTIFACTS}/{artifact}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "list_apis",
        description: "List the APIs defined in a project location (GET /v1/projects/{project}/locations/{location}/apis).",
        method: "GET",
        path: APIS,
        operationId: "Registry_ListApis",
        schema: z.object({ project: projectSchema, location: locationSchema, ...pageSchema, ...filterSchema }).strict(),
      },
      async (p) =>
        client.listApis(
          { project: p.project, location: p.location },
          { pageSize: p.pageSize, pageToken: p.pageToken, filter: p.filter }
        )
    ),
    tool(
      {
        name: "create_api",
        description: "Create a new API in a project location (POST /v1/projects/{project}/locations/{location}/apis).",
        method: "POST",
        path: APIS,
        operationId: "Registry_CreateApi",
        schema: z
          .object({ project: projectSchema, location: locationSchema, apiId: z.string().optional(), api: apiBodySchema })
          .strict(),
      },
      async (p) =>
        client.createApi({ project: p.project, location: p.location }, p.api as Api, { apiId: p.apiId })
    ),
    tool(
      {
        name: "delete_api",
        description: "Delete an API and all of its resources (DELETE /v1/projects/{project}/locations/{location}/apis/{api}).",
        method: "DELETE",
        path: API,
        operationId: "Registry_DeleteApi",
        schema: z
          .object({ project: projectSchema, location: locationSchema, api: apiIdSchema, ...forceSchema })
          .strict(),
      },
      async (p) => client.deleteApi({ project: p.project, location: p.location, api: p.api }, { force: p.force })
    ),
    tool(
      {
        name: "get_api",
        description: "Get a single API (GET /v1/projects/{project}/locations/{location}/apis/{api}).",
        method: "GET",
        path: API,
        operationId: "Registry_GetApi",
        schema: z.object({ project: projectSchema, location: locationSchema, api: apiIdSchema }).strict(),
      },
      async (p) => client.getApi({ project: p.project, location: p.location, api: p.api })
    ),
    tool(
      {
        name: "update_api",
        description: "Update an existing API (PATCH /v1/projects/{project}/locations/{location}/apis/{api}).",
        method: "PATCH",
        path: API,
        operationId: "Registry_UpdateApi",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            apiBody: apiBodySchema,
            ...updateSchema,
          })
          .strict(),
      },
      async (p) =>
        client.updateApi(
          { project: p.project, location: p.location, api: p.api },
          p.apiBody as Api,
          { updateMask: p.updateMask, allowMissing: p.allowMissing }
        )
    ),
    tool(
      {
        name: "list_api_deployments",
        description: "List the deployments of an API (GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments).",
        method: "GET",
        path: DEPLOYMENTS,
        operationId: "Registry_ListApiDeployments",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            ...pageSchema,
            ...filterSchema,
          })
          .strict(),
      },
      async (p) =>
        client.listApiDeployments(
          { project: p.project, location: p.location, api: p.api },
          { pageSize: p.pageSize, pageToken: p.pageToken, filter: p.filter }
        )
    ),
    tool(
      {
        name: "create_api_deployment",
        description:
          "Create a deployment for an API (POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments).",
        method: "POST",
        path: DEPLOYMENTS,
        operationId: "Registry_CreateApiDeployment",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            apiDeploymentId: z.string().optional(),
            deployment: apiDeploymentBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.createApiDeployment(
          { project: p.project, location: p.location, api: p.api },
          p.deployment as ApiDeployment,
          { apiDeploymentId: p.apiDeploymentId }
        )
    ),
    tool(
      {
        name: "delete_api_deployment",
        description:
          "Delete a deployment and its revisions (DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}).",
        method: "DELETE",
        path: DEPLOYMENT,
        operationId: "Registry_DeleteApiDeployment",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
            ...forceSchema,
          })
          .strict(),
      },
      async (p) =>
        client.deleteApiDeployment(
          { project: p.project, location: p.location, api: p.api, deployment: p.deployment },
          { force: p.force }
        )
    ),
    tool(
      {
        name: "get_api_deployment",
        description:
          "Get a single deployment (GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}).",
        method: "GET",
        path: DEPLOYMENT,
        operationId: "Registry_GetApiDeployment",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
          })
          .strict(),
      },
      async (p) =>
        client.getApiDeployment({ project: p.project, location: p.location, api: p.api, deployment: p.deployment })
    ),
    tool(
      {
        name: "update_api_deployment",
        description:
          "Update a deployment (PATCH /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}).",
        method: "PATCH",
        path: DEPLOYMENT,
        operationId: "Registry_UpdateApiDeployment",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
            deploymentBody: apiDeploymentBodySchema,
            ...updateSchema,
          })
          .strict(),
      },
      async (p) =>
        client.updateApiDeployment(
          { project: p.project, location: p.location, api: p.api, deployment: p.deployment },
          p.deploymentBody as ApiDeployment,
          { updateMask: p.updateMask, allowMissing: p.allowMissing }
        )
    ),
    tool(
      {
        name: "delete_api_deployment_revision",
        description:
          "Delete the current revision of a deployment (DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:deleteRevision).",
        method: "DELETE",
        path: `${DEPLOYMENT}:deleteRevision`,
        operationId: "Registry_DeleteApiDeploymentRevision",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
          })
          .strict(),
      },
      async (p) =>
        client.deleteApiDeploymentRevision({
          project: p.project,
          location: p.location,
          api: p.api,
          deployment: p.deployment,
        })
    ),
    tool(
      {
        name: "list_api_deployment_revisions",
        description:
          "List every revision of a deployment (GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:listRevisions).",
        method: "GET",
        path: `${DEPLOYMENT}:listRevisions`,
        operationId: "Registry_ListApiDeploymentRevisions",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
            pageSize: pageSchema.pageSize,
            pageToken: pageSchema.pageToken,
          })
          .strict(),
      },
      async (p) =>
        client.listApiDeploymentRevisions(
          { project: p.project, location: p.location, api: p.api, deployment: p.deployment },
          { pageSize: p.pageSize, pageToken: p.pageToken }
        )
    ),
    tool(
      {
        name: "rollback_api_deployment",
        description:
          "Roll a deployment back to a prior revision (POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:rollback).",
        method: "POST",
        path: `${DEPLOYMENT}:rollback`,
        operationId: "Registry_RollbackApiDeployment",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
            rollback: rollbackDeploymentBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.rollbackApiDeployment(
          { project: p.project, location: p.location, api: p.api, deployment: p.deployment },
          p.rollback as RollbackApiDeploymentRequest
        )
    ),
    tool(
      {
        name: "tag_api_deployment_revision",
        description:
          "Tag a revision of a deployment (POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:tagRevision).",
        method: "POST",
        path: `${DEPLOYMENT}:tagRevision`,
        operationId: "Registry_TagApiDeploymentRevision",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            deployment: deploymentIdSchema,
            tag: tagBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.tagApiDeploymentRevision(
          { project: p.project, location: p.location, api: p.api, deployment: p.deployment },
          p.tag as TagApiDeploymentRevisionRequest
        )
    ),
    tool(
      {
        name: "list_api_versions",
        description: "List the versions of an API (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions).",
        method: "GET",
        path: VERSIONS,
        operationId: "Registry_ListApiVersions",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            ...pageSchema,
            ...filterSchema,
          })
          .strict(),
      },
      async (p) =>
        client.listApiVersions(
          { project: p.project, location: p.location, api: p.api },
          { pageSize: p.pageSize, pageToken: p.pageToken, filter: p.filter }
        )
    ),
    tool(
      {
        name: "create_api_version",
        description:
          "Create a version for an API (POST /v1/projects/{project}/locations/{location}/apis/{api}/versions).",
        method: "POST",
        path: VERSIONS,
        operationId: "Registry_CreateApiVersion",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            apiVersionId: z.string().optional(),
            version: apiVersionBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.createApiVersion({ project: p.project, location: p.location, api: p.api }, p.version as ApiVersion, {
          apiVersionId: p.apiVersionId,
        })
    ),
    tool(
      {
        name: "delete_api_version",
        description:
          "Delete a version and its resources (DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}).",
        method: "DELETE",
        path: VERSION,
        operationId: "Registry_DeleteApiVersion",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            ...forceSchema,
          })
          .strict(),
      },
      async (p) =>
        client.deleteApiVersion(
          { project: p.project, location: p.location, api: p.api, version: p.version },
          { force: p.force }
        )
    ),
    tool(
      {
        name: "get_api_version",
        description: "Get a single version (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}).",
        method: "GET",
        path: VERSION,
        operationId: "Registry_GetApiVersion",
        schema: z
          .object({ project: projectSchema, location: locationSchema, api: apiIdSchema, version: versionIdSchema })
          .strict(),
      },
      async (p) => client.getApiVersion({ project: p.project, location: p.location, api: p.api, version: p.version })
    ),
    tool(
      {
        name: "update_api_version",
        description:
          "Update a version (PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}).",
        method: "PATCH",
        path: VERSION,
        operationId: "Registry_UpdateApiVersion",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            versionBody: apiVersionBodySchema,
            ...updateSchema,
          })
          .strict(),
      },
      async (p) =>
        client.updateApiVersion(
          { project: p.project, location: p.location, api: p.api, version: p.version },
          p.versionBody as ApiVersion,
          { updateMask: p.updateMask, allowMissing: p.allowMissing }
        )
    ),
    tool(
      {
        name: "list_api_specs",
        description:
          "List the specs of a version (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs).",
        method: "GET",
        path: SPECS,
        operationId: "Registry_ListApiSpecs",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            ...pageSchema,
            ...filterSchema,
          })
          .strict(),
      },
      async (p) =>
        client.listApiSpecs(
          { project: p.project, location: p.location, api: p.api, version: p.version },
          { pageSize: p.pageSize, pageToken: p.pageToken, filter: p.filter }
        )
    ),
    tool(
      {
        name: "create_api_spec",
        description:
          "Create a spec for a version (POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs).",
        method: "POST",
        path: SPECS,
        operationId: "Registry_CreateApiSpec",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            apiSpecId: z.string().optional(),
            spec: apiSpecBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.createApiSpec(
          { project: p.project, location: p.location, api: p.api, version: p.version },
          p.spec as ApiSpec,
          { apiSpecId: p.apiSpecId }
        )
    ),
    tool(
      {
        name: "delete_api_spec",
        description:
          "Delete a spec and its resources (DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}).",
        method: "DELETE",
        path: SPEC,
        operationId: "Registry_DeleteApiSpec",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
            ...forceSchema,
          })
          .strict(),
      },
      async (p) =>
        client.deleteApiSpec(
          { project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec },
          { force: p.force }
        )
    ),
    tool(
      {
        name: "get_api_spec",
        description:
          "Get a single spec (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}).",
        method: "GET",
        path: SPEC,
        operationId: "Registry_GetApiSpec",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
          })
          .strict(),
      },
      async (p) =>
        client.getApiSpec({ project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec })
    ),
    tool(
      {
        name: "update_api_spec",
        description:
          "Update a spec (PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}).",
        method: "PATCH",
        path: SPEC,
        operationId: "Registry_UpdateApiSpec",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
            specBody: apiSpecBodySchema,
            ...updateSchema,
          })
          .strict(),
      },
      async (p) =>
        client.updateApiSpec(
          { project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec },
          p.specBody as ApiSpec,
          { updateMask: p.updateMask, allowMissing: p.allowMissing }
        )
    ),
    tool(
      {
        name: "delete_api_spec_revision",
        description:
          "Delete the current revision of a spec (DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:deleteRevision).",
        method: "DELETE",
        path: `${SPEC}:deleteRevision`,
        operationId: "Registry_DeleteApiSpecRevision",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
          })
          .strict(),
      },
      async (p) =>
        client.deleteApiSpecRevision({
          project: p.project,
          location: p.location,
          api: p.api,
          version: p.version,
          spec: p.spec,
        })
    ),
    tool(
      {
        name: "get_api_spec_contents",
        description:
          "Fetch the raw contents of a spec (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:getContents).",
        method: "GET",
        path: `${SPEC}:getContents`,
        operationId: "Registry_GetApiSpecContents",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
          })
          .strict(),
      },
      async (p) =>
        client.getApiSpecContents({
          project: p.project,
          location: p.location,
          api: p.api,
          version: p.version,
          spec: p.spec,
        })
    ),
    tool(
      {
        name: "list_api_spec_revisions",
        description:
          "List every revision of a spec (GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:listRevisions).",
        method: "GET",
        path: `${SPEC}:listRevisions`,
        operationId: "Registry_ListApiSpecRevisions",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
            pageSize: pageSchema.pageSize,
            pageToken: pageSchema.pageToken,
          })
          .strict(),
      },
      async (p) =>
        client.listApiSpecRevisions(
          { project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec },
          { pageSize: p.pageSize, pageToken: p.pageToken }
        )
    ),
    tool(
      {
        name: "rollback_api_spec",
        description:
          "Roll a spec back to a prior revision (POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:rollback).",
        method: "POST",
        path: `${SPEC}:rollback`,
        operationId: "Registry_RollbackApiSpec",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
            rollback: rollbackSpecBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.rollbackApiSpec(
          { project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec },
          p.rollback as RollbackApiSpecRequest
        )
    ),
    tool(
      {
        name: "tag_api_spec_revision",
        description:
          "Tag a revision of a spec (POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:tagRevision).",
        method: "POST",
        path: `${SPEC}:tagRevision`,
        operationId: "Registry_TagApiSpecRevision",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            api: apiIdSchema,
            version: versionIdSchema,
            spec: specIdSchema,
            tag: tagBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.tagApiSpecRevision(
          { project: p.project, location: p.location, api: p.api, version: p.version, spec: p.spec },
          p.tag as TagApiSpecRevisionRequest
        )
    ),
    tool(
      {
        name: "list_artifacts",
        description:
          "List the artifacts of a location (GET /v1/projects/{project}/locations/{location}/artifacts).",
        method: "GET",
        path: ARTIFACTS,
        operationId: "Registry_ListArtifacts",
        schema: z.object({ project: projectSchema, location: locationSchema, ...pageSchema, ...filterSchema }).strict(),
      },
      async (p) =>
        client.listArtifacts(
          { project: p.project, location: p.location },
          { pageSize: p.pageSize, pageToken: p.pageToken, filter: p.filter }
        )
    ),
    tool(
      {
        name: "create_artifact",
        description: "Create an artifact in a location (POST /v1/projects/{project}/locations/{location}/artifacts).",
        method: "POST",
        path: ARTIFACTS,
        operationId: "Registry_CreateArtifact",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            artifactId: z.string().optional(),
            artifact: artifactBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.createArtifact({ project: p.project, location: p.location }, p.artifact as Artifact, {
          artifactId: p.artifactId,
        })
    ),
    tool(
      {
        name: "delete_artifact",
        description:
          "Delete an artifact (DELETE /v1/projects/{project}/locations/{location}/artifacts/{artifact}).",
        method: "DELETE",
        path: ARTIFACT,
        operationId: "Registry_DeleteArtifact",
        schema: z
          .object({ project: projectSchema, location: locationSchema, artifact: artifactIdSchema })
          .strict(),
      },
      async (p) => client.deleteArtifact({ project: p.project, location: p.location, artifact: p.artifact })
    ),
    tool(
      {
        name: "get_artifact",
        description: "Get a single artifact (GET /v1/projects/{project}/locations/{location}/artifacts/{artifact}).",
        method: "GET",
        path: ARTIFACT,
        operationId: "Registry_GetArtifact",
        schema: z
          .object({ project: projectSchema, location: locationSchema, artifact: artifactIdSchema })
          .strict(),
      },
      async (p) => client.getArtifact({ project: p.project, location: p.location, artifact: p.artifact })
    ),
    tool(
      {
        name: "replace_artifact",
        description:
          "Replace an artifact (PUT /v1/projects/{project}/locations/{location}/artifacts/{artifact}).",
        method: "PUT",
        path: ARTIFACT,
        operationId: "Registry_ReplaceArtifact",
        schema: z
          .object({
            project: projectSchema,
            location: locationSchema,
            artifact: artifactIdSchema,
            artifactBody: artifactBodySchema,
          })
          .strict(),
      },
      async (p) =>
        client.replaceArtifact(
          { project: p.project, location: p.location, artifact: p.artifact },
          p.artifactBody as Artifact
        )
    ),
    tool(
      {
        name: "get_artifact_contents",
        description:
          "Fetch the raw contents of an artifact (GET /v1/projects/{project}/locations/{location}/artifacts/{artifact}:getContents).",
        method: "GET",
        path: `${ARTIFACT}:getContents`,
        operationId: "Registry_GetArtifactContents",
        schema: z
          .object({ project: projectSchema, location: locationSchema, artifact: artifactIdSchema })
          .strict(),
      },
      async (p) => client.getArtifactContents({ project: p.project, location: p.location, artifact: p.artifact })
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
