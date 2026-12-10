import { z } from "zod";
import {
  PineconeClient,
  type ClientOptions,
  type Collection,
  type DeleteResponse,
  type DescribeIndexStatsResponse,
  type FetchResponse,
  type Index,
  type QueryResponse,
  type UpdateResponse,
  type UpsertResponse,
} from "./client.js";

const SparseVectorSchema = z
  .object({
    indices: z.array(z.number().int()).describe("Indices of the sparse vector entries."),
    values: z.array(z.number()).describe("Values matching the indices, same length as indices."),
  })
  .strict();

const VectorSchema = z.array(z.number()).describe("Dense vector values.");

const MetadataSchema = z.record(z.string(), z.unknown()).describe("Arbitrary vector metadata.");

const FilterSchema = z.record(z.string(), z.unknown()).describe("Metadata filter expression.");

const CollectionNameSchema = z.string().min(1).max(45);

const IndexNameSchema = z.string().min(1).max(45);

const NamespaceSchema = z.string().min(1).optional();

export const CollectionDefinitionInput = z
  .object({ name: CollectionNameSchema, source: IndexNameSchema })
  .strict();

export const IndexDefinitionInput = z
  .object({
    name: IndexNameSchema,
    dimension: z.number().int().min(1).max(20000),
    metric: z.enum(["euclidean", "cosine", "dotproduct"]).optional(),
    pods: z.number().int().min(1).optional(),
    replicas: z.number().int().min(1).optional(),
    pod_type: z.string().min(1).optional(),
    metadata_config: z.object({ indexed: z.array(z.string()).optional() }).strict().optional(),
    source_collection: CollectionNameSchema.optional(),
  })
  .strict();

export const IndexConfigurationInput = z
  .object({ pod_type: z.string().min(1).optional(), replicas: z.number().int().min(1).optional() })
  .strict();

export const QueryInput = z
  .object({
    topK: z.number().int().min(0).max(10000),
    vector: VectorSchema.optional(),
    id: z.string().min(1).optional(),
    sparseVector: SparseVectorSchema.optional(),
    namespace: NamespaceSchema,
    filter: FilterSchema.optional(),
    includeValues: z.boolean().optional(),
    includeMetadata: z.boolean().optional(),
  })
  .strict();

export const FetchInput = z
  .object({ ids: z.array(z.string().min(1)).min(1).max(1000), namespace: NamespaceSchema })
  .strict();

export const UpsertInput = z
  .object({
    vectors: z
      .array(
        z
          .object({
            id: z.string().min(1),
            values: VectorSchema.optional(),
            sparseValues: SparseVectorSchema.optional(),
            metadata: MetadataSchema.optional(),
          })
          .strict()
      )
      .min(1)
      .max(100),
    namespace: NamespaceSchema,
  })
  .strict();

export const UpdateInput = z
  .object({
    id: z.string().min(1),
    values: VectorSchema.optional(),
    sparseValues: SparseVectorSchema.optional(),
    setMetadata: MetadataSchema.optional(),
    namespace: NamespaceSchema,
  })
  .strict();

export const DeleteInput = z
  .object({
    ids: z.array(z.string().min(1)).max(1000).optional(),
    deleteAll: z.boolean().optional(),
    filter: FilterSchema.optional(),
    namespace: NamespaceSchema,
  })
  .strict();

export const DescribeIndexStatsInput = z.object({ filter: FilterSchema.optional() }).strict();

export const CollectionNameInput = z.object({ collectionName: CollectionNameSchema }).strict();

export const IndexNameInput = z.object({ indexName: IndexNameSchema }).strict();

export const ConfigureIndexInput = z
  .object({
    indexName: IndexNameSchema,
    pod_type: z.string().min(1).optional(),
    replicas: z.number().int().min(1).optional(),
  })
  .strict();

export const EmptyInput = z.object({}).strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolSpec {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
}

function makeTool<TInput, TOutput>(
  options: ClientOptions,
  spec: ToolSpec,
  run: (client: PineconeClient, input: TInput) => Promise<TOutput>
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as TInput;
      return run(new PineconeClient(options), parsed);
    },
  };
}

