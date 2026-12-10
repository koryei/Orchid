import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Artifact API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-artifact-2019-09-30-swagger";
const SERVER_VERSION = "2019-09-30";

const ENDPOINTS_BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry])
);

function endpoint(operationId: string): EndpointSpec {
  const found = ENDPOINTS_BY_OPERATION.get(operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

const workspaceShape = {
  subscriptionId: z.string().min(1).describe("The Azure Subscription ID."),
  resourceGroupName: z.string().min(1).describe("The resource group holding the workspace."),
  workspaceName: z.string().min(1).describe("The name of the machine learning workspace."),
};

const containerShape = {
  ...workspaceShape,
  origin: z.string().min(1).describe("The origin of the Artifact, e.g. ExperimentRun or LocalUpload."),
  container: z.string().min(1).describe("The container grouping the Artifacts."),
};

const storedProcedureParameterSchema = z
  .object({
    name: z.string().optional(),
    type: z.enum(["String", "Int", "Decimal", "Guid", "Boolean", "Date"]).optional(),
    value: z.string().optional(),
  })
  .strict();

const dataPathSchema = z
  .object({
    dataStoreName: z.string().optional(),
    relativePath: z.string().optional(),
    sqlDataPath: z
      .object({
        sqlQuery: z.string().optional(),
        sqlStoredProcedureName: z.string().optional(),
        sqlStoredProcedureParams: z.array(storedProcedureParameterSchema).optional(),
        sqlTableName: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const artifactSchema = z
  .object({
    artifactId: z.string().optional(),
    container: z.string().min(1),
    createdTime: z.string().optional(),
    dataPath: dataPathSchema.optional(),
    etag: z.string().optional(),
    origin: z.string().min(1),
    path: z.string().min(1),
  })
  .strict();

const artifactPathSchema = z.object({ path: z.string().min(1) }).strict();

const artifactIdListShape = { artifactIds: z.array(z.string().min(1)).min(1) };

const containerSasSchema = z
  .object({
    artifactPrefix: z.string().optional(),
    containerSas: z.string().min(1),
    containerUri: z.string().min(1),
    prefix: z.string().optional(),
  })
  .strict();

const workspaceWithIdsSchema = z.object({ ...workspaceShape, ...artifactIdListShape }).strict();

const workspaceWithArtifactSchema = z.object({ ...workspaceShape, artifact: artifactSchema }).strict();

const containerWithPathSchema = z
  .object({ ...containerShape, path: z.string().optional() })
  .strict();

const containerWithRequiredPathSchema = z
  .object({ ...containerShape, path: z.string().min(1) })
  .strict();

const containerWithTokenSchema = z
  .object({ ...containerShape, path: z.string().optional(), continuationToken: z.string().optional() })
  .strict();

const containerWithHardDeleteSchema = z
  .object({ ...containerShape, hardDelete: z.boolean().optional() })
  .strict();

const containerWithPathAndHardDeleteSchema = z
  .object({ ...containerShape, path: z.string().optional(), hardDelete: z.boolean().optional() })
  .strict();

const containerWithSasSchema = z
  .object({ ...containerShape, containerSas: containerSasSchema })
  .strict();

const containerWithPathsSchema = z
  .object({ ...containerShape, paths: z.array(artifactPathSchema).min(1) })
  .strict();

const containerWithPathsAndHardDeleteSchema = z
  .object({ ...containerShape, paths: z.array(artifactPathSchema).min(1), hardDelete: z.boolean().optional() })
  .strict();

const uploadSchema = z
  .object({
    ...containerShape,
    content: z.string().describe("Raw content to upload (UTF-8 encoded)."),
    path: z.string().optional(),
    index: z.number().int().optional(),
    append: z.boolean().optional(),
    allowOverwrite: z.boolean().optional(),
  })
  .strict();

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

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "artifacts_batch_get_by_id",
      description: "Get Batch Artifacts by the specific Ids (POST /artifacts/batch/metadata).",
      ...endpoint("Artifacts_BatchGetById"),
      inputSchema: workspaceWithIdsSchema,
      handler: (input) =>
        run(workspaceWithIdsSchema, input, (parsed) =>
          client.batchGetById({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            artifactIds: parsed.artifactIds,
          })
        ),
    },
    {
      name: "artifacts_create",
      description: "Create an Artifact (POST /artifacts/metadata).",
      ...endpoint("Artifacts_Create"),
      inputSchema: workspaceWithArtifactSchema,
      handler: (input) =>
        run(workspaceWithArtifactSchema, input, (parsed) =>
          client.create({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            artifact: parsed.artifact,
          })
        ),
    },
    {
      name: "artifacts_register",
      description: "Create an Artifact for an existing dataPath (POST /artifacts/register).",
      ...endpoint("Artifacts_Register"),
      inputSchema: workspaceWithArtifactSchema,
      handler: (input) =>
        run(workspaceWithArtifactSchema, input, (parsed) =>
          client.register({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            artifact: parsed.artifact,
          })
        ),
    },
    {
      name: "artifacts_batch_get_storage_by_id",
      description: "Get Batch Artifacts storage by specific Ids (POST /artifacts/storageuri/batch/metadata).",
      ...endpoint("Artifacts_BatchGetStorageById"),
      inputSchema: workspaceWithIdsSchema,
      handler: (input) =>
        run(workspaceWithIdsSchema, input, (parsed) =>
          client.batchGetStorageById({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            artifactIds: parsed.artifactIds,
          })
        ),
    },
    {
      name: "artifacts_list_in_container",
      description: "Get Artifacts metadata in a specific container or path (GET /artifacts/{origin}/{container}).",
      ...endpoint("Artifacts_ListInContainer"),
      inputSchema: containerWithTokenSchema,
      handler: (input) =>
        run(containerWithTokenSchema, input, (parsed) =>
          client.listInContainer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
            continuationToken: parsed.continuationToken,
          })
        ),
    },
    {
      name: "artifacts_delete_metadata_in_container",
      description: "Delete Artifact Metadata in a specific container (DELETE /artifacts/{origin}/{container}/batch).",
      ...endpoint("Artifacts_DeleteMetaDataInContainer"),
      inputSchema: containerWithHardDeleteSchema,
      handler: (input) =>
        run(containerWithHardDeleteSchema, input, (parsed) =>
          client.deleteMetaDataInContainer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            hardDelete: parsed.hardDelete,
          })
        ),
    },
    {
      name: "artifacts_batch_ingest_from_sas",
      description: "Ingest Batch Artifacts using a shared access signature (POST /artifacts/{origin}/{container}/batch/ingest/containersas).",
      ...endpoint("Artifacts_BatchIngestFromSas"),
      inputSchema: containerWithSasSchema,
      handler: (input) =>
        run(containerWithSasSchema, input, (parsed) =>
          client.batchIngestFromSas({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            containerSas: parsed.containerSas,
          })
        ),
    },
    {
      name: "artifacts_batch_create_empty_artifacts",
      description: "Create a Batch of empty Artifacts from the supplied paths (POST /artifacts/{origin}/{container}/batch/metadata).",
      ...endpoint("Artifacts_BatchCreateEmptyArtifacts"),
      inputSchema: containerWithPathsSchema,
      handler: (input) =>
        run(containerWithPathsSchema, input, (parsed) =>
          client.batchCreateEmptyArtifacts({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            paths: parsed.paths,
          })
        ),
    },
    {
      name: "artifacts_delete_batch_metadata",
      description: "Delete a Batch of Artifact Metadata (POST /artifacts/{origin}/{container}/batch/metadata:delete).",
      ...endpoint("Artifacts_DeleteBatchMetaData"),
      inputSchema: containerWithPathsAndHardDeleteSchema,
      handler: (input) =>
        run(containerWithPathsAndHardDeleteSchema, input, (parsed) =>
          client.deleteBatchMetaData({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            paths: parsed.paths,
            hardDelete: parsed.hardDelete,
          })
        ),
    },
    {
      name: "artifacts_download",
      description: "Get Artifact content of a specific Id, returned as base64 (GET /artifacts/{origin}/{container}/content).",
      ...endpoint("Artifacts_Download"),
      inputSchema: containerWithPathSchema,
      handler: (input) =>
        run(containerWithPathSchema, input, async (parsed) => {
          const buffer = await client.download({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
          });
          return { byteLength: buffer.byteLength, base64: toBase64(buffer) };
        }),
    },
    {
      name: "artifacts_upload",
      description: "Upload content to an Artifact (POST /artifacts/{origin}/{container}/content).",
      ...endpoint("Artifacts_Upload"),
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, (parsed) =>
          client.upload({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            content: new TextEncoder().encode(parsed.content),
            path: parsed.path,
            index: parsed.index,
            append: parsed.append,
            allowOverwrite: parsed.allowOverwrite,
          })
        ),
    },
    {
      name: "artifacts_get_content_information",
      description: "Get content information of an Artifact (GET /artifacts/{origin}/{container}/contentinfo).",
      ...endpoint("Artifacts_GetContentInformation"),
      inputSchema: containerWithPathSchema,
      handler: (input) =>
        run(containerWithPathSchema, input, (parsed) =>
          client.getContentInformation({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
          })
        ),
    },
    {
      name: "artifacts_get_storage_content_information",
      description: "Get storage content information of an Artifact (GET /artifacts/{origin}/{container}/contentinfo/storageuri).",
      ...endpoint("Artifacts_GetStorageContentInformation"),
      inputSchema: containerWithPathSchema,
      handler: (input) =>
        run(containerWithPathSchema, input, (parsed) =>
          client.getStorageContentInformation({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
          })
        ),
    },
    {
      name: "artifacts_delete_metadata",
      description: "Delete an Artifact Metadata (DELETE /artifacts/{origin}/{container}/metadata).",
      ...endpoint("Artifacts_DeleteMetaData"),
      inputSchema: containerWithPathAndHardDeleteSchema,
      handler: (input) =>
        run(containerWithPathAndHardDeleteSchema, input, (parsed) =>
          client.deleteMetaData({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
            hardDelete: parsed.hardDelete,
          })
        ),
    },
    {
      name: "artifacts_get",
      description: "Get Artifact metadata for a specific Id (GET /artifacts/{origin}/{container}/metadata).",
      ...endpoint("Artifacts_Get"),
      inputSchema: containerWithRequiredPathSchema,
      handler: (input) =>
        run(containerWithRequiredPathSchema, input, (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
          })
        ),
    },
    {
      name: "artifacts_list_sas_by_prefix",
      description: "Get shared access signature for an Artifact in a specific path (GET /artifacts/{origin}/{container}/prefix/contentinfo).",
      ...endpoint("Artifacts_ListSasByPrefix"),
      inputSchema: containerWithTokenSchema,
      handler: (input) =>
        run(containerWithTokenSchema, input, (parsed) =>
          client.listSasByPrefix({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
            continuationToken: parsed.continuationToken,
          })
        ),
    },
    {
      name: "artifacts_list_storage_uri_by_prefix",
      description: "Get storage Uri for Artifacts in a specific path (GET /artifacts/{origin}/{container}/prefix/contentinfo/storageuri).",
      ...endpoint("Artifacts_ListStorageUriByPrefix"),
      inputSchema: containerWithTokenSchema,
      handler: (input) =>
        run(containerWithTokenSchema, input, (parsed) =>
          client.listStorageUriByPrefix({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
            continuationToken: parsed.continuationToken,
          })
        ),
    },
    {
      name: "artifacts_get_sas",
      description: "Get writable shared access signature for a specific Artifact (GET /artifacts/{origin}/{container}/write).",
      ...endpoint("Artifacts_GetSas"),
      inputSchema: containerWithPathSchema,
      handler: (input) =>
        run(containerWithPathSchema, input, (parsed) =>
          client.getSas({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            origin: parsed.origin,
            container: parsed.container,
            path: parsed.path,
          })
        ),
    },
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
