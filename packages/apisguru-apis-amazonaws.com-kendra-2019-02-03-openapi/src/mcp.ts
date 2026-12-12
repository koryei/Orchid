import { z } from "zod";
import { ApiError, KendraClient, OPERATION_IDS, TARGET_PREFIX, type KendraResult } from "./client";
import { redactSecrets } from "./guard";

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

/** Semantic MCP server exposing every operation of Amazon Kendra. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-kendra-2019-02-03-openapi";
const SERVER_VERSION = "2019-02-03";

/** Deepest JSON value the MCP schema accepts (guards against deep-nesting DoS). */
const MAX_JSON_DEPTH = 32;

/** Largest JSON value the MCP schema accepts (guards against oversized payloads). */
const MAX_JSON_NODES = 50_000;

/** Keys that would pollute a prototype if a parsed payload were merged blindly. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function assertJsonShape(value: unknown): void {
  let nodes = 0;
  const walk = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON value is too large");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON value is nested too deeply");
    }
    if (current === null || typeof current !== "object") {
      return;
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        walk(entry, depth + 1);
      }
      return;
    }
    for (const key of Object.keys(current)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt blocked: ${key}`);
      }
      walk((current as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
}

/** Arbitrary JSON value used for the loosely typed AWS JSON 1.1 members. */
const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

/** Bounded JSON value: shape-checked before it is accepted by any tool. */
const boundedJson: z.ZodType<unknown> = jsonValue.superRefine((value: unknown, ctx: z.RefinementCtx) => {
  try {
    assertJsonShape(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "Invalid JSON value",
    });
  }
});

const jsonObject: z.ZodType<Record<string, unknown>> = z.record(boundedJson);

const indexId = z.string().min(1).max(36).describe("The identifier of the index");
const resourceId = z
  .string()
  .min(1)
  .max(100)
  .describe("The identifier of the resource (index, data source, FAQ, thesaurus, experience)");
const name = z.string().min(1).max(1000).describe("A name for the resource");
const description = z.string().max(1000).describe("A description for the resource");
const roleArn = z.string().min(1).max(1284).describe("The Amazon Resource Name (ARN) of an IAM role");
const resourceArn = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the index, FAQ or data source");
const queryText = z.string().min(1).max(1000).describe("The input query text");
const groupId = z.string().min(1).max(1024).describe("The identifier of the group");
const orderingId = z
  .number()
  .int()
  .min(0)
  .describe("The timestamp identifier used for the latest PUT or DELETE action");
const queryId = z.string().min(1).max(36).describe("The identifier of the query");
const clientToken = z
  .string()
  .min(1)
  .max(100)
  .describe("Idempotency token; repeated calls with the same token create one resource");
const nextToken = z
  .string()
  .min(1)
  .max(800)
  .describe("Pagination token from a previous truncated response");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The maximum number of results to return");
const s3Path = z
  .object({
    Bucket: z.string().min(3).max(63).describe("The name of the S3 bucket"),
    Key: z.string().min(1).max(1024).describe("The path of the file in the S3 bucket"),
  })
  .strict()
  .describe("The path to a file in an S3 bucket");

