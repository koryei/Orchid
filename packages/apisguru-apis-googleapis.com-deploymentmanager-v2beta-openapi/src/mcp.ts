/**
 * Semantic MCP server for the Google Cloud Deployment Manager v2beta API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link DeploymentManagerClient}.
 */
import { z } from "zod";
import {
  DeploymentManagerClient,
  type ClientConfig,
  type CreatePolicy,
  type DeletePolicy,
  type Json,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

const project = z.string().min(1).describe("The Google Cloud project ID for this request.");
const resourceName = z.string().min(1).describe("The name of the resource for this request.");

const listShape = {
  filter: z.string().optional().describe("Filter expression selecting which resources are listed."),
  maxResults: z.number().int().nonnegative().optional().describe("Maximum results per page (0 to 500)."),
  orderBy: z.string().optional().describe("Sort order, e.g. 'creationTimestamp desc'."),
  pageToken: z.string().optional().describe("Page token returned by a previous list request."),
  fields: z.string().optional().describe("Selector for which fields to include in a partial response."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
};

const createPolicy = z
  .enum(["CREATE_OR_ACQUIRE", "ACQUIRE", "CREATE"])
  .optional()
  .describe("Policy to use for creating new resources.");

const deletePolicy = z
  .enum(["DELETE", "ABANDON"])
  .optional()
  .describe("Policy to use for deleting resources.");

const preview = z
  .boolean()
  .optional()
  .describe("When true, only previews changes instead of applying them.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DeploymentManagerClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ListInput {
  readonly filter?: string;
  readonly maxResults?: number;
  readonly orderBy?: string;
  readonly pageToken?: string;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface ProjectInput {
  readonly project: string;
}

interface ProjectListInput extends ProjectInput, ListInput {}

interface NamedListInput extends ProjectListInput {
  readonly name: string;
}

interface NamedInput extends ProjectInput {
  readonly name: string;
}

interface InsertInput extends ProjectInput {
  readonly body?: Json;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface DeploymentInsertInput extends InsertInput {
  readonly createPolicy?: CreatePolicy;
  readonly preview?: boolean;
}

interface DeploymentPatchInput extends DeploymentInsertInput {
  readonly deletePolicy?: DeletePolicy;
}

interface DeploymentActionInput extends NamedInput {
  readonly body?: Json;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface IamPolicyInput extends NamedInput {
  readonly optionsRequestedPolicyVersion?: number;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface IamBodyInput extends NamedInput {
  readonly body?: Json;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface ProjectBodyInput extends ProjectInput {
  readonly body?: Json;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

interface ManifestListInput extends ProjectListInput {
  readonly name: string;
}

interface ManifestGetInput extends ManifestListInput {
  readonly manifest: string;
}

interface ResourceGetInput extends ManifestListInput {
  readonly resource: string;
}

interface TypeGetInput extends NamedListInput {
  readonly type: string;
}

const base = "/deploymentmanager/v2beta/projects/{project}/global";

const listFields = {
  fields: z.string().optional().describe("Selector for which fields to include in a partial response."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
};

const projectListSchema = z.object({ project, ...listShape }).strict();
const projectBodySchema = z.object({ project, body: jsonSchema.optional(), ...listFields }).strict();
const namedSchema = z.object({ project, name: resourceName }).strict();
const namedListSchema = z.object({ project, name: resourceName, ...listShape }).strict();
const namedBodySchema = z.object({ project, name: resourceName, body: jsonSchema.optional(), ...listFields }).strict();

export const MCP_TOOLS: readonly McpTool[] = [
  // --- compositeTypes -----------------------------------------------------
  defineTool({
    name: "deploymentmanager_compositeTypes_list",
    description: "Lists all composite types for Deployment Manager.",
    method: "GET",
    path: `${base}/compositeTypes`,
    operationId: "deploymentmanager.compositeTypes.list",
    inputSchema: projectListSchema,
    handler: (input: ProjectListInput, { client }) => client.compositeTypesList(input.project, input),
  }),
  defineTool({
    name: "deploymentmanager_compositeTypes_insert",
    description: "Creates a composite type.",
    method: "POST",
    path: `${base}/compositeTypes`,
    operationId: "deploymentmanager.compositeTypes.insert",
    inputSchema: projectBodySchema,
    handler: (input: ProjectBodyInput, { client }) => client.compositeTypesInsert(input.project, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_compositeTypes_delete",
    description: "Deletes a composite type.",
    method: "DELETE",
    path: `${base}/compositeTypes/{compositeType}`,
    operationId: "deploymentmanager.compositeTypes.delete",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.compositeTypesDelete(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_compositeTypes_get",
    description: "Gets information about a specific composite type.",
    method: "GET",
    path: `${base}/compositeTypes/{compositeType}`,
    operationId: "deploymentmanager.compositeTypes.get",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.compositeTypesGet(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_compositeTypes_patch",
    description: "Patches a composite type.",
    method: "PATCH",
    path: `${base}/compositeTypes/{compositeType}`,
    operationId: "deploymentmanager.compositeTypes.patch",
    inputSchema: namedBodySchema,
    handler: (input: NamedListInput & { body?: Json }, { client }) =>
      client.compositeTypesPatch(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_compositeTypes_update",
    description: "Updates a composite type.",
    method: "PUT",
    path: `${base}/compositeTypes/{compositeType}`,
    operationId: "deploymentmanager.compositeTypes.update",
    inputSchema: namedBodySchema,
    handler: (input: NamedListInput & { body?: Json }, { client }) =>
      client.compositeTypesUpdate(input.project, input.name, input.body, input),
  }),

  // --- deployments --------------------------------------------------------
  defineTool({
    name: "deploymentmanager_deployments_list",
    description: "Lists all deployments for a given project.",
    method: "GET",
    path: `${base}/deployments`,
    operationId: "deploymentmanager.deployments.list",
    inputSchema: projectListSchema,
    handler: (input: ProjectListInput, { client }) => client.deploymentsList(input.project, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_insert",
    description: "Creates a deployment and all of the resources described by the deployment manifest.",
    method: "POST",
    path: `${base}/deployments`,
    operationId: "deploymentmanager.deployments.insert",
    inputSchema: z
      .object({ project, body: jsonSchema.optional(), createPolicy, preview, ...listFields })
      .strict(),
    handler: (input: DeploymentInsertInput, { client }) =>
      client.deploymentsInsert(input.project, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_delete",
    description: "Deletes a deployment and all of the resources in the deployment.",
    method: "DELETE",
    path: `${base}/deployments/{deployment}`,
    operationId: "deploymentmanager.deployments.delete",
    inputSchema: z.object({ project, name: resourceName, deletePolicy, ...listFields }).strict(),
    handler: (input: NamedListInput & { deletePolicy?: DeletePolicy }, { client }) =>
      client.deploymentsDelete(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_get",
    description: "Gets information about a specific deployment.",
    method: "GET",
    path: `${base}/deployments/{deployment}`,
    operationId: "deploymentmanager.deployments.get",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.deploymentsGet(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_patch",
    description: "Patches a deployment and all of the resources described by the deployment manifest.",
    method: "PATCH",
    path: `${base}/deployments/{deployment}`,
    operationId: "deploymentmanager.deployments.patch",
    inputSchema: z
      .object({ project, name: resourceName, body: jsonSchema.optional(), createPolicy, deletePolicy, preview, ...listFields })
      .strict(),
    handler: (input: DeploymentPatchInput & { name: string }, { client }) =>
      client.deploymentsPatch(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_update",
    description: "Updates a deployment and all of the resources described by the deployment manifest.",
    method: "PUT",
    path: `${base}/deployments/{deployment}`,
    operationId: "deploymentmanager.deployments.update",
    inputSchema: z
      .object({ project, name: resourceName, body: jsonSchema.optional(), createPolicy, deletePolicy, preview, ...listFields })
      .strict(),
    handler: (input: DeploymentPatchInput & { name: string }, { client }) =>
      client.deploymentsUpdate(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_cancelPreview",
    description: "Cancels and removes the preview currently associated with the deployment.",
    method: "POST",
    path: `${base}/deployments/{deployment}/cancelPreview`,
    operationId: "deploymentmanager.deployments.cancelPreview",
    inputSchema: namedBodySchema,
    handler: (input: DeploymentActionInput, { client }) =>
      client.deploymentsCancelPreview(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_stop",
    description: "Stops an ongoing operation without rolling back completed work.",
    method: "POST",
    path: `${base}/deployments/{deployment}/stop`,
    operationId: "deploymentmanager.deployments.stop",
    inputSchema: namedBodySchema,
    handler: (input: DeploymentActionInput, { client }) =>
      client.deploymentsStop(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_getIamPolicy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: `${base}/deployments/{resource}/getIamPolicy`,
    operationId: "deploymentmanager.deployments.getIamPolicy",
    inputSchema: z
      .object({
        project,
        name: resourceName,
        optionsRequestedPolicyVersion: z.number().int().optional().describe("Requested IAM Policy version."),
        ...listFields,
      })
      .strict(),
    handler: (input: IamPolicyInput, { client }) =>
      client.deploymentsGetIamPolicy(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_setIamPolicy",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: `${base}/deployments/{resource}/setIamPolicy`,
    operationId: "deploymentmanager.deployments.setIamPolicy",
    inputSchema: namedBodySchema,
    handler: (input: IamBodyInput, { client }) =>
      client.deploymentsSetIamPolicy(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_deployments_testIamPermissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: `${base}/deployments/{resource}/testIamPermissions`,
    operationId: "deploymentmanager.deployments.testIamPermissions",
    inputSchema: namedBodySchema,
    handler: (input: IamBodyInput, { client }) =>
      client.deploymentsTestIamPermissions(input.project, input.name, input.body, input),
  }),

  // --- manifests ----------------------------------------------------------
  defineTool({
    name: "deploymentmanager_manifests_list",
    description: "Lists all manifests for a given deployment.",
    method: "GET",
    path: `${base}/deployments/{deployment}/manifests`,
    operationId: "deploymentmanager.manifests.list",
    inputSchema: namedListSchema,
    handler: (input: ManifestListInput, { client }) => client.manifestsList(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_manifests_get",
    description: "Gets information about a specific manifest.",
    method: "GET",
    path: `${base}/deployments/{deployment}/manifests/{manifest}`,
    operationId: "deploymentmanager.manifests.get",
    inputSchema: z.object({ project, name: resourceName, manifest: resourceName, ...listShape }).strict(),
    handler: (input: ManifestGetInput, { client }) =>
      client.manifestsGet(input.project, input.name, input.manifest, input),
  }),

  // --- resources ----------------------------------------------------------
  defineTool({
    name: "deploymentmanager_resources_list",
    description: "Lists all resources in a given deployment.",
    method: "GET",
    path: `${base}/deployments/{deployment}/resources`,
    operationId: "deploymentmanager.resources.list",
    inputSchema: namedListSchema,
    handler: (input: ManifestListInput, { client }) => client.resourcesList(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_resources_get",
    description: "Gets information about a single resource.",
    method: "GET",
    path: `${base}/deployments/{deployment}/resources/{resource}`,
    operationId: "deploymentmanager.resources.get",
    inputSchema: z.object({ project, name: resourceName, resource: resourceName, ...listShape }).strict(),
    handler: (input: ResourceGetInput, { client }) =>
      client.resourcesGet(input.project, input.name, input.resource, input),
  }),

  // --- operations ---------------------------------------------------------
  defineTool({
    name: "deploymentmanager_operations_list",
    description: "Lists all operations for a project.",
    method: "GET",
    path: `${base}/operations`,
    operationId: "deploymentmanager.operations.list",
    inputSchema: projectListSchema,
    handler: (input: ProjectListInput, { client }) => client.operationsList(input.project, input),
  }),
  defineTool({
    name: "deploymentmanager_operations_get",
    description: "Gets information about a specific operation.",
    method: "GET",
    path: `${base}/operations/{operation}`,
    operationId: "deploymentmanager.operations.get",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.operationsGet(input.project, input.name, input),
  }),

  // --- typeProviders ------------------------------------------------------
  defineTool({
    name: "deploymentmanager_typeProviders_list",
    description: "Lists all resource type providers for Deployment Manager.",
    method: "GET",
    path: `${base}/typeProviders`,
    operationId: "deploymentmanager.typeProviders.list",
    inputSchema: projectListSchema,
    handler: (input: ProjectListInput, { client }) => client.typeProvidersList(input.project, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_insert",
    description: "Creates a type provider.",
    method: "POST",
    path: `${base}/typeProviders`,
    operationId: "deploymentmanager.typeProviders.insert",
    inputSchema: projectBodySchema,
    handler: (input: ProjectBodyInput, { client }) => client.typeProvidersInsert(input.project, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_delete",
    description: "Deletes a type provider.",
    method: "DELETE",
    path: `${base}/typeProviders/{typeProvider}`,
    operationId: "deploymentmanager.typeProviders.delete",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.typeProvidersDelete(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_get",
    description: "Gets information about a specific type provider.",
    method: "GET",
    path: `${base}/typeProviders/{typeProvider}`,
    operationId: "deploymentmanager.typeProviders.get",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.typeProvidersGet(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_patch",
    description: "Patches a type provider.",
    method: "PATCH",
    path: `${base}/typeProviders/{typeProvider}`,
    operationId: "deploymentmanager.typeProviders.patch",
    inputSchema: namedBodySchema,
    handler: (input: NamedListInput & { body?: Json }, { client }) =>
      client.typeProvidersPatch(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_update",
    description: "Updates a type provider.",
    method: "PUT",
    path: `${base}/typeProviders/{typeProvider}`,
    operationId: "deploymentmanager.typeProviders.update",
    inputSchema: namedBodySchema,
    handler: (input: NamedListInput & { body?: Json }, { client }) =>
      client.typeProvidersUpdate(input.project, input.name, input.body, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_listTypes",
    description: "Lists all the type info for a TypeProvider.",
    method: "GET",
    path: `${base}/typeProviders/{typeProvider}/types`,
    operationId: "deploymentmanager.typeProviders.listTypes",
    inputSchema: namedListSchema,
    handler: (input: NamedListInput, { client }) => client.typeProvidersListTypes(input.project, input.name, input),
  }),
  defineTool({
    name: "deploymentmanager_typeProviders_getType",
    description: "Gets a type info for a type provided by a TypeProvider.",
    method: "GET",
    path: `${base}/typeProviders/{typeProvider}/types/{type}`,
    operationId: "deploymentmanager.typeProviders.getType",
    inputSchema: z.object({ project, name: resourceName, type: resourceName, ...listShape }).strict(),
    handler: (input: TypeGetInput, { client }) =>
      client.typeProvidersGetType(input.project, input.name, input.type, input),
  }),

  // --- types --------------------------------------------------------------
  defineTool({
    name: "deploymentmanager_types_list",
    description: "Lists all resource types for Deployment Manager.",
    method: "GET",
    path: `${base}/types`,
    operationId: "deploymentmanager.types.list",
    inputSchema: projectListSchema,
    handler: (input: ProjectListInput, { client }) => client.typesList(input.project, input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new DeploymentManagerClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