export function createPineconeTools(options: ClientOptions = {}): readonly McpTool[] {
  return [
    makeTool<z.infer<typeof EmptyInput>, string[]>(
      options,
      {
        name: "list_collections",
        description: "List every Pinecone collection in the current project.",
        method: "GET",
        path: "/collections",
        operationId: "list_collections",
        inputSchema: EmptyInput,
      },
      (client) => client.listCollections()
    ),
    makeTool<z.infer<typeof CollectionDefinitionInput>, void>(
      options,
      {
        name: "create_collection",
        description: "Create a collection from an existing index.",
        method: "POST",
        path: "/collections",
        operationId: "create_collection",
        inputSchema: CollectionDefinitionInput,
      },
      (client, input) => client.createCollection(input)
    ),
    makeTool<z.infer<typeof CollectionNameInput>, Collection>(
      options,
      {
        name: "describe_collection",
        description: "Describe a collection by name, including size and status.",
        method: "GET",
        path: "/collections/{collectionName}",
        operationId: "describe_collection",
        inputSchema: CollectionNameInput,
      },
      (client, input) => client.describeCollection(input.collectionName)
    ),
    makeTool<z.infer<typeof CollectionNameInput>, void>(
      options,
      {
        name: "delete_collection",
        description: "Delete an existing collection by name.",
        method: "DELETE",
        path: "/collections/{collectionName}",
        operationId: "delete_collection",
        inputSchema: CollectionNameInput,
      },
      (client, input) => client.deleteCollection(input.collectionName)
    ),
    makeTool<z.infer<typeof EmptyInput>, string[]>(
      options,
      {
        name: "list_indexes",
        description: "List every Pinecone index associated with the API key.",
        method: "GET",
        path: "/databases",
        operationId: "list_indexes",
        inputSchema: EmptyInput,
      },
      (client) => client.listIndexes()
    ),
    makeTool<z.infer<typeof IndexDefinitionInput>, void>(
      options,
      {
        name: "create_index",
        description: "Create a Pinecone index with a given dimension, metric and pod configuration.",
        method: "POST",
        path: "/databases",
        operationId: "create_index",
        inputSchema: IndexDefinitionInput,
      },
      (client, input) => client.createIndex(input)
    ),
    makeTool<z.infer<typeof IndexNameInput>, Index>(
      options,
      {
        name: "describe_index",
        description: "Describe an index by name, including database and status details.",
        method: "GET",
        path: "/databases/{indexName}",
        operationId: "describe_index",
        inputSchema: IndexNameInput,
      },
      (client, input) => client.describeIndex(input.indexName)
    ),
    makeTool<z.infer<typeof IndexNameInput>, void>(
      options,
      {
        name: "delete_index",
        description: "Delete an existing index by name.",
        method: "DELETE",
        path: "/databases/{indexName}",
        operationId: "delete_index",
        inputSchema: IndexNameInput,
      },
      (client, input) => client.deleteIndex(input.indexName)
    ),
    makeTool<z.infer<typeof ConfigureIndexInput>, void>(
      options,
      {
        name: "configure_index",
        description: "Change the pod type and number of replicas for an index.",
        method: "PATCH",
        path: "/databases/{indexName}",
        operationId: "configure_index",
        inputSchema: ConfigureIndexInput,
      },
      (client, input) => {
        const { indexName, ...body } = input;
        return client.configureIndex(indexName, body);
      }
    ),
    makeTool<z.infer<typeof DescribeIndexStatsInput>, DescribeIndexStatsResponse>(
      options,
      {
        name: "describe_index_stats",
        description: "Return vector counts per namespace, dimension and fullness for an index.",
        method: "POST",
        path: "/describe_index_stats",
        operationId: "DescribeIndexStats",
        inputSchema: DescribeIndexStatsInput,
      },
      (client, input) => client.describeIndexStats(input)
    ),
    makeTool<z.infer<typeof QueryInput>, QueryResponse>(
      options,
      {
        name: "query",
        description: "Search a namespace with a query vector or id and return the nearest matches.",
        method: "POST",
        path: "/query",
        operationId: "Query",
        inputSchema: QueryInput,
      },
      (client, input) => client.query(input)
    ),
    makeTool<z.infer<typeof FetchInput>, FetchResponse>(
      options,
      {
        name: "fetch_vectors",
        description: "Look up vectors by id in a single namespace.",
        method: "POST",
        path: "/vectors/fetch",
        operationId: "Fetch",
        inputSchema: FetchInput,
      },
      (client, input) => client.fetchVectors(input)
    ),
    makeTool<z.infer<typeof UpsertInput>, UpsertResponse>(
      options,
      {
        name: "upsert_vectors",
        description: "Write or overwrite vectors in a namespace.",
        method: "POST",
        path: "/vectors/upsert",
        operationId: "Upsert",
        inputSchema: UpsertInput,
      },
      (client, input) => client.upsertVectors(input)
    ),
    makeTool<z.infer<typeof UpdateInput>, UpdateResponse>(
      options,
      {
        name: "update_vector",
        description: "Update a vector's values, sparse values or metadata in a namespace.",
        method: "POST",
        path: "/vectors/update",
        operationId: "Update",
        inputSchema: UpdateInput,
      },
      (client, input) => client.updateVector(input)
    ),
    makeTool<z.infer<typeof DeleteInput>, DeleteResponse>(
      options,
      {
        name: "delete_vectors",
        description: "Delete vectors by id, filter or the entire namespace.",
        method: "POST",
        path: "/vectors/delete",
        operationId: "Delete",
        inputSchema: DeleteInput,
      },
      (client, input) => client.deleteVectors(input)
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createPineconeTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
