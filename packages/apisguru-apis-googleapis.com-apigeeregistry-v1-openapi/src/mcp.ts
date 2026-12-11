import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Api,
  type ApiDeployment,
  type ApiSpec,
  type ApiVersion,
  type Artifact,
  type Instance,
  type Policy,
  type RollbackApiSpecRequest,
  type SetIamPolicyRequest,
  type TagApiSpecRevisionRequest,
  type TestIamPermissionsRequest,
} from "./client";
import { DEFAULT_INPUT_LIMITS, assertBoundedInput, redactSecrets } from "./security";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-apigeeregistry-v1-openapi";
const SERVER_VERSION = "1.0.0";

const nameSchema = z.string().min(1).describe("Fully qualified resource name, e.g. projects/p/locations/l/apis/a");
const parentSchema = z
  .string()
  .min(1)
  .describe("Parent collection name, e.g. projects/p/locations/l or projects/p/locations/l/apis/a/versions/v");
const resourceSchema = z.string().min(1).describe("Resource name the IAM policy applies to");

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
    primarySpec: z.string().optional(),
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
    labels: stringMapSchema.optional(),
    annotations: stringMapSchema.optional(),
  })
  .strict()
  .describe("The Artifact resource to write");

const instanceBodySchema = z
  .object({
    name: z.string().optional(),
    config: z
      .object({
        location: z.string().optional().describe("The GCP location where the Instance resides"),
        cmekKeyName: z.string().optional().describe("Customer Managed Encryption Key resource name"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The Instance resource to provision");

const rollbackBodySchema = z
  .object({ revisionId: z.string().min(1).describe("The revision id to roll back to") })
  .strict();

const tagBodySchema = z.object({ tag: z.string().min(1).describe("The tag to apply") }).strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    etag: z.string().optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: z
              .object({
                expression: z.string().optional(),
                title: z.string().optional(),
                description: z.string().optional(),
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
  .describe("The IAM policy document");

const commonSchema = {
  xgafv: z.string().optional().describe("V1 error format"),
  accessToken: z.string().optional().describe("OAuth access token"),
  alt: z.string().optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
};

const pageSchema = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().optional().describe("Token from a previous list call"),
  filter: z.string().optional().describe("Common Expression Language filter expression"),
  orderBy: z.string().optional().describe("Comma-separated list of fields to sort by"),
};

const updateSchema = {
  updateMask: z.string().optional().describe("Comma-separated list of fields to update"),
  allowMissing: z.boolean().optional().describe("Create the resource when it does not exist"),
};

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    assertBoundedInput(input, DEFAULT_INPUT_LIMITS);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "delete_operation",
        description: "Delete a long-running operation (DELETE /v1/{name}).",
        method: "DELETE",
        path: "/v1/{name}",
        operationId: "apigeeregistry.projects.locations.operations.delete",
        schema: z
          .object({
            name: nameSchema,
            force: z.boolean().optional().describe("Also delete child resources"),
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.deleteOperation({ name: p.name }, p)
    ),
    tool(
      {
        name: "get_operation",
        description: "Get the latest state of a long-running operation (GET /v1/{name}).",
        method: "GET",
        path: "/v1/{name}",
        operationId: "apigeeregistry.projects.locations.operations.get",
        schema: z.object({ name: nameSchema, ...commonSchema }).strict(),
      },
      async (p) => client.getOperation({ name: p.name }, p)
    ),
    tool(
      {
        name: "patch_api_spec",
        description: "Modify a specified spec (PATCH /v1/{name}).",
        method: "PATCH",
        path: "/v1/{name}",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.patch",
        schema: z.object({ name: nameSchema, spec: apiSpecBodySchema, ...updateSchema, ...commonSchema }).strict(),
      },
      async (p) => client.patchApiSpec({ name: p.name }, p.spec as ApiSpec, p)
    ),
    tool(
      {
        name: "replace_artifact",
        description: "Replace a specified artifact (PUT /v1/{name}).",
        method: "PUT",
        path: "/v1/{name}",
        operationId: "apigeeregistry.projects.locations.artifacts.replaceArtifact",
        schema: z.object({ name: nameSchema, artifact: artifactBodySchema, ...commonSchema }).strict(),
      },
      async (p) => client.replaceArtifact({ name: p.name }, p.artifact as Artifact, p)
    ),
    tool(
      {
        name: "list_locations",
        description: "List the supported locations for this service (GET /v1/{name}/locations).",
        method: "GET",
        path: "/v1/{name}/locations",
        operationId: "apigeeregistry.projects.locations.list",
        schema: z.object({ name: nameSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listLocations({ name: p.name }, p)
    ),
    tool(
      {
        name: "list_operations",
        description: "List operations matching a filter (GET /v1/{name}/operations).",
        method: "GET",
        path: "/v1/{name}/operations",
        operationId: "apigeeregistry.projects.locations.operations.list",
        schema: z.object({ name: nameSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listOperations({ name: p.name }, p)
    ),
    tool(
      {
        name: "cancel_operation",
        description: "Start asynchronous cancellation on a long-running operation (POST /v1/{name}:cancel).",
        method: "POST",
        path: "/v1/{name}:cancel",
        operationId: "apigeeregistry.projects.locations.operations.cancel",
        schema: z.object({ name: nameSchema, ...commonSchema }).strict(),
      },
      async (p) => client.cancelOperation({ name: p.name }, {}, p)
    ),
    tool(
      {
        name: "delete_api_spec_revision",
        description: "Delete a revision of a spec (DELETE /v1/{name}:deleteRevision).",
        method: "DELETE",
        path: "/v1/{name}:deleteRevision",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.deleteRevision",
        schema: z.object({ name: nameSchema, ...commonSchema }).strict(),
      },
      async (p) => client.deleteApiSpecRevision({ name: p.name }, p)
    ),
    tool(
      {
        name: "get_artifact_contents",
        description: "Return the contents of a specified artifact (GET /v1/{name}:getContents).",
        method: "GET",
        path: "/v1/{name}:getContents",
        operationId: "apigeeregistry.projects.locations.artifacts.getContents",
        schema: z.object({ name: nameSchema, ...commonSchema }).strict(),
      },
      async (p) => client.getArtifactContents({ name: p.name }, p)
    ),
    tool(
      {
        name: "list_api_spec_revisions",
        description: "List all revisions of a spec (GET /v1/{name}:listRevisions).",
        method: "GET",
        path: "/v1/{name}:listRevisions",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.listRevisions",
        schema: z.object({ name: nameSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listApiSpecRevisions({ name: p.name }, p)
    ),
    tool(
      {
        name: "rollback_api_spec",
        description: "Set the current revision of a spec to a prior revision (POST /v1/{name}:rollback).",
        method: "POST",
        path: "/v1/{name}:rollback",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.rollback",
        schema: z.object({ name: nameSchema, rollback: rollbackBodySchema, ...commonSchema }).strict(),
      },
      async (p) => client.rollbackApiSpec({ name: p.name }, p.rollback as RollbackApiSpecRequest, p)
    ),
    tool(
      {
        name: "tag_api_spec_revision",
        description: "Add a tag to a specified revision of a spec (POST /v1/{name}:tagRevision).",
        method: "POST",
        path: "/v1/{name}:tagRevision",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.tagRevision",
        schema: z.object({ name: nameSchema, tag: tagBodySchema, ...commonSchema }).strict(),
      },
      async (p) => client.tagApiSpecRevision({ name: p.name }, p.tag as TagApiSpecRevisionRequest, p)
    ),
    tool(
      {
        name: "list_apis",
        description: "Return matching APIs (GET /v1/{parent}/apis).",
        method: "GET",
        path: "/v1/{parent}/apis",
        operationId: "apigeeregistry.projects.locations.apis.list",
        schema: z.object({ parent: parentSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listApis({ parent: p.parent }, p)
    ),
    tool(
      {
        name: "create_api",
        description: "Create a specified API (POST /v1/{parent}/apis).",
        method: "POST",
        path: "/v1/{parent}/apis",
        operationId: "apigeeregistry.projects.locations.apis.create",
        schema: z
          .object({ parent: parentSchema, apiId: z.string().optional(), api: apiBodySchema, ...commonSchema })
          .strict(),
      },
      async (p) => client.createApi({ parent: p.parent }, p.api as Api, p)
    ),
    tool(
      {
        name: "list_artifacts",
        description: "Return matching artifacts (GET /v1/{parent}/artifacts).",
        method: "GET",
        path: "/v1/{parent}/artifacts",
        operationId: "apigeeregistry.projects.locations.artifacts.list",
        schema: z.object({ parent: parentSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listArtifacts({ parent: p.parent }, p)
    ),
    tool(
      {
        name: "create_artifact",
        description: "Create a specified artifact (POST /v1/{parent}/artifacts).",
        method: "POST",
        path: "/v1/{parent}/artifacts",
        operationId: "apigeeregistry.projects.locations.artifacts.create",
        schema: z
          .object({
            parent: parentSchema,
            artifactId: z.string().optional(),
            artifact: artifactBodySchema,
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.createArtifact({ parent: p.parent }, p.artifact as Artifact, p)
    ),
    tool(
      {
        name: "list_api_deployments",
        description: "Return matching deployments (GET /v1/{parent}/deployments).",
        method: "GET",
        path: "/v1/{parent}/deployments",
        operationId: "apigeeregistry.projects.locations.apis.deployments.list",
        schema: z.object({ parent: parentSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listApiDeployments({ parent: p.parent }, p)
    ),
    tool(
      {
        name: "create_api_deployment",
        description: "Create a specified deployment (POST /v1/{parent}/deployments).",
        method: "POST",
        path: "/v1/{parent}/deployments",
        operationId: "apigeeregistry.projects.locations.apis.deployments.create",
        schema: z
          .object({
            parent: parentSchema,
            apiDeploymentId: z.string().optional(),
            deployment: apiDeploymentBodySchema,
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.createApiDeployment({ parent: p.parent }, p.deployment as ApiDeployment, p)
    ),
    tool(
      {
        name: "create_instance",
        description: "Provision instance resources for the Registry (POST /v1/{parent}/instances).",
        method: "POST",
        path: "/v1/{parent}/instances",
        operationId: "apigeeregistry.projects.locations.instances.create",
        schema: z
          .object({
            parent: parentSchema,
            instanceId: z.string().optional(),
            instance: instanceBodySchema,
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.createInstance({ parent: p.parent }, p.instance as Instance, p)
    ),
    tool(
      {
        name: "list_api_specs",
        description: "Return matching specs (GET /v1/{parent}/specs).",
        method: "GET",
        path: "/v1/{parent}/specs",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.list",
        schema: z.object({ parent: parentSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listApiSpecs({ parent: p.parent }, p)
    ),
    tool(
      {
        name: "create_api_spec",
        description: "Create a specified spec (POST /v1/{parent}/specs).",
        method: "POST",
        path: "/v1/{parent}/specs",
        operationId: "apigeeregistry.projects.locations.apis.versions.specs.create",
        schema: z
          .object({ parent: parentSchema, apiSpecId: z.string().optional(), spec: apiSpecBodySchema, ...commonSchema })
          .strict(),
      },
      async (p) => client.createApiSpec({ parent: p.parent }, p.spec as ApiSpec, p)
    ),
    tool(
      {
        name: "list_api_versions",
        description: "Return matching versions (GET /v1/{parent}/versions).",
        method: "GET",
        path: "/v1/{parent}/versions",
        operationId: "apigeeregistry.projects.locations.apis.versions.list",
        schema: z.object({ parent: parentSchema, ...pageSchema, ...commonSchema }).strict(),
      },
      async (p) => client.listApiVersions({ parent: p.parent }, p)
    ),
    tool(
      {
        name: "create_api_version",
        description: "Create a specified version (POST /v1/{parent}/versions).",
        method: "POST",
        path: "/v1/{parent}/versions",
        operationId: "apigeeregistry.projects.locations.apis.versions.create",
        schema: z
          .object({
            parent: parentSchema,
            apiVersionId: z.string().optional(),
            version: apiVersionBodySchema,
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.createApiVersion({ parent: p.parent }, p.version as ApiVersion, p)
    ),
    tool(
      {
        name: "get_iam_policy",
        description: "Get the access control policy for a resource (GET /v1/{resource}:getIamPolicy).",
        method: "GET",
        path: "/v1/{resource}:getIamPolicy",
        operationId: "apigeeregistry.projects.locations.runtime.getIamPolicy",
        schema: z
          .object({
            resource: resourceSchema,
            requestedPolicyVersion: z.number().int().optional().describe("Maximum policy version to use"),
            ...commonSchema,
          })
          .strict(),
      },
      async (p) => client.getIamPolicy({ resource: p.resource }, p)
    ),
    tool(
      {
        name: "set_iam_policy",
        description: "Set the access control policy on a resource (POST /v1/{resource}:setIamPolicy).",
        method: "POST",
        path: "/v1/{resource}:setIamPolicy",
        operationId: "apigeeregistry.projects.locations.runtime.setIamPolicy",
        schema: z.object({ resource: resourceSchema, policy: policySchema, ...commonSchema }).strict(),
      },
      async (p) =>
        client.setIamPolicy({ resource: p.resource }, { policy: p.policy as Policy } as SetIamPolicyRequest, p)
    ),
    tool(
      {
        name: "test_iam_permissions",
        description: "Return permissions the caller has on a resource (POST /v1/{resource}:testIamPermissions).",
        method: "POST",
        path: "/v1/{resource}:testIamPermissions",
        operationId: "apigeeregistry.projects.locations.runtime.testIamPermissions",
        schema: z
          .object({
            resource: resourceSchema,
            permissions: z.array(z.string()).describe("Permissions to check"),
            ...commonSchema,
          })
          .strict(),
      },
      async (p) =>
        client.testIamPermissions(
          { resource: p.resource },
          { permissions: p.permissions } as TestIamPermissionsRequest,
          p
        )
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