/** Member schemas shared by several request bodies. */
const MEMBERS: Readonly<Record<string, z.ZodTypeAny>> = {
  Id: resourceId,
  IndexId: indexId,
  Name: name,
  Description: description,
  RoleArn: roleArn,
  ResourceARN: resourceArn,
  QueryText: queryText,
  QueryId: queryId,
  GroupId: groupId,
  OrderingId: orderingId,
  ClientToken: clientToken,
  NextToken: nextToken,
  MaxResults: maxResults,
  S3Path: s3Path,
  SourceS3Path: s3Path,
  EntityList: z.array(jsonObject).describe("The users or groups in your identity source"),
  EntityIds: z.array(z.string().min(1).max(2048)).describe("The identifiers of users or groups"),
  Personas: z.array(jsonObject).describe("The personas that define the permissions of users"),
  DocumentIdList: z.array(z.string().min(1).max(2048)).describe("Identifiers of documents"),
  DocumentInfoList: z.array(jsonObject).describe("The documents to get the status for"),
  Documents: z.array(jsonObject).min(1).max(10).describe("One or more documents to add"),
  FeaturedResultsSetIds: z
    .array(z.string().min(1).max(36))
    .describe("The identifiers of the featured results sets"),
  FeaturedResultsSetId: z.string().min(1).max(36).describe("The identifier of the featured set"),
  FeaturedResultsSetName: z
    .string()
    .min(1)
    .max(1000)
    .describe("A name for the set of featured results"),
  Tags: z.array(jsonObject).max(200).describe("A list of key-value pairs that identify a resource"),
  TagKeys: z.array(z.string().min(1).max(128)).max(200).describe("The keys of the tags to remove"),
  GroupMembers: jsonObject.describe("The users or sub groups that belong to the group"),
  Type: z.string().min(1).describe("The type of data source repository, for example SHAREPOINT"),
  Interval: z
    .enum([
      "THIS_WEEK",
      "ONE_WEEK_AGO",
      "TWO_WEEKS_AGO",
      "THIS_MONTH",
      "ONE_MONTH_AGO",
      "TWO_MONTHS_AGO",
    ])
    .describe("The time interval to get search metrics data for"),
  MetricType: z
    .enum(["QUERIES_BY_COUNT", "QUERIES_BY_ZERO_CLICK_RATE", "QUERIES_BY_ZERO_RESULT_RATE"])
    .describe("The metric you want to retrieve"),
  PageNumber: z.number().int().min(1).max(100).describe("The page of results to return"),
  PageSize: z.number().int().min(1).max(100).describe("The number of results per page"),
  AttributeFilter: jsonObject.describe("The document field/attribute filter for the search"),
  RequestedDocumentAttributes: z
    .array(z.string().min(1).max(2048))
    .describe("The document fields to include in the response"),
  Facets: z.array(jsonObject).describe("The document fields/attributes for faceted search"),
  QueryResultTypeFilter: z
    .enum(["DOCUMENT", "QUESTION_ANSWER", "ANSWER"])
    .describe("The type of query result to return"),
  DocumentRelevanceOverrideConfigurations: z
    .array(jsonObject)
    .describe("The relevance tuning overrides for document fields"),
  SortingConfiguration: jsonObject.describe("How the query results are sorted"),
  UserContext: jsonObject.describe("The user context token or user and group information"),
  VisitorId: z
    .string()
    .min(1)
    .max(256)
    .describe("A unique identifier for a specific user, such as a GUID"),
  SpellCorrectionConfiguration: jsonObject.describe(
    "Enables suggested spell corrections for queries"
  ),
  MaxSuggestionsCount: z
    .number()
    .int()
    .min(1)
    .max(20)
    .describe("The maximum number of query suggestions to show"),
};

/** One MCP tool declaration: its operation and its required/optional members. */
interface OperationSpec {
  readonly operationId: string;
  readonly toolName: string;
  readonly description: string;
  readonly required: readonly string[];
  readonly optional?: readonly string[];
}

