/**
 * Semantic MCP server for AWS Lake Formation (2017-03-31).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LakeFormationClient,
  OPERATION_IDS,
  type JsonObject,
  type LakeFormationOperation,
  type QueryParams,
  type RequestOptions,
} from "./client";

const CATALOG_ID = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("The identifier for the Data Catalog. Defaults to the account ID.");
const RESOURCE_ARN = z.string().min(1).describe("The Amazon Resource Name (ARN) of the resource.");
const TRANSACTION_ID = z
  .string()
  .min(1)
  .max(255)
  .describe("An opaque identifier for a transaction.");
const OPTIONAL_TRANSACTION_ID = TRANSACTION_ID.optional();
const QUERY_ID = z.string().length(36).describe("The ID of the plan query operation.");
const NEXT_TOKEN = z
  .string()
  .max(4096)
  .optional()
  .describe("A continuation token from a previous truncated response.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of results to return.");
const PERMISSION_VALUES = [
  "ALL",
  "SELECT",
  "ALTER",
  "DROP",
  "DELETE",
  "INSERT",
  "DESCRIBE",
  "CREATE_DATABASE",
  "CREATE_TABLE",
  "DATA_LOCATION_ACCESS",
  "CREATE_LF_TAG",
  "ASSOCIATE",
  "GRANT_WITH_LF_TAG_EXPRESSION",
] as const;
const PERMISSIONS = z
  .array(z.enum(PERMISSION_VALUES))
  .describe("The permissions granted to the principal on the resource.");
const PRINCIPAL = z
  .object({
    DataLakePrincipalIdentifier: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("An identifier for the Lake Formation principal."),
  })
  .strict()
  .describe("The Lake Formation principal. Supported principals are IAM users or IAM roles.");
const RESOURCE = z
  .object({
    Catalog: z.record(z.unknown()).optional().describe("The catalog resource."),
    Database: z.record(z.unknown()).optional().describe("The database resource."),
    Table: z.record(z.unknown()).optional().describe("The table resource."),
    TableWithColumns: z.record(z.unknown()).optional().describe("The table with columns resource."),
    DataLocation: z.record(z.unknown()).optional().describe("The Amazon S3 data location."),
    DataCellsFilter: z.record(z.unknown()).optional().describe("A data cell filter."),
    LFTag: z.record(z.unknown()).optional().describe("The LF-tag key and values."),
    LFTagPolicy: z.record(z.unknown()).optional().describe("An LF-tag policy."),
  })
  .strict()
  .describe("A structure for the resource.");
const LF_TAG_KEY = z.string().min(1).max(128).describe("The key-name for the LF-tag.");
const TAG_VALUES = z
  .array(z.string().max(256))
  .min(1)
  .max(50)
  .describe("A list of possible values an attribute can take.");
const LF_TAG_PAIR = z
  .object({ CatalogId: CATALOG_ID, TagKey: LF_TAG_KEY, TagValues: TAG_VALUES })
  .strict()
  .describe("A structure containing an LF-tag key-value pair.");
const LF_TAGS = z
  .array(LF_TAG_PAIR)
  .min(1)
  .max(50)
  .describe("The LF-tags associated with the operation.");
const TABLE_DATA = z
  .object({
    TableCatalogId: z.string().min(1).max(255).describe("The ID of the catalog of the table."),
    DatabaseName: z.string().min(1).max(255).describe("A database in the Glue Data Catalog."),
    TableName: z.string().min(1).max(255).describe("A table in the database."),
    Name: z.string().min(1).max(255).describe("The name of the data cells filter."),
    RowFilter: z.record(z.unknown()).optional().describe("A PartiQL predicate."),
    ColumnNames: z.array(z.string().min(1)).optional().describe("Column names to include."),
    ColumnWildcard: z.record(z.unknown()).optional().describe("A wildcard with exclusions."),
    VersionId: z.string().min(1).max(255).optional().describe("The data cells filter version ID."),
  })
  .strict()
  .describe("A structure that describes certain columns on certain rows.");
const BATCH_ENTRY = z
  .object({
    Id: z.string().min(1).max(255).describe("A unique identifier for the batch entry."),
    Principal: PRINCIPAL.optional(),
    Resource: RESOURCE.optional(),
    Permissions: PERMISSIONS.optional(),
    PermissionsWithGrantOption: PERMISSIONS.optional(),
  })
  .strict()
  .describe("A permission to a resource granted by batch operation to the principal.");
const BATCH_ENTRIES = z
  .array(BATCH_ENTRY)
  .min(1)
  .max(20)
  .describe("A list of up to 20 entries for resource permissions.");
const VIRTUAL_OBJECT = z
  .object({
    Uri: z.string().min(1).max(1024).describe("The path to the Amazon S3 object."),
    ETag: z.string().min(1).max(255).optional().describe("The ETag of the Amazon S3 object."),
  })
  .strict()
  .describe("An object that defines an Amazon S3 object to be deleted if a transaction cancels.");
const FILTER_CONDITION = z
  .object({
    Field: z.enum(["RESOURCE_ARN", "ROLE_ARN", "LAST_MODIFIED"]).optional(),
    ComparisonOperator: z
      .enum([
        "EQ",
        "NE",
        "LE",
        "LT",
        "GE",
        "GT",
        "CONTAINS",
        "NOT_CONTAINS",
        "BEGINS_WITH",
        "IN",
        "BETWEEN",
      ])
      .optional(),
    StringValueList: z.array(z.string()).optional(),
  })
  .strict()
  .describe("A filter condition on a resource field.");
const DATA_LAKE_SETTINGS = z
  .object({
    DataLakeAdmins: z.array(PRINCIPAL).max(30).optional(),
    ReadOnlyAdmins: z.array(PRINCIPAL).max(30).optional(),
    CreateDatabaseDefaultPermissions: z.array(z.record(z.unknown())).optional(),
    CreateTableDefaultPermissions: z.array(z.record(z.unknown())).optional(),
    Parameters: z.record(z.string().max(512000)).optional(),
    TrustedResourceOwners: z.array(z.string()).optional(),
    AllowExternalDataFiltering: z.boolean().optional(),
    AllowFullTableExternalDataAccess: z.boolean().optional(),
    ExternalDataFilteringAllowList: z.array(PRINCIPAL).max(30).optional(),
    AuthorizedSessionTagValueList: z.array(z.string()).optional(),
  })
  .strict()
  .describe("A structure representing the data lake administrators and default permissions.");
const SEARCH_TAG = z
  .object({ TagKey: LF_TAG_KEY, TagValues: TAG_VALUES })
  .strict()
  .describe("An LF-tag condition used in a search expression.");
const AUDIT_CONTEXT = z
  .object({ AdditionalAuditContext: z.string().max(2048).optional() })
  .strict()
  .describe("Auditing information for the privileged API.")
  .optional();
const PERMISSION_TYPES = z
  .array(
    z.enum([
      "COLUMN_PERMISSION",
      "CELL_FILTER_PERMISSION",
      "NESTED_PERMISSION",
      "NESTED_CELL_PERMISSION",
    ])
  )
  .min(1)
  .max(255)
  .optional()
  .describe("A list of supported permission types.");
const DURATION_SECONDS = z
  .number()
  .int()
  .min(900)
  .max(43200)
  .optional()
  .describe("The time period, in seconds, for the temporary credentials.");
const QUERY_PLANNING_CONTEXT = z
  .object({
    CatalogId: z.string().min(1).max(255).optional(),
    DatabaseName: z.string().min(1).describe("The database containing the table."),
    QueryAsOfTime: z.string().optional().describe("The time as of when to read the table contents."),
    QueryParameters: z.record(z.string()).optional().describe("A map of query parameters."),
    TransactionId: z.string().min(1).max(255).optional().describe("The transaction ID to read at."),
  })
  .strict()
  .describe("A structure containing information about the query plan.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LakeFormationClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<LakeFormationOperation, ToolMeta> = {
  AddLFTagsToResource: {
    summary: "Attaches one or more LF-tags to an existing resource.",
    shape: { CatalogId: CATALOG_ID, Resource: RESOURCE, LFTags: LF_TAGS },
  },
  AssumeDecoratedRoleWithSAML: {
    summary: "Assumes an IAM role decorated as the SAML user from a SAML assertion.",
    shape: {
      SAMLAssertion: z.string().min(4).max(100000).describe("Base64 encoded SAML assertion."),
      RoleArn: z.string().min(1).describe("The IAM role to assume."),
      PrincipalArn: z.string().min(1).describe("The ARN of the SAML provider in IAM."),
      DurationSeconds: z.number().int().min(900).max(43200).optional(),
    },
  },
  BatchGrantPermissions: {
    summary: "Grants permissions to the principal for up to 20 resource entries.",
    shape: { CatalogId: CATALOG_ID, Entries: BATCH_ENTRIES },
  },
  BatchRevokePermissions: {
    summary: "Revokes permissions from the principal for up to 20 resource entries.",
    shape: { CatalogId: CATALOG_ID, Entries: BATCH_ENTRIES },
  },
  CancelTransaction: {
    summary: "Attempts to cancel the specified transaction.",
    shape: { TransactionId: TRANSACTION_ID },
  },
  CommitTransaction: {
    summary: "Attempts to commit the specified transaction.",
    shape: { TransactionId: TRANSACTION_ID },
  },
  CreateDataCellsFilter: {
    summary: "Creates a data cell filter granting access to certain columns and rows.",
    shape: { TableData: TABLE_DATA },
  },
  CreateLFTag: {
    summary: "Creates an LF-tag with the specified name and values.",
    shape: { CatalogId: CATALOG_ID, TagKey: LF_TAG_KEY, TagValues: TAG_VALUES },
  },
  DeleteDataCellsFilter: {
    summary: "Deletes a data cell filter.",
    shape: {
      TableCatalogId: z.string().min(1).max(255).optional(),
      DatabaseName: z.string().min(1).max(255).optional(),
      TableName: z.string().min(1).max(255).optional(),
      Name: z.string().min(1).max(255).optional(),
    },
  },
  DeleteLFTag: {
    summary: "Deletes the specified LF-tag given a key name.",
    shape: { CatalogId: CATALOG_ID, TagKey: LF_TAG_KEY },
  },
  DeleteObjectsOnCancel: {
    summary: "Lists Amazon S3 objects to delete automatically if a transaction cancels.",
    shape: {
      CatalogId: CATALOG_ID,
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      TransactionId: TRANSACTION_ID,
      Objects: z.array(VIRTUAL_OBJECT).min(1).max(100),
    },
  },
  DeregisterResource: {
    summary: "Deregisters the resource as managed by the Data Catalog.",
    shape: { ResourceArn: RESOURCE_ARN },
  },
  DescribeResource: {
    summary: "Retrieves the current data access role for a registered resource.",
    shape: { ResourceArn: RESOURCE_ARN },
  },
  DescribeTransaction: {
    summary: "Returns the details of a single transaction.",
    shape: { TransactionId: TRANSACTION_ID },
  },
  ExtendTransaction: {
    summary: "Marks a transaction as still active so it is not aborted as idle.",
    shape: { TransactionId: OPTIONAL_TRANSACTION_ID },
  },
  GetDataCellsFilter: {
    summary: "Returns a data cells filter.",
    shape: {
      TableCatalogId: z.string().min(1).max(255),
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      Name: z.string().min(1).max(255),
    },
  },
  GetDataLakeSettings: {
    summary: "Retrieves the data lake administrators of a managed data lake.",
    shape: { CatalogId: CATALOG_ID },
  },
  GetEffectivePermissionsForPath: {
    summary: "Returns the permissions for a resource located at an Amazon S3 path.",
    shape: {
      CatalogId: CATALOG_ID,
      ResourceArn: RESOURCE_ARN,
      NextToken: NEXT_TOKEN,
      MaxResults: MAX_RESULTS,
    },
  },
  GetLFTag: {
    summary: "Returns an LF-tag definition.",
    shape: { CatalogId: CATALOG_ID, TagKey: LF_TAG_KEY },
  },
  GetQueryState: {
    summary: "Returns the state of a query previously submitted.",
    shape: { QueryId: QUERY_ID },
  },
  GetQueryStatistics: {
    summary: "Retrieves statistics on the planning and execution of a query.",
    shape: { QueryId: QUERY_ID },
  },
  GetResourceLFTags: {
    summary: "Returns the LF-tags applied to a resource.",
    shape: {
      CatalogId: CATALOG_ID,
      Resource: RESOURCE,
      ShowAssignedLFTags: z.boolean().optional().describe("Whether to show the assigned LF-tags."),
    },
  },
  GetTableObjects: {
    summary: "Returns the Amazon S3 objects that make up a governed table.",
    shape: {
      CatalogId: CATALOG_ID,
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      TransactionId: OPTIONAL_TRANSACTION_ID,
      QueryAsOfTime: z.string().optional().describe("The time as of when to read the table."),
      PartitionPredicate: z.string().max(2048).optional(),
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
  },
  GetTemporaryGluePartitionCredentials: {
    summary: "Vends temporary credentials scoped down to a single table partition.",
    shape: {
      TableArn: RESOURCE_ARN,
      Partition: z
        .record(z.unknown())
        .describe("A list of partition values identifying a single partition."),
      Permissions: PERMISSIONS.optional(),
      DurationSeconds: DURATION_SECONDS,
      AuditContext: AUDIT_CONTEXT,
      SupportedPermissionTypes: PERMISSION_TYPES,
    },
  },
  GetTemporaryGlueTableCredentials: {
    summary: "Vends temporary credentials scoped down to a single table prefix.",
    shape: {
      TableArn: RESOURCE_ARN,
      Permissions: PERMISSIONS.optional(),
      DurationSeconds: DURATION_SECONDS,
      AuditContext: AUDIT_CONTEXT,
      SupportedPermissionTypes: PERMISSION_TYPES,
    },
  },
  GetWorkUnitResults: {
    summary: "Returns the work units resulting from a query.",
    shape: {
      QueryId: QUERY_ID,
      WorkUnitId: z.number().int().min(0).describe("The work unit ID for which to get results."),
      WorkUnitToken: z
        .string()
        .min(1)
        .describe("A work token used to query the execution service."),
    },
  },
  GetWorkUnits: {
    summary: "Retrieves the work units generated by StartQueryPlanning.",
    shape: {
      NextToken: NEXT_TOKEN,
      PageSize: z.number().int().min(1).max(1000).optional(),
      QueryId: QUERY_ID,
    },
  },
  GrantPermissions: {
    summary: "Grants permissions to the principal to access metadata and data.",
    shape: {
      CatalogId: CATALOG_ID,
      Principal: PRINCIPAL,
      Resource: RESOURCE,
      Permissions: PERMISSIONS,
      PermissionsWithGrantOption: PERMISSIONS.optional(),
    },
  },
  ListDataCellsFilter: {
    summary: "Lists all the data cell filters on a table.",
    shape: {
      Table: z.record(z.unknown()).optional().describe("A table in the Glue Data Catalog."),
      NextToken: NEXT_TOKEN,
      MaxResults: MAX_RESULTS,
    },
  },
  ListLFTags: {
    summary: "Lists LF-tags that the requester has permission to view.",
    shape: {
      CatalogId: CATALOG_ID,
      ResourceShareType: z.enum(["FOREIGN", "ALL"]).optional(),
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
  },
  ListPermissions: {
    summary: "Returns the principal permissions on a resource, filtered by caller.",
    shape: {
      CatalogId: CATALOG_ID,
      Principal: PRINCIPAL.optional(),
      ResourceType: z
        .enum([
          "CATALOG",
          "DATABASE",
          "TABLE",
          "DATA_LOCATION",
          "LF_TAG",
          "LF_TAG_POLICY",
          "LF_TAG_POLICY_DATABASE",
          "LF_TAG_POLICY_TABLE",
        ])
        .optional(),
      Resource: RESOURCE.optional(),
      NextToken: NEXT_TOKEN,
      MaxResults: MAX_RESULTS,
      IncludeRelated: z.string().min(1).max(5).optional(),
    },
  },
  ListResources: {
    summary: "Lists the resources registered to be managed by the Data Catalog.",
    shape: {
      FilterConditionList: z.array(FILTER_CONDITION).min(1).max(20).optional(),
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
  },
  ListTableStorageOptimizers: {
    summary: "Returns the configuration of storage optimizers for a table.",
    shape: {
      CatalogId: CATALOG_ID,
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      StorageOptimizerType: z.enum(["COMPACTION", "GARBAGE_COLLECTION", "ALL"]).optional(),
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
  },
  ListTransactions: {
    summary: "Returns metadata about transactions and their status.",
    shape: {
      CatalogId: CATALOG_ID,
      StatusFilter: z.enum(["ALL", "COMPLETED", "ACTIVE", "COMMITTED", "ABORTED"]).optional(),
      MaxResults: MAX_RESULTS,
      NextToken: NEXT_TOKEN,
    },
  },
  PutDataLakeSettings: {
    summary: "Sets the list of data lake administrators.",
    shape: { CatalogId: CATALOG_ID, DataLakeSettings: DATA_LAKE_SETTINGS },
  },
  RegisterResource: {
    summary: "Registers the resource as managed by the Data Catalog.",
    shape: {
      ResourceArn: RESOURCE_ARN,
      UseServiceLinkedRole: z.boolean().optional().describe("Use the service-linked IAM role."),
      RoleArn: z.string().min(1).optional().describe("The role that registers the resource."),
      WithFederation: z.boolean().optional().describe("Whether the resource is federated."),
    },
  },
  RemoveLFTagsFromResource: {
    summary: "Removes an LF-tag from a database, table or column resource.",
    shape: { CatalogId: CATALOG_ID, Resource: RESOURCE, LFTags: LF_TAGS },
  },
  RevokePermissions: {
    summary: "Revokes permissions from the principal to access metadata and data.",
    shape: {
      CatalogId: CATALOG_ID,
      Principal: PRINCIPAL,
      Resource: RESOURCE,
      Permissions: PERMISSIONS,
      PermissionsWithGrantOption: PERMISSIONS.optional(),
    },
  },
  SearchDatabasesByLFTags: {
    summary: "Searches DATABASE resources by LF-tag conditions.",
    shape: {
      NextToken: NEXT_TOKEN,
      MaxResults: z.number().int().min(1).max(100).optional(),
      CatalogId: CATALOG_ID,
      Expression: z.array(SEARCH_TAG).describe("Conditions to search for in database resources."),
    },
  },
  SearchTablesByLFTags: {
    summary: "Searches TABLE resources by LF-tags.",
    shape: {
      NextToken: NEXT_TOKEN,
      MaxResults: z.number().int().min(1).max(100).optional(),
      CatalogId: CATALOG_ID,
      Expression: z.array(SEARCH_TAG).describe("Conditions to search for in table resources."),
    },
  },
  StartQueryPlanning: {
    summary: "Submits a request to process a PartiQL query statement.",
    shape: {
      QueryPlanningContext: QUERY_PLANNING_CONTEXT,
      QueryString: z.string().min(1).describe("A PartiQL query statement."),
    },
  },
  StartTransaction: {
    summary: "Starts a new transaction and returns its transaction ID.",
    shape: { TransactionType: z.enum(["READ_AND_WRITE", "READ_ONLY"]).optional() },
  },
  UpdateDataCellsFilter: {
    summary: "Updates a data cell filter.",
    shape: { TableData: TABLE_DATA },
  },
  UpdateLFTag: {
    summary: "Updates the list of possible values for an LF-tag key.",
    shape: {
      CatalogId: CATALOG_ID,
      TagKey: LF_TAG_KEY,
      TagValuesToDelete: TAG_VALUES.optional(),
      TagValuesToAdd: TAG_VALUES.optional(),
    },
  },
  UpdateResource: {
    summary: "Updates the data access role used for a registered resource.",
    shape: {
      RoleArn: z.string().min(1).describe("The new role to use for the resource."),
      ResourceArn: RESOURCE_ARN,
      WithFederation: z.boolean().optional(),
    },
  },
  UpdateTableObjects: {
    summary: "Updates the manifest of Amazon S3 objects of a governed table.",
    shape: {
      CatalogId: CATALOG_ID,
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      TransactionId: OPTIONAL_TRANSACTION_ID,
      WriteOperations: z.array(z.record(z.unknown())).min(1).max(100),
    },
  },
  UpdateTableStorageOptimizer: {
    summary: "Updates the configuration of the storage optimizers for a table.",
    shape: {
      CatalogId: CATALOG_ID,
      DatabaseName: z.string().min(1).max(255),
      TableName: z.string().min(1).max(255),
      StorageOptimizerConfig: z.record(z.record(z.string())),
    },
  },
};

/** Copies defined entries of a validated tool input into the request body. */
export function toRequestBody(input: JsonObject): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    body[key] = value;
  }
  return body;
}

