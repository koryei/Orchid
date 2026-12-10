import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Artifact,
  type ArtifactContainerSas,
  type ArtifactContentInformation,
  type ArtifactIdList,
  type ArtifactPathList,
  type BatchArtifactContentInformationResult,
  type ClientOptions,
  type PaginatedArtifactContentInformationList,
  type PaginatedArtifactList,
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

/** Semantic MCP server exposing every operation of the Azure Machine Learning Artifact API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-artifact-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const ROOT =
  "/artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts";
const ITEM = `${ROOT}/{origin}/{container}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure Subscription ID (a UUID).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The Name of the resource group in which the workspace is located.");

const workspaceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .describe("The name of the machine learning workspace.");

const originSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The origin of the Artifact, e.g. ExperimentRun, LocalUpload, WebUpload, Dataset or Unknown.");

const containerSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The container name grouping related Artifacts.");

const artifactPathSchema = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !value.includes(".."), { message: "path must not contain traversal segments" })
  .describe("The path to the Artifact in a container.");

const optionalPathSchema = artifactPathSchema.optional();
const continuationTokenSchema = z.string().min(1).optional().describe("The continuation token for paging.");
const hardDeleteSchema = z
  .boolean()
  .optional()
  .describe("When true the delete cannot be reverted at a later time.");

const workspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
  })
  .strict();

const artifactSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    origin: originSchema,
    container: containerSchema,
  })
  .strict();

const artifactWithOptionalPathSchema = artifactSchema
  .extend({
    path: optionalPathSchema,
    continuationToken: continuationTokenSchema,
  })
  .strict();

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

const artifactBodySchema = z
  .object({
    artifactId: z.string().optional(),
    container: containerSchema.optional(),
    createdTime: z.string().optional(),
    dataPath: dataPathSchema.optional(),
    etag: z.string().optional(),
    origin: originSchema.optional(),
    path: artifactPathSchema.optional(),
  })
  .strict();

const artifactIdListSchema = z
  .object({
    artifactIds: z.array(z.string().min(1)).min(1).describe("List of Artifact Ids."),
  })
  .strict();

const artifactPathListSchema = z
  .object({
    paths: z.array(z.object({ path: artifactPathSchema }).strict()).min(1).describe("List of Artifact Paths."),
  })
  .strict();

const containerSasSchema = z
  .object({
    artifactPrefix: z.string().optional(),
    containerSas: z.string().min(1).describe("The shared access signature of the Container."),
    containerUri: z.string().min(1).url().describe("The URI of the Container."),
    prefix: z.string().optional(),
  })
  .strict();

const createArtifactSchema = workspaceSchema
  .extend({ artifact: artifactBodySchema })
  .strict();

const batchByIdsSchema = workspaceSchema
  .extend({ artifactIds: artifactIdListSchema })
  .strict();

const batchByPathsSchema = artifactSchema
  .extend({ paths: artifactPathListSchema })
  .strict();

const batchDeleteSchema = batchByPathsSchema.extend({ hardDelete: hardDeleteSchema }).strict();

const ingestSasSchema = artifactSchema.extend({ containerSas: containerSasSchema }).strict();

const uploadSchema = artifactSchema
  .extend({
    content: z.string().min(1).describe("The content to upload."),
    path: optionalPathSchema,
    index: z.number().int().optional().describe("The index of the content chunk."),
    append: z.boolean().optional().describe("Append the content instead of replacing it."),
    allowOverwrite: z
      .boolean()
      .optional()
      .describe("Allow overwriting existing Artifact content."),
  })
  .strict();

const getArtifactSchema = artifactSchema
  .extend({ path: artifactPathSchema })
  .strict();

const deleteMetadataSchema = artifactSchema
  .extend({ path: optionalPathSchema, hardDelete: hardDeleteSchema })
  .strict();

const deleteInContainerSchema = artifactSchema.extend({ hardDelete: hardDeleteSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "artifacts_batch_get_by_id",
      description: "Get batch Artifacts by the specific Ids.",
      method: "POST",
      path: `${ROOT}/batch/metadata`,
      operationId: "Artifacts_BatchGetById",
      inputSchema: batchByIdsSchema,
      handler: (input) =>
        run(batchByIdsSchema, input, (parsed): Promise<BatchArtifactContentInformationResult> => {
          const body: ArtifactIdList = parsed.artifactIds;
          return client.batchGetById(parsed, body);
        }),
    },
    {
      name: "artifacts_create",
      description: "Create an Artifact.",
      method: "POST",
      path: `${ROOT}/metadata`,
      operationId: "Artifacts_Create",
      inputSchema: createArtifactSchema,
      handler: (input) =>
        run(createArtifactSchema, input, (parsed): Promise<Artifact> => {
          const body: Artifact = parsed.artifact;
          return client.createArtifact(parsed, body);
        }),
    },
    {
      name: "artifacts_register",
      description: "Create an Artifact for an existing dataPath.",
      method: "POST",
      path: `${ROOT}/register`,
      operationId: "Artifacts_Register",
      inputSchema: createArtifactSchema,
      handler: (input) =>
        run(createArtifactSchema, input, (parsed): Promise<Artifact> => {
          const body: Artifact = parsed.artifact;
          return client.registerArtifact(parsed, body);
        }),
    },
    {
      name: "artifacts_batch_get_storage_by_id",
      description: "Get batch Artifacts storage by the specific Ids.",
      method: "POST",
      path: `${ROOT}/storageuri/batch/metadata`,
      operationId: "Artifacts_BatchGetStorageById",
      inputSchema: batchByIdsSchema,
      handler: (input) =>
        run(batchByIdsSchema, input, (parsed): Promise<BatchArtifactContentInformationResult> => {
          const body: ArtifactIdList = parsed.artifactIds;
          return client.batchGetStorageById(parsed, body);
        }),
    },
    {
      name: "artifacts_list_in_container",
      description: "Get Artifacts metadata in a specific container or path.",
      method: "GET",
      path: ITEM,
      operationId: "Artifacts_ListInContainer",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<PaginatedArtifactList> =>
          client.listInContainer(parsed, { path: parsed.path, continuationToken: parsed.continuationToken })
        ),
    },
    {
      name: "artifacts_delete_metadata_in_container",
      description: "Delete Artifact Metadata in a specific container.",
      method: "DELETE",
      path: `${ITEM}/batch`,
      operationId: "Artifacts_DeleteMetaDataInContainer",
      inputSchema: deleteInContainerSchema,
      handler: (input) =>
        run(deleteInContainerSchema, input, async (parsed): Promise<null> => {
          await client.deleteMetadataInContainer(parsed, { hardDelete: parsed.hardDelete });
          return null;
        }),
    },
    {
      name: "artifacts_batch_ingest_from_sas",
      description: "Ingest batch Artifacts using a container shared access signature.",
      method: "POST",
      path: `${ITEM}/batch/ingest/containersas`,
      operationId: "Artifacts_BatchIngestFromSas",
      inputSchema: ingestSasSchema,
      handler: (input) =>
        run(ingestSasSchema, input, (parsed): Promise<PaginatedArtifactList> => {
          const body: ArtifactContainerSas = parsed.containerSas;
          return client.batchIngestFromSas(parsed, body);
        }),
    },
    {
      name: "artifacts_batch_create_empty_artifacts",
      description: "Create a batch of empty Artifacts from the supplied paths.",
      method: "POST",
      path: `${ITEM}/batch/metadata`,
      operationId: "Artifacts_BatchCreateEmptyArtifacts",
      inputSchema: batchByPathsSchema,
      handler: (input) =>
        run(batchByPathsSchema, input, (parsed): Promise<BatchArtifactContentInformationResult> => {
          const body: ArtifactPathList = parsed.paths;
          return client.batchCreateEmptyArtifacts(parsed, body);
        }),
    },
    {
      name: "artifacts_delete_batch_metadata",
      description: "Delete a batch of Artifact Metadata.",
      method: "POST",
      path: `${ITEM}/batch/metadata:delete`,
      operationId: "Artifacts_DeleteBatchMetaData",
      inputSchema: batchDeleteSchema,
      handler: (input) =>
        run(batchDeleteSchema, input, async (parsed): Promise<null> => {
          const body: ArtifactPathList = parsed.paths;
          await client.deleteBatchMetadata(parsed, body, { hardDelete: parsed.hardDelete });
          return null;
        }),
    },
    {
      name: "artifacts_download",
      description: "Get Artifact content of a specific Id as UTF-8 text.",
      method: "GET",
      path: `${ITEM}/content`,
      operationId: "Artifacts_Download",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, async (parsed): Promise<string> => {
          const bytes = await client.download(parsed, { path: parsed.path });
          return new TextDecoder().decode(bytes);
        }),
    },
    {
      name: "artifacts_upload",
      description: "Upload content to an Artifact.",
      method: "POST",
      path: `${ITEM}/content`,
      operationId: "Artifacts_Upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, (parsed): Promise<Artifact> =>
          client.upload(
            parsed,
            parsed.content,
            { path: parsed.path, index: parsed.index, append: parsed.append, allowOverwrite: parsed.allowOverwrite }
          )
        ),
    },
    {
      name: "artifacts_get_content_information",
      description: "Get content information of an Artifact.",
      method: "GET",
      path: `${ITEM}/contentinfo`,
      operationId: "Artifacts_GetContentInformation",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<ArtifactContentInformation> =>
          client.getContentInformation(parsed, { path: parsed.path })
        ),
    },
    {
      name: "artifacts_get_storage_content_information",
      description: "Get storage content information of an Artifact.",
      method: "GET",
      path: `${ITEM}/contentinfo/storageuri`,
      operationId: "Artifacts_GetStorageContentInformation",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<ArtifactContentInformation> =>
          client.getStorageContentInformation(parsed, { path: parsed.path })
        ),
    },
    {
      name: "artifacts_delete_metadata",
      description: "Delete an Artifact Metadata entry.",
      method: "DELETE",
      path: `${ITEM}/metadata`,
      operationId: "Artifacts_DeleteMetaData",
      inputSchema: deleteMetadataSchema,
      handler: (input) =>
        run(deleteMetadataSchema, input, async (parsed): Promise<null> => {
          await client.deleteMetadata(parsed, { path: parsed.path, hardDelete: parsed.hardDelete });
          return null;
        }),
    },
    {
      name: "artifacts_get",
      description: "Get Artifact metadata for a specific Id.",
      method: "GET",
      path: `${ITEM}/metadata`,
      operationId: "Artifacts_Get",
      inputSchema: getArtifactSchema,
      handler: (input) =>
        run(getArtifactSchema, input, (parsed): Promise<Artifact> =>
          client.getArtifact(parsed, { path: parsed.path })
        ),
    },
    {
      name: "artifacts_list_sas_by_prefix",
      description: "Get shared access signatures for Artifacts under a specific path prefix.",
      method: "GET",
      path: `${ITEM}/prefix/contentinfo`,
      operationId: "Artifacts_ListSasByPrefix",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<PaginatedArtifactContentInformationList> =>
          client.listSasByPrefix(parsed, { path: parsed.path, continuationToken: parsed.continuationToken })
        ),
    },
    {
      name: "artifacts_list_storage_uri_by_prefix",
      description: "Get storage URIs for Artifacts under a specific path prefix.",
      method: "GET",
      path: `${ITEM}/prefix/contentinfo/storageuri`,
      operationId: "Artifacts_ListStorageUriByPrefix",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<PaginatedArtifactContentInformationList> =>
          client.listStorageUriByPrefix(parsed, { path: parsed.path, continuationToken: parsed.continuationToken })
        ),
    },
    {
      name: "artifacts_get_sas",
      description: "Get a writable shared access signature for a specific Artifact.",
      method: "GET",
      path: `${ITEM}/write`,
      operationId: "Artifacts_GetSas",
      inputSchema: artifactWithOptionalPathSchema,
      handler: (input) =>
        run(artifactWithOptionalPathSchema, input, (parsed): Promise<ArtifactContentInformation> =>
          client.getSas(parsed, { path: parsed.path })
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
