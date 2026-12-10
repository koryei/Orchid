/**
 * Semantic MCP server for Amazon DynamoDB (API version 2012-08-10).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { DynamoDbClient, TARGET_PATH, type JsonObject } from "./client";

const tableNameSchema = z
  .string()
  .min(3)
  .max(255)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Table name: letters, digits, underscore, hyphen and period, 3-255 chars.");

const attributeNameSchema = z.string().min(1).max(65535).describe("Attribute name.");

const attributeValueSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      S: z.string().describe("String value.").optional(),
      N: z.string().describe("Number value, encoded as a decimal string.").optional(),
      B: z.string().describe("Binary value, base64 encoded.").optional(),
      SS: z.array(z.string()).describe("String set.").optional(),
      NS: z.array(z.string()).describe("Number set.").optional(),
      BS: z.array(z.string()).describe("Binary set, base64 encoded.").optional(),
      M: z
        .record(z.string(), attributeValueSchema)
        .describe("Map of attribute name to attribute value.")
        .optional(),
      L: z.array(attributeValueSchema).describe("List of attribute values.").optional(),
      NULL: z.boolean().describe("True marks a null attribute value.").optional(),
      BOOL: z.boolean().describe("Boolean attribute value.").optional(),
    })
    .describe("DynamoDB attribute value.")
);

const attributeMapSchema = z
  .record(z.string(), attributeValueSchema)
  .describe("Map of attribute name to attribute value.");

const consumedCapacitySchema = z
  .enum(["INDEXES", "TOTAL", "NONE"])
  .describe("Level of detail about consumed capacity in the response.");

const returnValuesSchema = z
  .enum(["NONE", "ALL_OLD", "UPDATED_OLD", "ALL_NEW", "UPDATED_NEW"])
  .describe("Which attribute values the write operation should return.");

const returnItemCollectionMetricsSchema = z
  .enum(["SIZE", "NONE"])
  .describe("Whether item collection metrics are returned.");

const returnValuesOnConditionCheckFailureSchema = z
  .enum(["ALL_OLD", "NONE"])
  .describe("Return the item attributes when a condition check fails.");

const expressionAttributeNamesSchema = z
  .record(z.string(), z.string())
  .describe("Substitution tokens for attribute names used in an expression.");

const expressionAttributeValuesSchema = z
  .record(z.string(), attributeValueSchema)
  .describe("Substitution tokens for attribute values used in an expression.");

const keySchemaMap = attributeMapSchema.describe(
  "Primary key attributes that uniquely identify an item."
);

const conditionExpressionSchema = z
  .string()
  .describe("Condition that must be satisfied for the operation to succeed.");

const arnSchema = z.string().min(1).describe("Amazon Resource Name (ARN).");

const nextTokenSchema = z.string().describe("Pagination token from a previous response.");

const positiveInt = z.number().int().min(1).describe("Strictly positive integer.");

const tagsSchema = z
  .array(
    z.object({
      Key: z.string().min(1).describe("Tag key."),
      Value: z.string().describe("Tag value."),
    })
  )
  .describe("Resource tags.");

const provisionedThroughputSchema = z
  .object({
    ReadCapacityUnits: z.number().int().min(1).describe("Reserved read capacity units."),
    WriteCapacityUnits: z.number().int().min(1).describe("Reserved write capacity units."),
  })
  .describe("Provisioned read and write capacity for a table or index.");

const keySchemaElementSchema = z
  .object({
    AttributeName: attributeNameSchema,
    KeyType: z.enum(["HASH", "RANGE"]).describe("HASH is the partition key, RANGE the sort key."),
  })
  .describe("One element of a table or index key schema.");

const attributeDefinitionSchema = z
  .object({
    AttributeName: attributeNameSchema,
    AttributeType: z.enum(["S", "N", "B"]).describe("Scalar type of the attribute."),
  })
  .describe("Definition of a key attribute.");

const emptyInputSchema = z.object({}).describe("This operation takes no parameters.");

const kinesisDestinationInputSchema = z
  .object({
    TableName: tableNameSchema.describe("The name of the DynamoDB table."),
    StreamArn: arnSchema.describe("The ARN for a Kinesis data stream."),
  })
  .describe("Kinesis streaming destination settings for a table.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DynamoDbClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DynamoDbClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly toBody: (input: JsonObject) => JsonObject;
}

let sharedClient: DynamoDbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DynamoDbClient {
  if (sharedClient === null) {
    sharedClient = new DynamoDbClient();
  }
  return sharedClient;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: DynamoDbClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, spec.toBody(parsed));
    },
  };
}

/** Tools whose request body is exactly the validated tool input. */
function passthrough(name: string, description: string, inputSchema: z.ZodTypeAny): ToolSpec {
  return {
    name,
    description,
    inputSchema,
    toBody: (input) => input,
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    passthrough(
      "BatchExecuteStatement",
      "Performs batch reads or writes on data stored in DynamoDB using PartiQL.",
      z.object({
        Statements: z
          .array(
            z.object({
              Statement: z.string().min(1).describe("The PartiQL statement to run."),
              Parameters: z
                .array(attributeValueSchema)
                .describe("Parameters for the PartiQL statement.")
                .optional(),
            })
          )
          .min(1)
          .describe("The list of PartiQL statements representing the batch to run."),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "BatchGetItem",
      "Returns the attributes of one or more items from one or more tables by primary key.",
      z.object({
        RequestItems: z
          .record(
            z.string(),
            z.object({
              Keys: z.array(keySchemaMap).min(1).max(100).describe("Primary keys to fetch."),
              AttributesToGet: z
                .array(attributeNameSchema)
                .describe("Restrict the response to these attributes.")
                .optional(),
              ConsistentRead: z
                .boolean()
                .describe("Issue a strongly consistent read when true.")
                .optional(),
              ProjectionExpression: z
                .string()
                .describe("Attributes to retrieve, separated by commas.")
                .optional(),
              ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
            })
          )
          .describe("Map of table name to the keys to fetch."),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "BatchWriteItem",
      "Puts or deletes multiple items in one or more tables in a single call.",
      z.object({
        RequestItems: z
          .record(
            z.string(),
            z
              .array(
                z.object({
                  PutRequest: z
                    .object({ Item: attributeMapSchema.describe("Item to write.") })
                    .describe("Container for a put request.")
                    .optional(),
                  DeleteRequest: z
                    .object({ Key: keySchemaMap.describe("Key of the item to delete.") })
                    .describe("Container for a delete request.")
                    .optional(),
                })
              )
              .min(1)
              .max(25)
          )
          .describe("Map of table name to write requests."),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ReturnItemCollectionMetrics: returnItemCollectionMetricsSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "CreateBackup",
      "Creates an on-demand backup of an existing table.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table."),
        BackupName: z
          .string()
          .min(3)
          .max(255)
          .regex(/^[a-zA-Z0-9_.-]+$/)
          .describe("Specified name for the backup."),
      })
    )
  ),
  defineTool(
    passthrough(
      "CreateGlobalTable",
      "Creates a global table from an existing table.",
      z.object({
        GlobalTableName: tableNameSchema.describe("The global table name."),
        ReplicationGroup: z
          .array(
            z.object({
              RegionName: z.string().describe("The Region of the replica.").optional(),
            })
          )
          .min(1)
          .describe("The Regions where the global table needs to be created."),
      })
    )
  ),
  defineTool(
    passthrough(
      "CreateTable",
      "Adds a new table to the account with a key schema and capacity settings.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table to create."),
        KeySchema: z
          .array(keySchemaElementSchema)
          .min(1)
          .max(2)
          .describe("Attributes that make up the primary key."),
        AttributeDefinitions: z
          .array(attributeDefinitionSchema)
          .min(1)
          .describe("Attributes that describe the key schema for the table and indexes."),
        BillingMode: z
          .enum(["PROVISIONED", "PAY_PER_REQUEST"])
          .describe("How you are charged for read and write throughput.")
          .optional(),
        ProvisionedThroughput: provisionedThroughputSchema.optional(),
        GlobalSecondaryIndexes: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary indexes to create on the table.")
          .optional(),
        LocalSecondaryIndexes: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Local secondary indexes to create on the table.")
          .optional(),
        StreamSpecification: z
          .record(z.string(), z.unknown())
          .describe("Settings for DynamoDB Streams on the table.")
          .optional(),
        Tags: tagsSchema.optional(),
        TableClass: z
          .enum(["STANDARD", "STANDARD_INFREQUENT_ACCESS"])
          .describe("The table class of the new table.")
          .optional(),
        DeletionProtectionEnabled: z
          .boolean()
          .describe("Whether deletion protection is enabled on the table.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "DeleteBackup",
      "Deletes an existing backup of a table.",
      z.object({ BackupArn: arnSchema.describe("The ARN associated with the backup.") })
    )
  ),
  defineTool(
    passthrough(
      "DeleteItem",
      "Deletes a single item in a table by primary key, optionally conditionally.",
      z.object({
        TableName: tableNameSchema.describe(
          "The name of the table from which to delete the item."
        ),
        Key: keySchemaMap.describe("The primary key of the item to delete."),
        ConditionExpression: conditionExpressionSchema.optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
        ExpressionAttributeValues: expressionAttributeValuesSchema.optional(),
        ReturnValues: returnValuesSchema.optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ReturnItemCollectionMetrics: returnItemCollectionMetricsSchema.optional(),
        ReturnValuesOnConditionCheckFailure:
          returnValuesOnConditionCheckFailureSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "DeleteTable",
      "Deletes a table and all of its items.",
      z.object({ TableName: tableNameSchema.describe("The name of the table to delete.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeBackup",
      "Describes an existing backup of a table.",
      z.object({ BackupArn: arnSchema.describe("The ARN associated with the backup.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeContinuousBackups",
      "Checks continuous backups and point in time recovery status on a table.",
      z.object({
        TableName: tableNameSchema.describe(
          "Name of the table to check for continuous backups and point in time recovery."
        ),
      })
    )
  ),
  defineTool(
    passthrough(
      "DescribeContributorInsights",
      "Returns contributor insights information for a table or global secondary index.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table to describe."),
        IndexName: z
          .string()
          .describe("The name of the global secondary index to describe, if applicable.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "DescribeEndpoints",
      "Returns the regional endpoint information.",
      emptyInputSchema
    )
  ),
  defineTool(
    passthrough(
      "DescribeExport",
      "Describes an existing table export.",
      z.object({ ExportArn: arnSchema.describe("The ARN associated with the export.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeGlobalTable",
      "Returns information about the specified global table.",
      z.object({ GlobalTableName: tableNameSchema.describe("The name of the global table.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeGlobalTableSettings",
      "Describes Region-specific settings for a global table.",
      z.object({
        GlobalTableName: tableNameSchema.describe("The name of the global table to describe."),
      })
    )
  ),
  defineTool(
    passthrough(
      "DescribeImport",
      "Represents the properties of an import.",
      z.object({
        ImportArn: arnSchema.describe("The ARN associated with the table you're importing to."),
      })
    )
  ),
  defineTool(
    passthrough(
      "DescribeKinesisStreamingDestination",
      "Returns information about the status of Kinesis streaming to a table.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table being described."),
      })
    )
  ),
  defineTool(
    passthrough(
      "DescribeLimits",
      "Returns the current provisioned-capacity quotas for the account in a Region.",
      emptyInputSchema
    )
  ),
  defineTool(
    passthrough(
      "DescribeTable",
      "Returns information about the table, including its status and key schema.",
      z.object({ TableName: tableNameSchema.describe("The name of the table to describe.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeTableReplicaAutoScaling",
      "Describes auto scaling settings across replicas of a global table at once.",
      z.object({ TableName: tableNameSchema.describe("The name of the table.") })
    )
  ),
  defineTool(
    passthrough(
      "DescribeTimeToLive",
      "Gives a description of the Time to Live status on the specified table.",
      z.object({ TableName: tableNameSchema.describe("The name of the table to be described.") })
    )
  ),
  defineTool(
    passthrough(
      "DisableKinesisStreamingDestination",
      "Stops replication from a DynamoDB table to a Kinesis data stream.",
      kinesisDestinationInputSchema
    )
  ),
  defineTool(
    passthrough(
      "EnableKinesisStreamingDestination",
      "Starts table data replication to the specified Kinesis data stream.",
      kinesisDestinationInputSchema
    )
  ),
  defineTool(
    passthrough(
      "ExecuteStatement",
      "Performs reads and singleton writes on data stored in DynamoDB using PartiQL.",
      z.object({
        Statement: z
          .string()
          .min(1)
          .describe("The PartiQL statement representing the operation."),
        Parameters: z
          .array(attributeValueSchema)
          .describe("The parameters for the PartiQL statement, if any.")
          .optional(),
        ConsistentRead: z
          .boolean()
          .describe("Issue a strongly consistent read when true.")
          .optional(),
        NextToken: nextTokenSchema.optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        Limit: positiveInt.describe("Maximum number of items to evaluate.").optional(),
        ReturnValuesOnConditionCheckFailure:
          returnValuesOnConditionCheckFailureSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ExecuteTransaction",
      "Performs transactional reads or writes on data stored in DynamoDB using PartiQL.",
      z.object({
        TransactStatements: z
          .array(
            z.object({
              Statement: z.string().min(1).describe("The PartiQL statement to run."),
              Parameters: z
                .array(attributeValueSchema)
                .describe("Parameters for the PartiQL statement.")
                .optional(),
            })
          )
          .min(1)
          .describe("The list of PartiQL statements representing the transaction to run."),
        ClientRequestToken: z
          .string()
          .min(1)
          .max(36)
          .describe("Idempotency token for the transaction.")
          .optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ExportTableToPointInTime",
      "Exports table data to an S3 bucket.",
      z.object({
        TableArn: arnSchema.describe("The ARN associated with the table to export."),
        ExportTime: z
          .string()
          .describe("Time in the past from which to export table data.")
          .optional(),
        ClientToken: z.string().describe("Idempotency token for the export.").optional(),
        S3Bucket: z
          .string()
          .min(1)
          .describe("The name of the S3 bucket to export the snapshot to."),
        S3BucketOwner: z
          .string()
          .describe("The account id that owns the bucket the export is stored in.")
          .optional(),
        S3Prefix: z
          .string()
          .describe("The S3 bucket prefix used as file name and path of the snapshot.")
          .optional(),
        S3SseAlgorithm: z
          .enum(["AES256", "KMS"])
          .describe("Type of encryption used on the bucket where export data is stored.")
          .optional(),
        S3SseKmsKeyId: z.string().describe("The KMS managed key used for the export.").optional(),
        ExportFormat: z
          .enum(["DYNAMODB_JSON", "ION"])
          .describe("The format for the exported data.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "GetItem",
      "Returns a set of attributes for the item with the given primary key.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table containing the item."),
        Key: keySchemaMap.describe("The primary key of the item to retrieve."),
        AttributesToGet: z
          .array(attributeNameSchema)
          .describe("Legacy attribute projection list.")
          .optional(),
        ConsistentRead: z
          .boolean()
          .describe("Issue a strongly consistent read when true.")
          .optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ProjectionExpression: z
          .string()
          .describe("Attributes to retrieve, separated by commas.")
          .optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ImportTable",
      "Imports table data from an S3 bucket.",
      z.object({
        ClientToken: z.string().describe("Idempotency token for the import.").optional(),
        S3BucketSource: z
          .object({
            S3Bucket: z
              .string()
              .min(1)
              .describe("The S3 bucket that is the source of the import."),
            S3KeyPrefix: z.string().describe("The S3 bucket prefix of the import.").optional(),
            S3BucketOwner: z.string().describe("The account id of the bucket owner.").optional(),
          })
          .describe("The S3 bucket that provides the source for the import."),
        InputFormat: z
          .enum(["CSV", "DYNAMODB_JSON", "ION"])
          .describe("The format of the source data."),
        InputFormatOptions: z
          .record(z.string(), z.unknown())
          .describe("Additional properties that specify how the input is formatted.")
          .optional(),
        InputCompressionType: z
          .enum(["GZIP", "ZSTD", "NONE"])
          .describe("Type of compression of the input.")
          .optional(),
        TableCreationParameters: z
          .object({
            TableName: tableNameSchema.describe("The name of the table to import into."),
            AttributeDefinitions: z
              .array(attributeDefinitionSchema)
              .min(1)
              .describe("Key attribute definitions of the imported table."),
            KeySchema: z
              .array(keySchemaElementSchema)
              .min(1)
              .max(2)
              .describe("Primary key schema of the imported table."),
            BillingMode: z
              .enum(["PROVISIONED", "PAY_PER_REQUEST"])
              .describe("Billing mode of the imported table.")
              .optional(),
            ProvisionedThroughput: provisionedThroughputSchema.optional(),
            SSESpecification: z
              .record(z.string(), z.unknown())
              .describe("Server-side encryption settings.")
              .optional(),
            GlobalSecondaryIndexes: z
              .array(z.record(z.string(), z.unknown()))
              .describe("Global secondary indexes on the imported table.")
              .optional(),
          })
          .describe("Parameters for the table to import the data into."),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListBackups",
      "Lists backups associated with an account, optionally for one table.",
      z.object({
        TableName: tableNameSchema.describe("Only list backups of this table.").optional(),
        Limit: positiveInt.describe("Maximum number of backups to return.").optional(),
        TimeRangeLowerBound: z
          .string()
          .describe("Only backups created after this time are listed.")
          .optional(),
        TimeRangeUpperBound: z
          .string()
          .describe("Only backups created before this time are listed.")
          .optional(),
        ExclusiveStartBackupArn: arnSchema
          .describe("Continue the list after this backup ARN.")
          .optional(),
        BackupType: z
          .enum(["USER", "SYSTEM", "AWS_BACKUP", "ALL"])
          .describe("Which backup types to list.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListContributorInsights",
      "Lists contributor insights summaries for a table and all its indexes.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table.").optional(),
        NextToken: nextTokenSchema.optional(),
        MaxResults: positiveInt.describe("Maximum number of results per page.").optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListExports",
      "Lists completed exports within the past 90 days.",
      z.object({
        TableArn: arnSchema.describe("The ARN associated with the exported table.").optional(),
        MaxResults: positiveInt.describe("Maximum number of results per page.").optional(),
        NextToken: nextTokenSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListGlobalTables",
      "Lists all global tables that have a replica in the specified Region.",
      z.object({
        ExclusiveStartGlobalTableName: tableNameSchema
          .describe("The first global table name this operation will evaluate.")
          .optional(),
        Limit: positiveInt.describe("Maximum number of table names to return.").optional(),
        RegionName: z.string().describe("List the global tables in this Region.").optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListImports",
      "Lists completed imports within the past 90 days.",
      z.object({
        TableArn: arnSchema.describe("The ARN of the table that was imported to.").optional(),
        PageSize: positiveInt.describe("Number of import summaries per page.").optional(),
        NextToken: nextTokenSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListTables",
      "Returns a paginated array of table names for the account and endpoint.",
      z.object({
        ExclusiveStartTableName: tableNameSchema
          .describe("Continue the list after this table name.")
          .optional(),
        Limit: positiveInt
          .max(100)
          .describe("Maximum number of table names to return.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "ListTagsOfResource",
      "Lists all tags on a DynamoDB resource.",
      z.object({
        ResourceArn: arnSchema.describe("The DynamoDB resource whose tags are listed."),
        NextToken: nextTokenSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "PutItem",
      "Creates a new item, or replaces an old item with a new one.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table to contain the item."),
        Item: attributeMapSchema.describe("Attribute name/value pairs of the item."),
        Expected: z
          .record(z.string(), z.unknown())
          .describe("Legacy expected attribute map.")
          .optional(),
        ReturnValues: returnValuesSchema.optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ReturnItemCollectionMetrics: returnItemCollectionMetricsSchema.optional(),
        ConditionExpression: conditionExpressionSchema.optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
        ExpressionAttributeValues: expressionAttributeValuesSchema.optional(),
        ReturnValuesOnConditionCheckFailure:
          returnValuesOnConditionCheckFailureSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "Query",
      "Finds items by partition key and optional sort key conditions.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table containing the items."),
        IndexName: z.string().describe("The name of an index to query.").optional(),
        Select: z
          .enum(["ALL_ATTRIBUTES", "ALL_PROJECTED_ATTRIBUTES", "SPECIFIC_ATTRIBUTES", "COUNT"])
          .describe("The attributes to be returned in the result.")
          .optional(),
        AttributesToGet: z
          .array(attributeNameSchema)
          .describe("Legacy attribute projection list.")
          .optional(),
        Limit: positiveInt.describe("Maximum number of items to evaluate.").optional(),
        ConsistentRead: z
          .boolean()
          .describe("Issue a strongly consistent read when true.")
          .optional(),
        KeyConditions: z
          .record(z.string(), z.unknown())
          .describe("Legacy key condition map.")
          .optional(),
        QueryFilter: z.record(z.string(), z.unknown()).describe("Legacy query filter.").optional(),
        ConditionalOperator: z
          .enum(["AND", "OR"])
          .describe("Legacy conditional operator.")
          .optional(),
        ScanIndexForward: z
          .boolean()
          .describe("Traverse the index forward (true) or backward (false).")
          .optional(),
        ExclusiveStartKey: keySchemaMap.describe("Continue after this key.").optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ProjectionExpression: z
          .string()
          .describe("Attributes to retrieve, separated by commas.")
          .optional(),
        FilterExpression: z.string().describe("Filter applied to the results.").optional(),
        KeyConditionExpression: z
          .string()
          .describe("Condition that specifies the key values for items to be retrieved.")
          .optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
        ExpressionAttributeValues: expressionAttributeValuesSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "RestoreTableFromBackup",
      "Creates a new table from an existing backup.",
      z.object({
        TargetTableName: tableNameSchema.describe("The name of the new table."),
        BackupArn: arnSchema.describe("The ARN associated with the backup."),
        BillingModeOverride: z
          .enum(["PROVISIONED", "PAY_PER_REQUEST"])
          .describe("Billing mode of the restored table.")
          .optional(),
        GlobalSecondaryIndexOverride: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary indexes for the restored table.")
          .optional(),
        LocalSecondaryIndexOverride: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Local secondary indexes for the restored table.")
          .optional(),
        ProvisionedThroughputOverride: provisionedThroughputSchema.optional(),
        SSESpecificationOverride: z
          .record(z.string(), z.unknown())
          .describe("Server-side encryption settings for the restored table.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "RestoreTableToPointInTime",
      "Restores a table to a point in time within the recovery window.",
      z.object({
        SourceTableArn: arnSchema.describe("The ARN of the table to restore.").optional(),
        SourceTableName: tableNameSchema.describe("Name of the source table.").optional(),
        TargetTableName: tableNameSchema.describe("The name of the new table."),
        UseLatestRestorableTime: z
          .boolean()
          .describe("Restore to the latest possible time.")
          .optional(),
        RestoreDateTime: z
          .string()
          .describe("Time in the past to restore the table to.")
          .optional(),
        BillingModeOverride: z
          .enum(["PROVISIONED", "PAY_PER_REQUEST"])
          .describe("Billing mode of the restored table.")
          .optional(),
        GlobalSecondaryIndexOverride: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary indexes for the restored table.")
          .optional(),
        LocalSecondaryIndexOverride: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Local secondary indexes for the restored table.")
          .optional(),
        ProvisionedThroughputOverride: provisionedThroughputSchema.optional(),
        SSESpecificationOverride: z
          .record(z.string(), z.unknown())
          .describe("Server-side encryption settings for the restored table.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "Scan",
      "Returns one or more items and attributes by scanning a table or index.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table containing the items."),
        IndexName: z.string().describe("The name of a secondary index to scan.").optional(),
        AttributesToGet: z
          .array(attributeNameSchema)
          .describe("Legacy attribute projection list.")
          .optional(),
        Limit: positiveInt.describe("Maximum number of items to evaluate.").optional(),
        Select: z
          .enum(["ALL_ATTRIBUTES", "ALL_PROJECTED_ATTRIBUTES", "SPECIFIC_ATTRIBUTES", "COUNT"])
          .describe("The attributes to be returned in the result.")
          .optional(),
        ScanFilter: z.record(z.string(), z.unknown()).describe("Legacy scan filter.").optional(),
        ConditionalOperator: z
          .enum(["AND", "OR"])
          .describe("Legacy conditional operator.")
          .optional(),
        ExclusiveStartKey: keySchemaMap.describe("Continue after this key.").optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        TotalSegments: z
          .number()
          .int()
          .min(1)
          .max(1000000)
          .describe("Total number of segments for a parallel scan.")
          .optional(),
        Segment: z
          .number()
          .int()
          .min(0)
          .max(999999)
          .describe("Segment operated on by this worker.")
          .optional(),
        ProjectionExpression: z
          .string()
          .describe("Attributes to retrieve, separated by commas.")
          .optional(),
        FilterExpression: z.string().describe("Filter applied to the results.").optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
        ExpressionAttributeValues: expressionAttributeValuesSchema.optional(),
        ConsistentRead: z
          .boolean()
          .describe("Issue a strongly consistent read when true.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "TagResource",
      "Associates a set of tags with a DynamoDB resource.",
      z.object({
        ResourceArn: arnSchema.describe("The DynamoDB resource to tag."),
        Tags: tagsSchema,
      })
    )
  ),
  defineTool(
    passthrough(
      "TransactGetItems",
      "Atomically retrieves multiple items from one or more tables.",
      z.object({
        TransactItems: z
          .array(
            z.object({
              Get: z
                .object({
                  TableName: tableNameSchema.describe("The name of the table."),
                  Key: keySchemaMap.describe("Primary key of the item to retrieve."),
                  ProjectionExpression: z
                    .string()
                    .describe("Attributes to retrieve, separated by commas.")
                    .optional(),
                  ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
                })
                .describe("Specifies the item to get.")
                .optional(),
            })
          )
          .min(1)
          .max(100)
          .describe("An ordered array of up to 100 item requests."),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "TransactWriteItems",
      "Atomically groups up to 100 write action requests.",
      z.object({
        TransactItems: z
          .array(
            z.object({
              ConditionCheck: z
                .record(z.string(), z.unknown())
                .describe("Condition applied to an item that is not modified.")
                .optional(),
              Put: z.record(z.string(), z.unknown()).describe("PutItem action.").optional(),
              Delete: z.record(z.string(), z.unknown()).describe("DeleteItem action.").optional(),
              Update: z.record(z.string(), z.unknown()).describe("UpdateItem action.").optional(),
            })
          )
          .min(1)
          .max(100)
          .describe("An ordered array of up to 100 action requests."),
        ClientRequestToken: z
          .string()
          .min(1)
          .max(36)
          .describe("Idempotency token for the transaction.")
          .optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ReturnItemCollectionMetrics: returnItemCollectionMetricsSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "UntagResource",
      "Removes the association of tags from a DynamoDB resource.",
      z.object({
        ResourceArn: arnSchema.describe("The DynamoDB resource to untag."),
        TagKeys: z
          .array(z.string().min(1))
          .min(1)
          .describe("Tag keys to remove from the resource."),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateContinuousBackups",
      "Enables or disables point in time recovery for the specified table.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table."),
        PointInTimeRecoverySpecification: z
          .object({
            PointInTimeRecoveryEnabled: z
              .boolean()
              .describe("Whether point in time recovery is enabled."),
          })
          .describe("Point in time recovery settings to apply."),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateContributorInsights",
      "Updates contributor insights status for a table or index.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table."),
        IndexName: z
          .string()
          .describe("The name of the global secondary index, if applicable.")
          .optional(),
        ContributorInsightsAction: z
          .enum(["ENABLE", "DISABLE"])
          .describe("Action to enable or disable contributor insights."),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateGlobalTable",
      "Adds or removes replicas in the specified global table.",
      z.object({
        GlobalTableName: tableNameSchema.describe("The global table name."),
        ReplicaUpdates: z
          .array(z.record(z.string(), z.unknown()))
          .min(1)
          .describe("Replicas to add or remove."),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateGlobalTableSettings",
      "Updates settings for a global table.",
      z.object({
        GlobalTableName: tableNameSchema.describe("The name of the global table."),
        GlobalTableBillingMode: z
          .enum(["PROVISIONED", "PAY_PER_REQUEST"])
          .describe("Billing mode of the global table.")
          .optional(),
        GlobalTableProvisionedWriteCapacityUnits: z
          .number()
          .int()
          .min(1)
          .describe("Provisioned write capacity units for the global table.")
          .optional(),
        GlobalTableProvisionedReadCapacityUnits: z
          .number()
          .int()
          .min(1)
          .describe("Provisioned read capacity units for the global table.")
          .optional(),
        GlobalTableGlobalSecondaryIndexSettingsUpdate: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary index capacity settings updates.")
          .optional(),
        ReplicaSettingsUpdate: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Region-specific replica settings updates.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateItem",
      "Edits an existing item's attributes, or adds a new item.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table containing the item."),
        Key: keySchemaMap.describe("The primary key of the item to update."),
        AttributeUpdates: z
          .record(
            z.string(),
            z.object({
              Value: attributeValueSchema.describe("New value for the attribute.").optional(),
              Action: z
                .enum(["ADD", "PUT", "DELETE"])
                .describe("How the value is applied to the attribute.")
                .optional(),
            })
          )
          .describe("Legacy map of attribute updates.")
          .optional(),
        Expected: z.record(z.string(), z.unknown()).describe("Legacy expected map.").optional(),
        ConditionalOperator: z
          .enum(["AND", "OR"])
          .describe("Legacy conditional operator.")
          .optional(),
        ReturnValues: returnValuesSchema.optional(),
        ReturnConsumedCapacity: consumedCapacitySchema.optional(),
        ReturnItemCollectionMetrics: returnItemCollectionMetricsSchema.optional(),
        UpdateExpression: z
          .string()
          .describe("Expression for the attributes to update.")
          .optional(),
        ConditionExpression: conditionExpressionSchema.optional(),
        ExpressionAttributeNames: expressionAttributeNamesSchema.optional(),
        ExpressionAttributeValues: expressionAttributeValuesSchema.optional(),
        ReturnValuesOnConditionCheckFailure:
          returnValuesOnConditionCheckFailureSchema.optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateTable",
      "Modifies the provisioned throughput, indexes or streams of a table.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table to update."),
        AttributeDefinitions: z
          .array(attributeDefinitionSchema)
          .describe("Attribute definitions for the table and indexes.")
          .optional(),
        BillingMode: z
          .enum(["PROVISIONED", "PAY_PER_REQUEST"])
          .describe("Controls how you are charged for read and write throughput.")
          .optional(),
        ProvisionedThroughput: provisionedThroughputSchema.optional(),
        GlobalSecondaryIndexUpdates: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary index updates to apply.")
          .optional(),
        StreamSpecification: z
          .record(z.string(), z.unknown())
          .describe("Settings for DynamoDB Streams on the table.")
          .optional(),
        SSESpecification: z
          .record(z.string(), z.unknown())
          .describe("Server-side encryption settings.")
          .optional(),
        TableClass: z
          .enum(["STANDARD", "STANDARD_INFREQUENT_ACCESS"])
          .describe("The table class.")
          .optional(),
        DeletionProtectionEnabled: z
          .boolean()
          .describe("Whether deletion protection is enabled.")
          .optional(),
        ReplicaUpdates: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Replica updates to apply.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateTableReplicaAutoScaling",
      "Updates auto scaling settings on global table replicas at once.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table."),
        GlobalSecondaryIndexUpdates: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Global secondary index auto scaling updates.")
          .optional(),
        ProvisionedThroughput: z
          .object({
            ReadCapacityUnits: z.number().int().min(1).describe("Read capacity units."),
            WriteCapacityUnits: z.number().int().min(1).describe("Write capacity units."),
            ReadCapacityAutoScalingSettingsUpdate: z
              .record(z.string(), z.unknown())
              .describe("Read capacity auto scaling settings.")
              .optional(),
            WriteCapacityAutoScalingSettingsUpdate: z
              .record(z.string(), z.unknown())
              .describe("Write capacity auto scaling settings.")
              .optional(),
          })
          .describe("Provisioned throughput auto scaling settings for the table.")
          .optional(),
        ReplicaUpdates: z
          .array(z.record(z.string(), z.unknown()))
          .describe("Replica auto scaling updates.")
          .optional(),
      })
    )
  ),
  defineTool(
    passthrough(
      "UpdateTimeToLive",
      "Enables or disables Time to Live for the specified table.",
      z.object({
        TableName: tableNameSchema.describe("The name of the table to enable TTL on."),
        TimeToLiveSpecification: z
          .object({
            Enabled: z.boolean().describe("Whether TTL is enabled for the table."),
            AttributeName: attributeNameSchema.describe("Name of the TTL attribute."),
          })
          .describe("Time to Live settings to apply."),
      })
    )
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DynamoDbClient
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