/** Lifts pagination fields into the query string used by the OpenAPI paths. */
export function toQueryParams(body: JsonObject): QueryParams {
  const query: QueryParams = {};
  for (const key of ["MaxResults", "NextToken", "PageSize"]) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

type SdkMethod = (input: JsonObject, options?: RequestOptions) => Promise<unknown>;

/**
 * Dispatches one operation to the matching typed SDK client method. The
 * operation id and the method name differ only in the case of the first
 * character, which is what the OpenAPI document defines.
 */
function invokeOperation(
  client: LakeFormationClient,
  operationId: LakeFormationOperation,
  body: JsonObject,
  options: RequestOptions
): Promise<unknown> {
  const methodName = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
  const methods = client as unknown as Record<string, SdkMethod>;
  const method = methods[methodName];
  if (typeof method !== "function") {
    throw new Error(`SDK client has no method for ${operationId}`);
  }
  return method.call(client, body, options);
}

let sharedClient: LakeFormationClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LakeFormationClient {
  if (sharedClient === null) {
    sharedClient = new LakeFormationClient();
  }
  return sharedClient;
}

function buildTool(operationId: LakeFormationOperation): McpTool {
  const meta = OPERATION_META[operationId];
  const schema = z.object(meta.shape).strict();
  return {
    name: operationId,
    description: `${meta.summary} Calls POST /${operationId}.`,
    method: "POST",
    path: `/${operationId}`,
    inputSchema: schema,
    handler: (input: unknown, client?: LakeFormationClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const body = toRequestBody(parsed);
      return invokeOperation(active, operationId, body, { query: toQueryParams(body) });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LakeFormationClient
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