const OPERATIONS: readonly OperationSpec[] = [
  {
    operationId: "AssociateEntitiesToExperience",
    toolName: "associate_entities_to_experience",
    description: "Grants users or groups in your identity source access to an experience.",
    required: ["Id", "IndexId", "EntityList"],
  },
  {
    operationId: "AssociatePersonasToEntities",
    toolName: "associate_personas_to_entities",
    description:
      "Defines the specific permissions of users or groups with access to an experience.",
    required: ["Id", "IndexId", "Personas"],
  },
  {
    operationId: "BatchDeleteDocument",
    toolName: "batch_delete_document",
    description: "Removes one or more documents from an index.",
    required: ["IndexId", "DocumentIdList"],
    optional: ["DataSourceSyncJobMetricTarget"],
  },
  {
    operationId: "BatchDeleteFeaturedResultsSet",
    toolName: "batch_delete_featured_results_set",
    description: "Removes one or more sets of featured results.",
    required: ["IndexId", "FeaturedResultsSetIds"],
  },
  {
    operationId: "BatchGetDocumentStatus",
    toolName: "batch_get_document_status",
    description: "Returns the indexing status for one or more documents.",
    required: ["IndexId", "DocumentInfoList"],
  },
  {
    operationId: "BatchPutDocument",
    toolName: "batch_put_document",
    description: "Adds one or more documents to an index.",
    required: ["IndexId", "Documents"],
    optional: ["RoleArn", "CustomDocumentEnrichmentConfiguration"],
  },
  {
    operationId: "ClearQuerySuggestions",
    toolName: "clear_query_suggestions",
    description: "Clears existing query suggestions from an index.",
    required: ["IndexId"],
  },
  {
    operationId: "CreateAccessControlConfiguration",
    toolName: "create_access_control_configuration",
    description: "Creates an access configuration for your documents.",
    required: ["IndexId", "Name"],
    optional: ["Description", "AccessControlList", "HierarchicalAccessControlList", "ClientToken"],
  },
  {
    operationId: "CreateDataSource",
    toolName: "create_data_source",
    description: "Creates a data source connector for an index.",
    required: ["Name", "IndexId", "Type"],
    optional: [
      "Configuration",
      "VpcConfiguration",
      "Description",
      "Schedule",
      "RoleArn",
      "Tags",
      "ClientToken",
      "LanguageCode",
      "CustomDocumentEnrichmentConfiguration",
    ],
  },
  {
    operationId: "CreateExperience",
    toolName: "create_experience",
    description: "Creates a search application experience.",
    required: ["Name", "IndexId"],
    optional: ["RoleArn", "Configuration", "Description", "ClientToken"],
  },
  {
    operationId: "CreateFaq",
    toolName: "create_faq",
    description: "Creates a set of frequently asked questions from a file stored in S3.",
    required: ["IndexId", "Name", "S3Path", "RoleArn"],
    optional: ["Description", "Tags", "FileFormat", "ClientToken", "LanguageCode"],
  },
  {
    operationId: "CreateFeaturedResultsSet",
    toolName: "create_featured_results_set",
    description: "Creates a set of featured results displayed at the top of the search page.",
    required: ["IndexId", "FeaturedResultsSetName"],
    optional: ["Description", "ClientToken", "Status", "QueryTexts", "FeaturedDocuments", "Tags"],
  },
  {
    operationId: "CreateIndex",
    toolName: "create_index",
    description: "Creates an Amazon Kendra index.",
    required: ["Name", "RoleArn"],
    optional: [
      "Edition",
      "ServerSideEncryptionConfiguration",
      "Description",
      "ClientToken",
      "Tags",
      "UserTokenConfigurations",
      "UserContextPolicy",
      "UserGroupResolutionConfiguration",
    ],
  },
  {
    operationId: "CreateQuerySuggestionsBlockList",
    toolName: "create_query_suggestions_block_list",
    description: "Creates a block list to exclude certain queries from suggestions.",
    required: ["IndexId", "Name", "SourceS3Path", "RoleArn"],
    optional: ["Description", "ClientToken", "Tags"],
  },
  {
    operationId: "CreateThesaurus",
    toolName: "create_thesaurus",
    description: "Creates a thesaurus for an index.",
    required: ["IndexId", "Name", "RoleArn", "SourceS3Path"],
    optional: ["Description", "Tags", "ClientToken"],
  },
  {
    operationId: "DeleteAccessControlConfiguration",
    toolName: "delete_access_control_configuration",
    description: "Deletes an access control configuration from an index.",
    required: ["IndexId", "Id"],
  },
  {
    operationId: "DeleteDataSource",
    toolName: "delete_data_source",
    description: "Deletes a data source connector.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DeleteExperience",
    toolName: "delete_experience",
    description: "Deletes a search application experience.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DeleteFaq",
    toolName: "delete_faq",
    description: "Removes an FAQ from an index.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DeleteIndex",
    toolName: "delete_index",
    description: "Deletes an existing Amazon Kendra index.",
    required: ["Id"],
  },
  {
    operationId: "DeletePrincipalMapping",
    toolName: "delete_principal_mapping",
    description: "Deletes a group so that its users and sub groups lose access to its documents.",
    required: ["IndexId", "GroupId"],
    optional: ["DataSourceId", "OrderingId"],
  },
  {
    operationId: "DeleteQuerySuggestionsBlockList",
    toolName: "delete_query_suggestions_block_list",
    description: "Deletes a block list used for query suggestions for an index.",
    required: ["IndexId", "Id"],
  },
  {
    operationId: "DeleteThesaurus",
    toolName: "delete_thesaurus",
    description: "Deletes an existing Amazon Kendra thesaurus.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DescribeAccessControlConfiguration",
    toolName: "describe_access_control_configuration",
    description: "Gets information about an access control configuration.",
    required: ["IndexId", "Id"],
  },
  {
    operationId: "DescribeDataSource",
    toolName: "describe_data_source",
    description: "Gets information about a data source connector.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DescribeExperience",
    toolName: "describe_experience",
    description: "Gets information about your search application experience.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DescribeFaq",
    toolName: "describe_faq",
    description: "Gets information about an FAQ list.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DescribeFeaturedResultsSet",
    toolName: "describe_featured_results_set",
    description: "Gets information about a set of featured results.",
    required: ["IndexId", "FeaturedResultsSetId"],
  },
  {
    operationId: "DescribeIndex",
    toolName: "describe_index",
    description: "Gets information about an existing index.",
    required: ["Id"],
  },
  {
    operationId: "DescribePrincipalMapping",
    toolName: "describe_principal_mapping",
    description: "Describes the processing of PUT and DELETE actions that map users to groups.",
    required: ["IndexId", "GroupId"],
    optional: ["DataSourceId"],
  },
  {
    operationId: "DescribeQuerySuggestionsBlockList",
    toolName: "describe_query_suggestions_block_list",
    description: "Gets information about a block list used for query suggestions.",
    required: ["IndexId", "Id"],
  },
  {
    operationId: "DescribeQuerySuggestionsConfig",
    toolName: "describe_query_suggestions_config",
    description: "Gets the query suggestion settings of an index.",
    required: ["IndexId"],
  },
  {
    operationId: "DescribeThesaurus",
    toolName: "describe_thesaurus",
    description: "Gets information about an existing thesaurus.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "DisassociateEntitiesFromExperience",
    toolName: "disassociate_entities_from_experience",
    description: "Prevents users or groups from accessing your experience.",
    required: ["Id", "IndexId", "EntityList"],
  },
  {
    operationId: "DisassociatePersonasFromEntities",
    toolName: "disassociate_personas_from_entities",
    description: "Removes the permissions of users or groups in your experience.",
    required: ["Id", "IndexId", "EntityIds"],
  },
  {
    operationId: "GetQuerySuggestions",
    toolName: "get_query_suggestions",
    description: "Fetches the queries that are suggested to your users.",
    required: ["IndexId", "QueryText"],
    optional: ["MaxSuggestionsCount", "SuggestionTypes", "AttributeSuggestionsConfig"],
  },
  {
    operationId: "GetSnapshots",
    toolName: "get_snapshots",
    description: "Retrieves search metrics data for an index.",
    required: ["IndexId", "Interval", "MetricType"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListAccessControlConfigurations",
    toolName: "list_access_control_configurations",
    description: "Lists the access control configurations for an index.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListDataSourceSyncJobs",
    toolName: "list_data_source_sync_jobs",
    description: "Gets statistics about synchronizing a data source connector.",
    required: ["Id", "IndexId"],
    optional: ["NextToken", "MaxResults", "StartTimeFilter", "StatusFilter"],
  },
  {
    operationId: "ListDataSources",
    toolName: "list_data_sources",
    description: "Lists the data source connectors that you have created.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListEntityPersonas",
    toolName: "list_entity_personas",
    description: "Lists specific permissions of users and groups with access to your experience.",
    required: ["Id", "IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListExperienceEntities",
    toolName: "list_experience_entities",
    description: "Lists users or groups that are granted access to your experience.",
    required: ["Id", "IndexId"],
    optional: ["NextToken"],
  },
  {
    operationId: "ListExperiences",
    toolName: "list_experiences",
    description: "Lists one or more Amazon Kendra experiences.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListFaqs",
    toolName: "list_faqs",
    description: "Gets a list of FAQ lists associated with an index.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListFeaturedResultsSets",
    toolName: "list_featured_results_sets",
    description: "Lists all your sets of featured results for a given index.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListGroupsOlderThanOrderingId",
    toolName: "list_groups_older_than_ordering_id",
    description: "Lists groups mapped to users before a given ordering or timestamp identifier.",
    required: ["IndexId", "OrderingId"],
    optional: ["DataSourceId", "NextToken", "MaxResults"],
  },
  {
    operationId: "ListIndices",
    toolName: "list_indices",
    description: "Lists the Amazon Kendra indexes that you created.",
    required: [],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListQuerySuggestionsBlockLists",
    toolName: "list_query_suggestions_block_lists",
    description: "Lists the block lists used for query suggestions for an index.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "ListTagsForResource",
    toolName: "list_tags_for_resource",
    description: "Gets a list of tags associated with a specified resource.",
    required: ["ResourceARN"],
  },
  {
    operationId: "ListThesauri",
    toolName: "list_thesauri",
    description: "Lists the thesauri for an index.",
    required: ["IndexId"],
    optional: ["NextToken", "MaxResults"],
  },
  {
    operationId: "PutPrincipalMapping",
    toolName: "put_principal_mapping",
    description: "Maps users to their groups so that you only need to provide the user ID.",
    required: ["IndexId", "GroupId", "GroupMembers"],
    optional: ["DataSourceId", "OrderingId", "RoleArn"],
  },
  {
    operationId: "Query",
    toolName: "query",
    description: "Searches an index given an input query.",
    required: ["IndexId"],
    optional: [
      "QueryText",
      "AttributeFilter",
      "Facets",
      "RequestedDocumentAttributes",
      "QueryResultTypeFilter",
      "DocumentRelevanceOverrideConfigurations",
      "PageNumber",
      "PageSize",
      "SortingConfiguration",
      "UserContext",
      "VisitorId",
      "SpellCorrectionConfiguration",
    ],
  },
  {
    operationId: "Retrieve",
    toolName: "retrieve",
    description: "Retrieves relevant passages or text excerpts given an input query.",
    required: ["IndexId", "QueryText"],
    optional: [
      "AttributeFilter",
      "RequestedDocumentAttributes",
      "DocumentRelevanceOverrideConfigurations",
      "PageNumber",
      "PageSize",
      "UserContext",
    ],
  },
  {
    operationId: "StartDataSourceSyncJob",
    toolName: "start_data_source_sync_job",
    description: "Starts a synchronization job for a data source connector.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "StopDataSourceSyncJob",
    toolName: "stop_data_source_sync_job",
    description: "Stops a synchronization job that is currently running.",
    required: ["Id", "IndexId"],
  },
  {
    operationId: "SubmitFeedback",
    toolName: "submit_feedback",
    description: "Provides feedback to Amazon Kendra to improve the performance of your index.",
    required: ["IndexId", "QueryId"],
    optional: ["ClickFeedbackItems", "RelevanceFeedbackItems"],
  },
  {
    operationId: "TagResource",
    toolName: "tag_resource",
    description: "Adds the specified tag to the specified index, FAQ or data source resource.",
    required: ["ResourceARN", "Tags"],
  },
  {
    operationId: "UntagResource",
    toolName: "untag_resource",
    description: "Removes a tag from an index, FAQ or data source.",
    required: ["ResourceARN", "TagKeys"],
  },
  {
    operationId: "UpdateAccessControlConfiguration",
    toolName: "update_access_control_configuration",
    description: "Updates an access control configuration for your documents in an index.",
    required: ["IndexId", "Id"],
    optional: [
      "Name",
      "Description",
      "AccessControlList",
      "HierarchicalAccessControlList",
    ],
  },
  {
    operationId: "UpdateDataSource",
    toolName: "update_data_source",
    description: "Updates an existing data source connector.",
    required: ["Id", "IndexId"],
    optional: [
      "Name",
      "Configuration",
      "VpcConfiguration",
      "Description",
      "Schedule",
      "RoleArn",
      "LanguageCode",
      "CustomDocumentEnrichmentConfiguration",
    ],
  },
  {
    operationId: "UpdateExperience",
    toolName: "update_experience",
    description: "Updates your search application experience.",
    required: ["Id", "IndexId"],
    optional: ["Name", "RoleArn", "Configuration", "Description"],
  },
  {
    operationId: "UpdateFeaturedResultsSet",
    toolName: "update_featured_results_set",
    description: "Updates a set of featured results.",
    required: ["IndexId", "FeaturedResultsSetId"],
    optional: ["FeaturedResultsSetName", "Description", "Status", "QueryTexts", "FeaturedDocuments"],
  },
  {
    operationId: "UpdateIndex",
    toolName: "update_index",
    description: "Updates an existing Amazon Kendra index.",
    required: ["Id"],
    optional: [
      "Name",
      "RoleArn",
      "Description",
      "DocumentMetadataConfigurationUpdates",
      "CapacityUnits",
      "UserTokenConfigurations",
      "UserContextPolicy",
      "UserGroupResolutionConfiguration",
    ],
  },
  {
    operationId: "UpdateQuerySuggestionsBlockList",
    toolName: "update_query_suggestions_block_list",
    description: "Updates a block list used for query suggestions for an index.",
    required: ["IndexId", "Id"],
    optional: ["Name", "Description", "SourceS3Path", "RoleArn"],
  },
  {
    operationId: "UpdateQuerySuggestionsConfig",
    toolName: "update_query_suggestions_config",
    description: "Updates the settings of query suggestions for an index.",
    required: ["IndexId"],
    optional: [
      "Mode",
      "QueryLogLookBackWindowInDays",
      "IncludeQueriesWithoutUserInformation",
      "MinimumNumberOfQueryingUsers",
      "MinimumQueryCount",
      "AttributeSuggestionsConfig",
    ],
  },
  {
    operationId: "UpdateThesaurus",
    toolName: "update_thesaurus",
    description: "Updates a thesaurus for an index.",
    required: ["Id", "IndexId"],
    optional: ["Name", "Description", "RoleArn", "SourceS3Path"],
  },
];

function memberSchema(memberName: string): z.ZodTypeAny {
  const known = MEMBERS[memberName];
  if (known) {
    return known;
  }
  return boundedJson.describe(`The ${memberName} member of the request body`);
}

/** Build the strict Zod schema of one operation's request body. */
export function buildInputSchema(spec: OperationSpec): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const memberName of spec.required) {
    shape[memberName] = memberSchema(memberName);
  }
  for (const memberName of spec.optional ?? []) {
    shape[memberName] = memberSchema(memberName).optional();
  }
  return z.object(shape).strict();
}

function textResult(data: KendraResult): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/**
 * Turn a thrown value into a tool error.
 *
 * The message is redacted so a token embedded in an upstream error can never
 * be echoed back to the caller of the tool.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodType<Record<string, unknown>>,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<KendraResult>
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KendraClient): readonly McpTool[] {
  return OPERATIONS.map((spec) => {
    const inputSchema = buildInputSchema(spec);
    return {
      name: spec.toolName,
      description: `${spec.description} (POST ${spec.operationId}).`,
      method: "POST",
      path: `/#X-Amz-Target=${TARGET_PREFIX}.${spec.operationId}`,
      operationId: spec.operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, (parsed) => client.invoke(spec.operationId, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KendraClient): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Operation ids declared by the MCP tool catalogue (100% of the OpenAPI document). */
export const MCP_OPERATION_IDS: readonly string[] = OPERATIONS.map((spec) => spec.operationId);

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KendraClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KendraClient());

/** Whether the MCP catalogue covers every operation of the OpenAPI document. */
export const CATALOGUE_IS_COMPLETE: boolean =
  MCP_OPERATION_IDS.length === OPERATION_IDS.length &&
  OPERATION_IDS.every((operationId) => MCP_OPERATION_IDS.includes(operationId));
