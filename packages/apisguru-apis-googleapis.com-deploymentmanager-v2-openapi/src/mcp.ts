import { z } from "zod";
import {
  ApiError,
  DeploymentManagerClient,
  type ClientOptions,
  type Deployment,
  type DeploymentsCancelPreviewRequest,
  type DeploymentsListResponse,
  type DeploymentsStopRequest,
  type GlobalSetPolicyRequest,
  type ListParams,
  type Manifest,
  type ManifestsListResponse,
  type MutationParams,
  type Operation,
  type OperationsListResponse,
  type Policy,
  type Resource,
  type ResourcesListResponse,
  type TestPermissionsRequest,
  type TestPermissionsResponse,
  type TypesListResponse,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Deployment Manager V2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-deploymentmanager-v2-openapi";
const SERVER_VERSION = "0.0.1";

const projectField = z.string().min(1).describe("The Google Cloud project ID for this request");
const deploymentField = z.string().min(1).describe("The name of the deployment");
const resourceField = z.string().min(1).describe("Name or id of the deployment resource for IAM calls");

const listFields = {
  filter: z
    .string()
    .optional()
    .describe("AIP-160 or regular-expression filter expression applied to the listed resources"),
  maxResults: z
    .number()
    .int()
    .min(0)
    .max(500)
    .optional()
    .describe("Maximum number of results per page (0-500, default 500)"),
  orderBy: z.string().optional().describe('Sort order, e.g. "creationTimestamp desc"'),
  pageToken: z.string().optional().describe("Token from a previous nextPageToken to fetch the next page"),
};

const mutationFields = {
  createPolicy: z
    .enum(["CREATE_OR_ACQUIRE", "ACQUIRE"])
    .optional()
    .describe("Policy used when creating new resources"),
  deletePolicy: z.enum(["DELETE", "ABANDON"]).optional().describe("Policy used when deleting resources"),
  preview: z
    .boolean()
    .optional()
    .describe("When true, creates or updates shell resources without instantiating them"),
};

const deploymentBody = z
  .object({
    name: z.string().optional().describe("Deployment name (RFC1035, 1-63 characters)"),
    description: z.string().optional().describe("User-provided description of the deployment"),
    fingerprint: z.string().optional().describe("Optimistic-locking fingerprint from a prior get() call"),
    labels: z
      .array(z.object({ key: z.string().optional(), value: z.string().optional() }).strict())
      .optional()
      .describe("One Platform label entries"),
    target: z
      .object({
        config: z.object({ content: z.string().optional() }).strict().optional(),
        imports: z
          .array(z.object({ name: z.string().optional(), content: z.string().optional() }).strict())
          .optional(),
      })
      .strict()
      .optional()
      .describe("Input-only target configuration (config file plus imported templates)"),
  })
  .strict();

const policyBody = z
  .object({
    policy: z
      .object({
        version: z.number().int().optional(),
        etag: z.string().optional(),
        bindings: z.array(z.record(z.unknown())).optional(),
        auditConfigs: z.array(z.record(z.unknown())).optional(),
      })
      .strict()
      .optional(),
    bindings: z.array(z.record(z.unknown())).optional().describe("Deprecated flattened bindings"),
    etag: z.string().optional().describe("Deprecated flattened etag"),
  })
  .strict();

const testPermissionsBody = z
  .object({
    permissions: z.array(z.string().min(1)).optional().describe("Permissions to check; wildcards are not allowed"),
  })
  .strict();

const fingerprintBody = z
  .object({ fingerprint: z.string().optional().describe("Optimistic-locking fingerprint of the deployment") })
  .strict();

const deploymentsListSchema = z.object({ project: projectField, ...listFields }).strict();
const deploymentsInsertSchema = z
  .object({ project: projectField, deployment: deploymentBody, ...mutationFields })
  .strict();
const deploymentsDeleteSchema = z
  .object({ project: projectField, deployment: deploymentField, deletePolicy: mutationFields.deletePolicy })
  .strict();
const deploymentsGetSchema = z.object({ project: projectField, deployment: deploymentField }).strict();
const deploymentsPatchSchema = z
  .object({ project: projectField, deployment: deploymentField, deploymentBody: deploymentBody, ...mutationFields })
  .strict();
const deploymentsUpdateSchema = deploymentsPatchSchema;
const cancelPreviewSchema = z
  .object({ project: projectField, deployment: deploymentField, body: fingerprintBody.optional() })
  .strict();
const stopSchema = cancelPreviewSchema;
const manifestsListSchema = z
  .object({ project: projectField, deployment: deploymentField, ...listFields })
  .strict();
const manifestsGetSchema = z
  .object({
    project: projectField,
    deployment: deploymentField,
    manifest: z.string().min(1).describe("The name of the manifest"),
  })
  .strict();
const resourcesListSchema = manifestsListSchema;
const resourcesGetSchema = z
  .object({
    project: projectField,
    deployment: deploymentField,
    resource: z.string().min(1).describe("The name of the resource"),
  })
  .strict();
const getIamPolicySchema = z
  .object({
    project: projectField,
    resource: resourceField,
    optionsRequestedPolicyVersion: z.number().int().optional().describe("Requested IAM Policy version"),
  })
  .strict();
const setIamPolicySchema = z
  .object({ project: projectField, resource: resourceField, body: policyBody })
  .strict();
const testIamPermissionsSchema = z
  .object({ project: projectField, resource: resourceField, body: testPermissionsBody })
  .strict();
const operationsListSchema = z.object({ project: projectField, ...listFields }).strict();
const operationsGetSchema = z
  .object({
    project: projectField,
    operation: z.string().min(1).describe("The name of the operation"),
  })
  .strict();
const typesListSchema = z.object({ project: projectField, ...listFields }).strict();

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

function listParams(input: {
  filter?: string;
  maxResults?: number;
  orderBy?: string;
  pageToken?: string;
}): ListParams {
  return {
    filter: input.filter,
    maxResults: input.maxResults,
    orderBy: input.orderBy,
    pageToken: input.pageToken,
  };
}

function mutationParams(input: {
  createPolicy?: "CREATE_OR_ACQUIRE" | "ACQUIRE";
  deletePolicy?: "DELETE" | "ABANDON";
  preview?: boolean;
}): MutationParams {
  return {
    createPolicy: input.createPolicy,
    deletePolicy: input.deletePolicy,
    preview: input.preview,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DeploymentManagerClient): readonly McpTool[] {
  return [
    {
      name: "deployments_list",
      description: "Lists all deployments for a given project (GET global/deployments).",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments",
      operationId: "deploymentmanager.deployments.list",
      inputSchema: deploymentsListSchema,
      handler: (input) =>
        run(deploymentsListSchema, input, async (p): Promise<DeploymentsListResponse> =>
          client.deploymentsList(p.project, listParams(p))
        ),
    },
    {
      name: "deployments_insert",
      description: "Creates a deployment and all of the resources described by the deployment manifest.",
      method: "POST",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments",
      operationId: "deploymentmanager.deployments.insert",
      inputSchema: deploymentsInsertSchema,
      handler: (input) =>
        run(deploymentsInsertSchema, input, async (p): Promise<Operation> =>
          client.deploymentsInsert(p.project, p.deployment as Deployment, mutationParams(p))
        ),
    },
    {
      name: "deployments_delete",
      description: "Deletes a deployment and all of the resources in the deployment.",
      method: "DELETE",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}",
      operationId: "deploymentmanager.deployments.delete",
      inputSchema: deploymentsDeleteSchema,
      handler: (input) =>
        run(deploymentsDeleteSchema, input, async (p): Promise<Operation> =>
          client.deploymentsDelete(p.project, p.deployment, { deletePolicy: p.deletePolicy })
        ),
    },
    {
      name: "deployments_get",
      description: "Gets information about a specific deployment.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}",
      operationId: "deploymentmanager.deployments.get",
      inputSchema: deploymentsGetSchema,
      handler: (input) =>
        run(deploymentsGetSchema, input, async (p): Promise<Deployment> =>
          client.deploymentsGet(p.project, p.deployment)
        ),
    },
    {
      name: "deployments_patch",
      description: "Patches a deployment and all of the resources described by the deployment manifest.",
      method: "PATCH",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}",
      operationId: "deploymentmanager.deployments.patch",
      inputSchema: deploymentsPatchSchema,
      handler: (input) =>
        run(deploymentsPatchSchema, input, async (p): Promise<Operation> =>
          client.deploymentsPatch(p.project, p.deployment, p.deploymentBody as Deployment, mutationParams(p))
        ),
    },
    {
      name: "deployments_update",
      description: "Updates a deployment and all of the resources described by the deployment manifest.",
      method: "PUT",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}",
      operationId: "deploymentmanager.deployments.update",
      inputSchema: deploymentsUpdateSchema,
      handler: (input) =>
        run(deploymentsUpdateSchema, input, async (p): Promise<Operation> =>
          client.deploymentsUpdate(p.project, p.deployment, p.deploymentBody as Deployment, mutationParams(p))
        ),
    },
    {
      name: "deployments_cancel_preview",
      description: "Cancels and removes the preview currently associated with the deployment.",
      method: "POST",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/cancelPreview",
      operationId: "deploymentmanager.deployments.cancelPreview",
      inputSchema: cancelPreviewSchema,
      handler: (input) =>
        run(cancelPreviewSchema, input, async (p): Promise<Operation> =>
          client.deploymentsCancelPreview(p.project, p.deployment, (p.body ?? {}) as DeploymentsCancelPreviewRequest)
        ),
    },
    {
      name: "deployments_stop",
      description: "Stops an ongoing operation without rolling back completed work.",
      method: "POST",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/stop",
      operationId: "deploymentmanager.deployments.stop",
      inputSchema: stopSchema,
      handler: (input) =>
        run(stopSchema, input, async (p): Promise<Operation> =>
          client.deploymentsStop(p.project, p.deployment, (p.body ?? {}) as DeploymentsStopRequest)
        ),
    },
    {
      name: "manifests_list",
      description: "Lists all manifests for a given deployment.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/manifests",
      operationId: "deploymentmanager.manifests.list",
      inputSchema: manifestsListSchema,
      handler: (input) =>
        run(manifestsListSchema, input, async (p): Promise<ManifestsListResponse> =>
          client.manifestsList(p.project, p.deployment, listParams(p))
        ),
    },
    {
      name: "manifests_get",
      description: "Gets information about a specific manifest.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/manifests/{manifest}",
      operationId: "deploymentmanager.manifests.get",
      inputSchema: manifestsGetSchema,
      handler: (input) =>
        run(manifestsGetSchema, input, async (p): Promise<Manifest> =>
          client.manifestsGet(p.project, p.deployment, p.manifest)
        ),
    },
    {
      name: "resources_list",
      description: "Lists all resources in a given deployment.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/resources",
      operationId: "deploymentmanager.resources.list",
      inputSchema: resourcesListSchema,
      handler: (input) =>
        run(resourcesListSchema, input, async (p): Promise<ResourcesListResponse> =>
          client.resourcesList(p.project, p.deployment, listParams(p))
        ),
    },
    {
      name: "resources_get",
      description: "Gets information about a single resource.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{deployment}/resources/{resource}",
      operationId: "deploymentmanager.resources.get",
      inputSchema: resourcesGetSchema,
      handler: (input) =>
        run(resourcesGetSchema, input, async (p): Promise<Resource> =>
          client.resourcesGet(p.project, p.deployment, p.resource)
        ),
    },
    {
      name: "deployments_get_iam_policy",
      description: "Gets the access control policy for a deployment resource.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{resource}/getIamPolicy",
      operationId: "deploymentmanager.deployments.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (p): Promise<Policy> =>
          client.deploymentsGetIamPolicy(p.project, p.resource, {
            optionsRequestedPolicyVersion: p.optionsRequestedPolicyVersion,
          })
        ),
    },
    {
      name: "deployments_set_iam_policy",
      description: "Sets the access control policy on the specified deployment resource, replacing any existing policy.",
      method: "POST",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{resource}/setIamPolicy",
      operationId: "deploymentmanager.deployments.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (p): Promise<Policy> =>
          client.deploymentsSetIamPolicy(p.project, p.resource, p.body as GlobalSetPolicyRequest)
        ),
    },
    {
      name: "deployments_test_iam_permissions",
      description: "Returns permissions that a caller has on the specified deployment resource.",
      method: "POST",
      path: "/deploymentmanager/v2/projects/{project}/global/deployments/{resource}/testIamPermissions",
      operationId: "deploymentmanager.deployments.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (p): Promise<TestPermissionsResponse> =>
          client.deploymentsTestIamPermissions(p.project, p.resource, p.body as TestPermissionsRequest)
        ),
    },
    {
      name: "operations_list",
      description: "Lists all operations for a project.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/operations",
      operationId: "deploymentmanager.operations.list",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (p): Promise<OperationsListResponse> =>
          client.operationsList(p.project, listParams(p))
        ),
    },
    {
      name: "operations_get",
      description: "Gets information about a specific operation.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/operations/{operation}",
      operationId: "deploymentmanager.operations.get",
      inputSchema: operationsGetSchema,
      handler: (input) =>
        run(operationsGetSchema, input, async (p): Promise<Operation> =>
          client.operationsGet(p.project, p.operation)
        ),
    },
    {
      name: "types_list",
      description: "Lists all resource types for Deployment Manager.",
      method: "GET",
      path: "/deploymentmanager/v2/projects/{project}/global/types",
      operationId: "deploymentmanager.types.list",
      inputSchema: typesListSchema,
      handler: (input) =>
        run(typesListSchema, input, async (p): Promise<TypesListResponse> =>
          client.typesList(p.project, listParams(p))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DeploymentManagerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DeploymentManagerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DeploymentManagerClient());

export type { ClientOptions };
