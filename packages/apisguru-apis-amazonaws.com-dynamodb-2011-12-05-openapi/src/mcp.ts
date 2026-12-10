/**
 * Semantic MCP server for Amazon DynamoDB (2011-12-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DynamoDbClient,
  type AttributeMap,
  type AttributeUpdates,
  type BatchGetItemInput,
  type BatchWriteItemInput,
  type Condition,
  type CreateTableInput,
  type DeleteItemInput,
  type DeleteTableInput,
  type DescribeTableInput,
  type ExpectedAttributeMap,
  type GetItemInput,
  type JsonObject,
  type Key,
  type ListTablesInput,
  type PutItemInput,
  type QueryInput,
  type ReturnValue,
  type ScanInput,
  type TableName,
  type UpdateItemInput,
  type UpdateTableInput,
} from "./client";

const attributeNameSchema = z
  .string()
  .min(1)
  .max(65535)
  .describe("DynamoDB attribute name.");

const attributeValueSchema = z
  .object({
    S: z.string().describe("String value.").optional(),
    N: z.string().describe("Number value, encoded as a decimal string.").optional(),
    B: z.string().describe("Binary value, base64 encoded.").optional(),
    SS: z.array(z.string()).describe("String set.").optional(),
    NS: z.array(z.string()).describe("Number set.").optional(),
    BS: z.array(z.string()).describe("Binary set, base64 encoded.").optional(),
  })
  .describe("DynamoDB attribute value: one of S, N, B, SS, NS or BS.");

const attributeMapSchema = z
  .record(attributeNameSchema, attributeValueSchema)
  .describe("Map of attribute name to attribute value.");

const keySchema = z
  .object({
    HashKeyElement: attributeValueSchema.describe("Hash component of the primary key."),
    RangeKeyElement: attributeValueSchema
      .describe("Range component of a composite primary key.")
      .optional(),
  })
  .describe("Primary key that uniquely identifies an item.");

const tableNameSchema = z
  .string()
  .min(3)
  .max(255)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Table name: letters, digits, underscore, hyphen and period, 3-255 chars.");

const comparisonOperatorSchema = z
  .enum([
    "EQ",
    "NE",
    "IN",
    "LE",
    "LT",
    "GE",
    "GT",
    "BETWEEN",
    "NOT_NULL",
    "NULL",
    "CONTAINS",
    "NOT_CONTAINS",
    "BEGINS_WITH",
  ])
  .describe("Comparison operator applied to the attribute value list.");

const conditionSchema = z
  .object({
    AttributeValueList: z
      .array(attributeValueSchema)
      .describe("Values compared against the attribute.")
      .optional(),
    ComparisonOperator: comparisonOperatorSchema,
  })
  .describe("Attribute values plus a comparison operator.");

const returnValueSchema = z
  .enum(["NONE", "ALL_OLD", "UPDATED_OLD", "ALL_NEW", "UPDATED_NEW"])
  .describe("Which attribute values the write operation should return.");

const expectedAttributeMapSchema = z
  .record(
    attributeNameSchema,
    z
      .object({
        Value: attributeValueSchema
          .describe("Value the attribute must currently hold.")
          .optional(),
        Exists: z.boolean().describe("Whether the attribute must exist.").optional(),
      })
      .describe("Expected state of one attribute.")
  )
  .describe("Map of attribute name to its expected state for conditional writes.");

const attributeUpdatesSchema = z
  .record(
    attributeNameSchema,
    z
      .object({
        Value: attributeValueSchema.describe("New value for the attribute.").optional(),
        Action: z
          .enum(["ADD", "PUT", "DELETE"])
          .describe("How the value is applied to the attribute.")
          .optional(),
      })
      .describe("Update instruction for one attribute.")
  )
  .describe("Map of attribute name to its update instruction.");

const provisionedThroughputSchema = z
  .object({
    ReadCapacityUnits: z.number().int().min(1).describe("Reserved read capacity units."),
    WriteCapacityUnits: z.number().int().min(1).describe("Reserved write capacity units."),
  })
  .describe("Provisioned read and write capacity for a table.");

const keySchemaElementSchema = z
  .object({
    AttributeName: z.string().min(1).max(255).describe("Name of the key attribute."),
    AttributeType: z.enum(["S", "N", "B"]).describe("Scalar type of the key attribute."),
  })
  .describe("One element of a table key schema.");

const keySchemaDefinition = z
  .object({
    HashKeyElement: keySchemaElementSchema,
    RangeKeyElement: keySchemaElementSchema.optional(),
  })
  .describe("Hash or hash-and-range primary key definition of a table.");

const positiveIntSchema = z.number().int().min(1).describe("Strictly positive integer.");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in this page.")
  .optional();
const booleanObjectSchema = z.boolean().describe("Boolean flag.").optional();

const keysAndAttributesSchema = z
  .object({
    Keys: z.array(keySchema).min(1).max(100).describe("Primary keys to fetch."),
    AttributesToGet: z
      .array(attributeNameSchema)
      .min(1)
      .describe("Restrict the response to these attributes.")
      .optional(),
    ConsistentRead: z
      .boolean()
      .describe("Issue a strongly consistent read when true.")
      .optional(),
  })
  .describe("Keys and read options for one table in a batch get.");

const writeRequestSchema = z
  .object({
    PutRequest: z
      .object({ Item: attributeMapSchema.describe("Item to write.") })
      .describe("Container for a put request.")
      .optional(),
    DeleteRequest: z
      .object({ Key: keySchema.describe("Key of the item to delete.") })
      .describe("Container for a delete request.")
      .optional(),
  })
  .describe("Exactly one of PutRequest or DeleteRequest.");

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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DynamoDbClient) => Promise<unknown>;
}

let sharedClient: DynamoDbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DynamoDbClient {
  if (sharedClient === null) {
    sharedClient = new DynamoDbClient();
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
    handler: (input: unknown, client?: DynamoDbClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const TARGET = "/#X-Amz-Target=DynamoDB_20111205.";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetItem",
    description:
      "Retrieves attributes for multiple items from multiple tables using their primary keys.",
    method: "POST",
    path: `${TARGET}BatchGetItem`,
    inputSchema: z.object({
      RequestItems: z
        .record(tableNameSchema, keysAndAttributesSchema)
        .describe("Map of table name to the keys to fetch."),
    }),
    handler: (input, client) => client.batchGetItem(input as BatchGetItemInput),
  }),
  defineTool({
    name: "BatchWriteItem",
    description:
      "Executes a batch of put and delete requests for many tables in a single call.",
    method: "POST",
    path: `${TARGET}BatchWriteItem`,
    inputSchema: z.object({
      RequestItems: z
        .record(tableNameSchema, z.array(writeRequestSchema).min(1).max(25))
        .describe("Map of table name to write requests."),
    }),
    handler: (input, client) => client.batchWriteItem(input as BatchWriteItemInput),
  }),
  defineTool({
    name: "CreateTable",
    description:
      "Adds a new table to the account with a key schema and provisioned throughput.",
    method: "POST",
    path: `${TARGET}CreateTable`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      KeySchema: keySchemaDefinition,
      ProvisionedThroughput: provisionedThroughputSchema,
    }),
    handler: (input, client) => client.createTable(input as CreateTableInput),
  }),
  defineTool({
    name: "DeleteItem",
    description: "Deletes a single item in a table by primary key, optionally conditionally.",
    method: "POST",
    path: `${TARGET}DeleteItem`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      Key: keySchema,
      Expected: expectedAttributeMapSchema.optional(),
      ReturnValues: returnValueSchema.optional(),
    }),
    handler: (input, client) => client.deleteItem(input as DeleteItemInput),
  }),
  defineTool({
    name: "DeleteTable",
    description: "Deletes a table and all of its items.",
    method: "POST",
    path: `${TARGET}DeleteTable`,
    inputSchema: z.object({ TableName: tableNameSchema }),
    handler: (input, client) => client.deleteTable(input as DeleteTableInput),
  }),
  defineTool({
    name: "DescribeTable",
    description:
      "Retrieves information about the table, including its status, key schema and creation time.",
    method: "POST",
    path: `${TARGET}DescribeTable`,
    inputSchema: z.object({ TableName: tableNameSchema }),
    handler: (input, client) => client.describeTable(input as DescribeTableInput),
  }),
  defineTool({
    name: "GetItem",
    description: "Retrieves a set of attributes for the item that matches the primary key.",
    method: "POST",
    path: `${TARGET}GetItem`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      Key: keySchema,
      AttributesToGet: z
        .array(attributeNameSchema)
        .min(1)
        .describe("Restrict the response to these attributes.")
        .optional(),
      ConsistentRead: z
        .boolean()
        .describe("Issue a strongly consistent read when true.")
        .optional(),
    }),
    handler: (input, client) => client.getItem(input as GetItemInput),
  }),
  defineTool({
    name: "ListTables",
    description:
      "Retrieves a paginated list of table names created by the caller's account in the region.",
    method: "POST",
    path: `${TARGET}ListTables`,
    inputSchema: z.object({
      ExclusiveStartTableName: tableNameSchema
        .describe("Continue the list after this table name.")
        .optional(),
      Limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .describe("Maximum number of table names to return.")
        .optional(),
    }),
    handler: (input, client) => client.listTables(input as ListTablesInput),
  }),
  defineTool({
    name: "PutItem",
    description: "Creates a new item or replaces an existing item with a new one.",
    method: "POST",
    path: `${TARGET}PutItem`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      Item: attributeMapSchema,
      Expected: expectedAttributeMapSchema.optional(),
      ReturnValues: returnValueSchema.optional(),
    }),
    handler: (input, client) => client.putItem(input as PutItemInput),
  }),
  defineTool({
    name: "Query",
    description:
      "Gets items and attributes by composite primary key, narrowing the scope by range key.",
    method: "POST",
    path: `${TARGET}Query`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      HashKeyValue: attributeValueSchema.describe("Hash component of the composite key."),
      AttributesToGet: z
        .array(attributeNameSchema)
        .min(1)
        .describe("Restrict the response to these attributes.")
        .optional(),
      Limit: positiveIntSchema
        .describe("Maximum number of items to return in this page.")
        .optional(),
      ConsistentRead: z
        .boolean()
        .describe("Issue a strongly consistent read when true.")
        .optional(),
      Count: z
        .boolean()
        .describe("Return only a count of matching items when true.")
        .optional(),
      RangeKeyCondition: conditionSchema
        .describe("Filter applied to the range key.")
        .optional(),
      ScanIndexForward: z
        .boolean()
        .describe("Traverse the index forward (true) or backward (false).")
        .optional(),
      ExclusiveStartKey: keySchema
        .describe("Continue an earlier query after this key.")
        .optional(),
    }),
    handler: (input, client) => client.query(input as QueryInput),
  }),
  defineTool({
    name: "Scan",
    description: "Retrieves one or more items and their attributes by scanning a whole table.",
    method: "POST",
    path: `${TARGET}Scan`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      AttributesToGet: z
        .array(attributeNameSchema)
        .min(1)
        .describe("Restrict the response to these attributes.")
        .optional(),
      Limit: limitSchema,
      Count: booleanObjectSchema.describe("Return only a count of scanned items when true."),
      ScanFilter: z
        .record(attributeNameSchema, conditionSchema)
        .describe("Evaluates the scan results and returns only the desired values.")
        .optional(),
      ExclusiveStartKey: keySchema
        .describe("Continue an earlier scan after this key.")
        .optional(),
    }),
    handler: (input, client) => client.scan(input as ScanInput),
  }),
  defineTool({
    name: "UpdateItem",
    description: "Edits an existing item's attributes, optionally conditionally.",
    method: "POST",
    path: `${TARGET}UpdateItem`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      Key: keySchema,
      AttributeUpdates: attributeUpdatesSchema,
      Expected: expectedAttributeMapSchema.optional(),
      ReturnValues: returnValueSchema.optional(),
    }),
    handler: (input, client) => client.updateItem(input as UpdateItemInput),
  }),
  defineTool({
    name: "UpdateTable",
    description: "Updates the provisioned throughput for a table.",
    method: "POST",
    path: `${TARGET}UpdateTable`,
    inputSchema: z.object({
      TableName: tableNameSchema,
      ProvisionedThroughput: provisionedThroughputSchema,
    }),
    handler: (input, client) => client.updateTable(input as UpdateTableInput),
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

export type {
  AttributeMap,
  AttributeUpdates,
  Condition,
  ExpectedAttributeMap,
  Key,
  ReturnValue,
  TableName,
};
