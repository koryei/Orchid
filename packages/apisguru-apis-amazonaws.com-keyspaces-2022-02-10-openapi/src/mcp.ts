/**
 * Semantic MCP server for Amazon Keyspaces (2022-02-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KeyspacesClient,
  type CreateKeyspaceRequest,
  type CreateTableRequest,
  type DeleteKeyspaceRequest,
  type DeleteTableRequest,
  type GetKeyspaceRequest,
  type GetTableRequest,
  type JsonObject,
  type ListKeyspacesRequest,
  type ListTablesRequest,
  type ListTagsForResourceRequest,
  type RestoreTableRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateTableRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(20)
  .max(1000)
  .regex(/^arn:(aws[a-zA-Z0-9-]*):cassandra:.+.*$/)
  .describe("Amazon Resource Name of a keyspace or table.");

const keyspaceNameSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_]{0,47}$/)
  .describe("Keyspace name: up to 48 alphanumeric or underscore characters.");

const tableNameSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_]{0,47}$/)
  .describe("Table name: up to 48 alphanumeric or underscore characters.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return, between 1 and 1000.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key."),
    value: z.string().min(1).max(256).describe("Tag value."),
  })
  .describe("A key/value tag attached to a resource.");

const tagListSchema = z.array(tagSchema).min(1).max(60).describe("Between 1 and 60 tags.");

const timestampSchema = z.string().datetime().describe("ISO-8601 UTC timestamp.");

const replicationStrategySchema = z
  .enum(["SINGLE_REGION", "MULTI_REGION"])
  .describe("Replication strategy of the keyspace.");

const regionListSchema = z
  .array(z.string().min(2).max(25))
  .min(2)
  .max(6)
  .describe("Regions where the keyspace is replicated.");

const replicationSpecificationSchema = z
  .object({
    replicationStrategy: replicationStrategySchema,
    regionList: regionListSchema.optional(),
  })
  .describe("Replication settings of the keyspace.");

const throughputModeSchema = z
  .enum(["PAY_PER_REQUEST", "PROVISIONED"])
  .describe("Read/write throughput mode of the table.");

const capacityUnitsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Capacity units for read or write throughput.");

const capacitySpecificationSchema = z
  .object({
    throughputMode: throughputModeSchema,
    readCapacityUnits: capacityUnitsSchema.optional(),
    writeCapacityUnits: capacityUnitsSchema.optional(),
  })
  .describe("Read/write capacity settings of the table.");

const encryptionSpecificationSchema = z
  .object({
    type: z
      .enum(["CUSTOMER_MANAGED_KMS_KEY", "AWS_OWNED_KMS_KEY"])
      .describe("Encryption key ownership type."),
    kmsKeyIdentifier: z
      .string()
      .min(1)
      .max(5096)
      .describe("ARN of the customer managed KMS key.")
      .optional(),
  })
  .describe("Encryption at rest settings of the table.");

const pointInTimeRecoverySchema = z
  .object({
    status: z.enum(["ENABLED", "DISABLED"]).describe("Point-in-time recovery status."),
  })
  .describe("Point-in-time recovery settings of the table.");

const timeToLiveSchema = z
  .object({
    status: z.enum(["ENABLED"]).describe("Time to live status; only ENABLED is accepted."),
  })
  .describe("Time to live settings of the table.");

const clientSideTimestampsSchema = z
  .object({
    status: z.enum(["ENABLED"]).describe("Client-side timestamps status."),
  })
  .describe("Client-side timestamps settings of the table.");

const defaultTimeToLiveSchema = z
  .number()
  .int()
  .min(1)
  .max(630_720_000)
  .describe("Default time to live in seconds.");

const columnDefinitionSchema = z
  .object({
    name: z.string().describe("Column name."),
    type: z.string().describe("CQL data type of the column."),
  })
  .describe("A column with its data type.");

const schemaDefinitionSchema = z
  .object({
    allColumns: z
      .array(columnDefinitionSchema)
      .min(1)
      .describe("The regular columns of the table."),
    partitionKeys: z
      .array(z.object({ name: z.string().describe("Partition key column name.") }))
      .min(1)
      .describe("The partition key columns of the table."),
    clusteringKeys: z
      .array(
        z.object({
          name: z.string().describe("Clustering column name."),
          orderBy: z.enum(["ASC", "DESC"]).describe("Sort order of the clustering column."),
        })
      )
      .describe("The clustering key columns of the table.")
      .optional(),
    staticColumns: z
      .array(z.object({ name: z.string().describe("Static column name.") }))
      .describe("The static columns of the table.")
      .optional(),
  })
  .describe("Schema of the table.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KeyspacesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KeyspacesClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: KeyspacesClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: KeyspacesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KeyspacesClient {
  if (sharedClient === null) {
    sharedClient = new KeyspacesClient();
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
    handler: (input: unknown, client?: KeyspacesClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateKeyspace",
    description: "Adds a new keyspace to your account.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.CreateKeyspace",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      tags: tagListSchema.optional(),
      replicationSpecification: replicationSpecificationSchema.optional(),
    }),
    handler: (input, client) => client.createKeyspace(input as CreateKeyspaceRequest),
  }),
  defineTool({
    name: "CreateTable",
    description: "Adds a new table to the specified keyspace.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.CreateTable",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      tableName: tableNameSchema,
      schemaDefinition: schemaDefinitionSchema,
      comment: z
        .object({ message: z.string().describe("Description of the table.") })
        .describe("Optional comment describing the table.")
        .optional(),
      capacitySpecification: capacitySpecificationSchema.optional(),
      encryptionSpecification: encryptionSpecificationSchema.optional(),
      pointInTimeRecovery: pointInTimeRecoverySchema.optional(),
      ttl: timeToLiveSchema.optional(),
      defaultTimeToLive: defaultTimeToLiveSchema.optional(),
      tags: tagListSchema.optional(),
      clientSideTimestamps: clientSideTimestampsSchema.optional(),
    }),
    handler: (input, client) => client.createTable(input as CreateTableRequest),
  }),
  defineTool({
    name: "DeleteKeyspace",
    description: "Deletes a keyspace and all of its tables.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.DeleteKeyspace",
    inputSchema: z.object({ keyspaceName: keyspaceNameSchema }),
    handler: (input, client) => client.deleteKeyspace(input as DeleteKeyspaceRequest),
  }),
  defineTool({
    name: "DeleteTable",
    description: "Deletes a table and all of its data.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.DeleteTable",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      tableName: tableNameSchema,
    }),
    handler: (input, client) => client.deleteTable(input as DeleteTableRequest),
  }),
  defineTool({
    name: "GetKeyspace",
    description: "Returns the name and the ARN of the specified keyspace.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.GetKeyspace",
    inputSchema: z.object({ keyspaceName: keyspaceNameSchema }),
    handler: (input, client) => client.getKeyspace(input as GetKeyspaceRequest),
  }),
  defineTool({
    name: "GetTable",
    description:
      "Returns information about the table, including its name, status, keyspace and settings.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.GetTable",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      tableName: tableNameSchema,
    }),
    handler: (input, client) => client.getTable(input as GetTableRequest),
  }),
  defineTool({
    name: "ListKeyspaces",
    description: "Returns a list of keyspaces.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListKeyspaces",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listKeyspaces(input as ListKeyspacesRequest),
  }),
  defineTool({
    name: "ListTables",
    description: "Returns a list of tables for a specified keyspace.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListTables",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listTables(input as ListTablesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of all tags associated with the specified resource.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.ListTagsForResource",
    inputSchema: z.object({
      resourceArn: arnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "RestoreTable",
    description: "Restores the specified table to the specified point in time.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.RestoreTable",
    inputSchema: z.object({
      sourceKeyspaceName: keyspaceNameSchema,
      sourceTableName: tableNameSchema,
      targetKeyspaceName: keyspaceNameSchema,
      targetTableName: tableNameSchema,
      restoreTimestamp: timestampSchema.optional(),
      capacitySpecificationOverride: capacitySpecificationSchema.optional(),
      encryptionSpecificationOverride: encryptionSpecificationSchema.optional(),
      pointInTimeRecoveryOverride: pointInTimeRecoverySchema.optional(),
      tagsOverride: tagListSchema.optional(),
    }),
    handler: (input, client) => client.restoreTable(input as RestoreTableRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of tags with an Amazon Keyspaces resource.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.TagResource",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the association of tags from an Amazon Keyspaces resource.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.UntagResource",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: tagListSchema,
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateTable",
    description:
      "Adds new columns to the table or updates one of the table's settings, for example capacity mode, encryption, point-in-time recovery, or ttl settings.",
    method: "POST",
    path: "/#X-Amz-Target=KeyspacesService.UpdateTable",
    inputSchema: z.object({
      keyspaceName: keyspaceNameSchema,
      tableName: tableNameSchema,
      addColumns: z
        .array(columnDefinitionSchema)
        .min(1)
        .describe("Columns to add to the table.")
        .optional(),
      capacitySpecification: capacitySpecificationSchema.optional(),
      encryptionSpecification: encryptionSpecificationSchema.optional(),
      pointInTimeRecovery: pointInTimeRecoverySchema.optional(),
      ttl: timeToLiveSchema.optional(),
      defaultTimeToLive: defaultTimeToLiveSchema.optional(),
      clientSideTimestamps: clientSideTimestampsSchema.optional(),
    }),
    handler: (input, client) => client.updateTable(input as UpdateTableRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: KeyspacesClient
): Promise<unknown> {
  const tool = findTool(name);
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
