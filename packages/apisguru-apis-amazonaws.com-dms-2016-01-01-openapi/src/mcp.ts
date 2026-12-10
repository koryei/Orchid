/**
 * Semantic MCP server for AWS Database Migration Service (2016-01-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DmsClient,
  OPERATIONS,
  SERVICE_TARGET_PREFIX,
  type JsonObject,
  type OperationId,
} from "./client";

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:[\w+=/,.@-]+:[\w+=/,.@-]+:[\w+=/,.@-]*:[0-9]*:[\w+=/,.@-]+(?:[:/][\w+=/,.@-]+)*$/)
  .describe(
    "Amazon Resource Name of a DMS resource, e.g. arn:aws:dms:us-east-1:123456789012:endpoint:ZW5UAN6P4E77EC7YWHK4RZZ3BE."
  );

const identifierSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][A-Za-z0-9-_.]*$/)
  .describe("Resource identifier: starts with a letter, no trailing hyphen.");

const textSchema = z.string().min(1).max(2048).describe("Free-form text value.");

const optionalTextSchema = z.string().max(2048).describe("Optional text value.");

const jsonRecordSchema = z
  .record(z.string(), z.unknown())
  .describe("Nested JSON settings object passed through to the service.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .strict()
  .describe("A key-value tag.");

const tagsSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags assigned to the resource.");

const filterSchema = z
  .object({
    Name: z.string().min(1).describe("Filter name, e.g. endpoint-arn."),
    Values: z.array(z.string()).min(1).describe("Values the filter matches."),
  })
  .strict()
  .describe("A name/value filter pair.");

const filtersSchema = z.array(filterSchema).min(1).describe("Filters applied to the request.");

const tableToReloadSchema = z
  .object({
    SchemaName: z.string().min(1).describe("Schema of the table to reload."),
    TableName: z.string().min(1).describe("Name of the table to reload."),
  })
  .strict()
  .describe("One table to reload.");

const stringListSchema = z.array(z.string()).min(1).describe("List of string values.");

const recordListSchema = z
  .array(z.record(z.string(), z.unknown()))
  .min(1)
  .describe("List of structured JSON entries.");

const maxRecordsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of records to return in one page.");

const markerSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Opaque pagination token returned by a previous call.");

/** Every member name accepted by the generated operation schemas. */
const MEMBERS: Record<string, z.ZodTypeAny> = {
  ResourceArn: arnSchema,
  EndpointArn: arnSchema,
  ReplicationInstanceArn: arnSchema,
  ReplicationTaskArn: arnSchema,
  CertificateArn: arnSchema,
  ReplicationConfigArn: arnSchema,
  SourceEndpointArn: arnSchema,
  TargetEndpointArn: arnSchema,
  ReplicationTaskAssessmentRunArn: arnSchema,
  TargetReplicationInstanceArn: arnSchema,
  KmsKeyArn: arnSchema,
  KmsKeyId: z.string().min(1).max(2048).describe("KMS key identifier or ARN."),
  EndpointIdentifier: identifierSchema,
  ReplicationInstanceIdentifier: identifierSchema,
  ReplicationTaskIdentifier: identifierSchema,
  ReplicationSubnetGroupIdentifier: identifierSchema,
  SubscriptionName: identifierSchema,
  DataProviderIdentifier: identifierSchema,
  InstanceProfileIdentifier: identifierSchema,
  MigrationProjectIdentifier: identifierSchema,
  ReplicationConfigIdentifier: identifierSchema,
  CollectorReferencedId: identifierSchema,
  CollectorName: identifierSchema,
  AssessmentRunName: identifierSchema,
  DatabaseId: z.string().min(1).max(255).describe("Fleet Advisor database identifier."),
  Description: optionalTextSchema,
  Engine: textSchema,
  EngineName: textSchema,
  SslMode: z
    .enum(["none", "require", "verify-ca", "verify-full"])
    .describe("Secure Sockets Layer mode of the endpoint connection."),
  Username: optionalTextSchema,
  Password: z.string().min(1).max(1024).describe("Password used to log in to the endpoint database."),
  ServerName: optionalTextSchema,
  DatabaseName: optionalTextSchema,
  TableMappings: textSchema,
  ReplicationTaskSettings: optionalTextSchema,
  ReplicationSettings: optionalTextSchema,
  SupplementalSettings: optionalTextSchema,
  TransformationRules: optionalTextSchema,
  ApplyAction: textSchema,
  OptInType: textSchema,
  Certificate: z.string().min(1).max(32768).describe("PEM-encoded certificate."),
  PrivateKey: z.string().min(1).max(524288).describe("PEM-encoded private key."),
  CertificateChain: z.string().min(1).max(2097152).describe("PEM-encoded certificate chain."),
  ServiceAccessRoleArn: arnSchema,
  S3BucketName: textSchema,
  ExternalTableDefinition: optionalTextSchema,
  PreferredMaintenanceWindow: optionalTextSchema,
  AvailabilityZone: optionalTextSchema,
  NetworkType: optionalTextSchema,
  DnsNameServers: optionalTextSchema,
  ResourceIdentifier: optionalTextSchema,
  CdcStartTime: optionalTextSchema,
  CdcStartPosition: optionalTextSchema,
  CdcStopPosition: optionalTextSchema,
  StartReplicationTaskType: z
    .enum(["start-replication", "resume-processing", "reload-target"])
    .describe("How to start the replication task."),
  ReloadOption: z.enum(["data-reload", "validate-only"]).describe("Reload behaviour."),
  MigrationType: z
    .enum(["full-load", "cdc", "full-load-and-cdc"])
    .describe("Migration type of the replication task."),
  ReplicationType: z
    .enum(["full-load", "cdc", "full-load-and-cdc"])
    .describe("Type of the DMS Serverless replication."),
  EndpointType: z.enum(["source", "target"]).describe("Whether the endpoint is a source or target."),
  ResultLocationBucket: textSchema,
  ResultLocationFolder: optionalTextSchema,
  ResultEncryptionMode: optionalTextSchema,
  ClientRequestToken: optionalTextSchema,
  MaxRecords: maxRecordsSchema,
  Marker: markerSchema,
  NextToken: markerSchema,
  Port: z.number().int().min(1).max(65535).describe("Port used by the endpoint database."),
  AllocatedStorage: z
    .number()
    .int()
    .min(5)
    .max(6144)
    .describe("Storage in gigabytes allocated to the replication instance."),
  PubliclyAccessible: z.boolean().describe("Whether the resource has a public IP address."),
  MultiAZ: z.boolean().describe("Whether the replication instance is a Multi-AZ deployment."),
  AutoMinorVersionUpgrade: z.boolean().describe("Whether minor engine upgrades apply automatically."),
  Force: z.boolean().describe("Whether to force the operation regardless of preconditions."),
  IncludeOnly: z.boolean().describe("Whether to include only the listed items."),
  Tags: tagsSchema,
  TagKeys: z.array(z.string()).min(1).describe("Keys of the tags to remove."),
  SubnetIds: stringListSchema,
  VpcSecurityGroupIds: stringListSchema,
  VpcSecurityGroups: stringListSchema,
  DatabaseIds: stringListSchema,
  IndividualAssessmentNames: stringListSchema,
  SourceIds: stringListSchema,
  EventCategories: stringListSchema,
  Filters: filtersSchema,
  TablesToReload: z.array(tableToReloadSchema).min(1).describe("Tables to reload."),
  Data: recordListSchema,
  SourceDataProviderDescriptors: recordListSchema,
  TargetDataProviderDescriptors: recordListSchema,
  Settings: jsonRecordSchema,
  ComputeConfig: jsonRecordSchema,
  DynamoDbSettings: jsonRecordSchema,
  S3Settings: jsonRecordSchema,
  DmsTransferSettings: jsonRecordSchema,
  MongoDbSettings: jsonRecordSchema,
  KinesisSettings: jsonRecordSchema,
  KafkaSettings: jsonRecordSchema,
  ElasticsearchSettings: jsonRecordSchema,
  NeptuneSettings: jsonRecordSchema,
  RedshiftSettings: jsonRecordSchema,
  PostgreSQLSettings: jsonRecordSchema,
  MySQLSettings: jsonRecordSchema,
  OracleSettings: jsonRecordSchema,
  SybaseSettings: jsonRecordSchema,
  MicrosoftSQLServerSettings: jsonRecordSchema,
  IBMDb2Settings: jsonRecordSchema,
  DocDbSettings: jsonRecordSchema,
  RedisSettings: jsonRecordSchema,
  GcpMySQLSettings: jsonRecordSchema,
  TimestreamSettings: jsonRecordSchema,
};

/** Short description of every operation, keyed by operation id. */
const SUMMARIES: Record<OperationId, string> = {
  AddTagsToResource:
    "Adds metadata tags to a DMS resource such as a replication instance, endpoint, subnet group, or migration task.",
  ApplyPendingMaintenanceAction: "Applies a pending maintenance action to a DMS resource.",
  BatchStartRecommendations:
    "Starts target engine analysis for up to 20 source databases in one batch call.",
  CancelReplicationTaskAssessmentRun: "Cancels a single premigration assessment run.",
  CreateDataProvider: "Creates a data provider describing a data store type and its location.",
  CreateEndpoint: "Creates a source or target endpoint with the provided connection settings.",
  CreateEventSubscription: "Creates an event notification subscription for DMS events.",
  CreateFleetAdvisorCollector: "Creates a Fleet Advisor collector.",
  CreateInstanceProfile: "Creates an instance profile used by migration projects.",
  CreateMigrationProject: "Creates a migration project from data providers and an instance profile.",
  CreateReplicationConfig: "Creates a DMS Serverless replication configuration.",
  CreateReplicationInstance: "Creates a replication instance.",
  CreateReplicationSubnetGroup: "Creates a replication subnet group from a list of subnet IDs.",
  CreateReplicationTask: "Creates a replication task.",
  DeleteCertificate: "Deletes the specified certificate.",
  DeleteConnection: "Deletes the connection between a replication instance and an endpoint.",
  DeleteDataProvider: "Deletes the specified data provider.",
  DeleteEndpoint: "Deletes the specified endpoint.",
  DeleteEventSubscription: "Deletes a DMS event subscription.",
  DeleteFleetAdvisorCollector: "Deletes a Fleet Advisor collector.",
  DeleteFleetAdvisorDatabases: "Deletes Fleet Advisor collector databases.",
  DeleteInstanceProfile: "Deletes the specified instance profile.",
  DeleteMigrationProject: "Deletes the specified migration project.",
  DeleteReplicationConfig: "Deletes a DMS Serverless replication configuration.",
  DeleteReplicationInstance: "Deletes the specified replication instance.",
  DeleteReplicationSubnetGroup: "Deletes a replication subnet group.",
  DeleteReplicationTask: "Deletes the specified replication task.",
  DeleteReplicationTaskAssessmentRun: "Deletes the record of a premigration assessment run.",
  DescribeAccountAttributes: "Lists the DMS quotas and the unique account identifier.",
  DescribeApplicableIndividualAssessments:
    "Lists the individual assessments available for a task configuration.",
  DescribeCertificates: "Describes the SSL certificates associated with the account.",
  DescribeConnections: "Describes the connections between replication instances and endpoints.",
  DescribeConversionConfiguration:
    "Returns configuration parameters for a schema conversion project.",
  DescribeDataProviders: "Returns a paginated list of data providers.",
  DescribeEndpointSettings:
    "Returns the endpoint settings available for a specific database engine.",
  DescribeEndpointTypes: "Returns information about the supported endpoint types.",
  DescribeEndpoints: "Returns information about the endpoints in the current region.",
  DescribeEngineVersions: "Returns information about replication instance engine versions.",
  DescribeEventCategories: "Lists event categories for all or one event source type.",
  DescribeEventSubscriptions: "Lists the event subscriptions for the account.",
  DescribeEvents: "Lists events for a source identifier and source type.",
  DescribeExtensionPackAssociations:
    "Returns extension pack associations for the specified migration project.",
  DescribeFleetAdvisorCollectors: "Returns the Fleet Advisor collectors in the account.",
  DescribeFleetAdvisorDatabases: "Returns the Fleet Advisor databases in the account.",
  DescribeFleetAdvisorLsaAnalysis: "Describes large-scale assessment analyses from Fleet Advisor.",
  DescribeFleetAdvisorSchemaObjectSummary:
    "Describes schemas discovered by Fleet Advisor collectors.",
  DescribeFleetAdvisorSchemas: "Returns schemas detected by Fleet Advisor collectors.",
  DescribeInstanceProfiles: "Returns a paginated list of instance profiles.",
  DescribeMetadataModelAssessments: "Returns metadata model assessments for the account.",
  DescribeMetadataModelConversions: "Returns metadata model conversions for a migration project.",
  DescribeMetadataModelExportsAsScript: "Returns metadata model exports saved as scripts.",
  DescribeMetadataModelExportsToTarget: "Returns metadata model exports applied to the target.",
  DescribeMetadataModelImports: "Returns metadata model imports.",
  DescribeMigrationProjects: "Returns a paginated list of migration projects.",
  DescribeOrderableReplicationInstances:
    "Returns the replication instance types orderable in the region.",
  DescribePendingMaintenanceActions: "Describes pending maintenance actions for DMS resources.",
  DescribeRecommendationLimitations: "Returns limitations for target engine recommendations.",
  DescribeRecommendations: "Returns target engine recommendations for source databases.",
  DescribeRefreshSchemasStatus: "Returns the status of a RefreshSchemas operation.",
  DescribeReplicationConfigs: "Returns DMS Serverless replication configurations.",
  DescribeReplicationInstanceTaskLogs: "Returns task log details for a replication instance.",
  DescribeReplicationInstances: "Returns information about replication instances.",
  DescribeReplicationSubnetGroups: "Returns information about replication subnet groups.",
  DescribeReplicationTableStatistics:
    "Returns table and schema statistics for DMS Serverless replications.",
  DescribeReplicationTaskAssessmentResults: "Returns the latest task assessment results.",
  DescribeReplicationTaskAssessmentRuns: "Returns premigration assessment runs matching filters.",
  DescribeReplicationTaskIndividualAssessments:
    "Returns individual assessments matching filters.",
  DescribeReplicationTasks: "Returns information about replication tasks.",
  DescribeReplications: "Returns status information for DMS Serverless replications.",
  DescribeSchemas: "Returns the schemas of the specified endpoint.",
  DescribeTableStatistics: "Returns table statistics for a migration task.",
  ExportMetadataModelAssessment:
    "Saves a database migration assessment report to an Amazon S3 bucket.",
  ImportCertificate: "Imports a certificate into DMS.",
  ListTagsForResource: "Lists metadata tags attached to a DMS resource.",
  ModifyConversionConfiguration: "Modifies a schema conversion configuration.",
  ModifyDataProvider: "Modifies the specified data provider.",
  ModifyEndpoint: "Modifies the specified endpoint.",
  ModifyEventSubscription: "Modifies an existing event notification subscription.",
  ModifyInstanceProfile: "Modifies the specified instance profile.",
  ModifyMigrationProject: "Modifies the specified migration project.",
  ModifyReplicationConfig: "Modifies a DMS Serverless replication configuration.",
  ModifyReplicationInstance: "Modifies the settings of a replication instance.",
  ModifyReplicationSubnetGroup: "Modifies a replication subnet group.",
  ModifyReplicationTask: "Modifies the specified replication task.",
  MoveReplicationTask: "Moves a replication task to another replication instance.",
  RebootReplicationInstance: "Reboots a replication instance.",
  RefreshSchemas: "Populates the schema for the specified endpoint.",
  ReloadReplicationTables: "Reloads target tables for a DMS Serverless replication configuration.",
  ReloadTables: "Reloads target tables with source data for a replication task.",
  RemoveTagsFromResource: "Removes metadata tags from a DMS resource.",
  RunFleetAdvisorLsaAnalysis: "Runs large-scale assessment analysis for Fleet Advisor collectors.",
  StartExtensionPackAssociation: "Applies an extension pack to the target database.",
  StartMetadataModelAssessment: "Creates a database migration assessment report.",
  StartMetadataModelConversion: "Converts source database objects for the target engine.",
  StartMetadataModelExportAsScript: "Saves converted code to Amazon S3 as a SQL script.",
  StartMetadataModelExportToTarget: "Applies converted database objects to the target database.",
  StartMetadataModelImport: "Loads metadata for dependent objects of a parent object.",
  StartRecommendations: "Starts source database analysis to recommend target engines.",
  StartReplication: "Starts a DMS Serverless replication.",
  StartReplicationTask: "Starts a replication task.",
  StartReplicationTaskAssessment: "Starts the replication task assessment.",
  StartReplicationTaskAssessmentRun: "Starts a premigration assessment run.",
  StopReplication: "Stops ongoing DMS Serverless replications for a configuration.",
  StopReplicationTask: "Stops a replication task.",
  TestConnection: "Tests the connection between a replication instance and an endpoint.",
  UpdateSubscriptionsToEventBridge: "Migrates Amazon SNS event subscriptions to EventBridge rules.",
};

/** Members the service marks as required for a given operation. */
const REQUIRED_MEMBERS: Partial<Record<OperationId, readonly string[]>> = {
  AddTagsToResource: ["ResourceArn", "Tags"],
  ApplyPendingMaintenanceAction: ["ReplicationInstanceArn", "ApplyAction", "OptInType"],
  BatchStartRecommendations: ["Data"],
  CancelReplicationTaskAssessmentRun: ["ReplicationTaskAssessmentRunArn"],
  CreateDataProvider: ["Engine", "Settings"],
  CreateEndpoint: ["EndpointIdentifier", "EndpointType", "EngineName"],
  CreateEventSubscription: ["SubscriptionName", "SnsTopicArn"],
  CreateFleetAdvisorCollector: ["CollectorName", "ServiceAccessRoleArn", "S3BucketName"],
  CreateMigrationProject: [
    "SourceDataProviderDescriptors",
    "TargetDataProviderDescriptors",
    "InstanceProfileIdentifier",
  ],
  CreateReplicationConfig: [
    "ReplicationConfigIdentifier",
    "SourceEndpointArn",
    "TargetEndpointArn",
    "ComputeConfig",
    "ReplicationType",
    "TableMappings",
  ],
  CreateReplicationInstance: ["ReplicationInstanceIdentifier", "ReplicationInstanceClass"],
  CreateReplicationSubnetGroup: [
    "ReplicationSubnetGroupIdentifier",
    "ReplicationSubnetGroupDescription",
    "SubnetIds",
  ],
  CreateReplicationTask: [
    "ReplicationTaskIdentifier",
    "SourceEndpointArn",
    "TargetEndpointArn",
    "ReplicationInstanceArn",
    "MigrationType",
    "TableMappings",
  ],
  DeleteCertificate: ["CertificateArn"],
  DeleteConnection: ["EndpointArn", "ReplicationInstanceArn"],
  DeleteDataProvider: ["DataProviderIdentifier"],
  DeleteEndpoint: ["EndpointArn"],
  DeleteEventSubscription: ["SubscriptionName"],
  DeleteFleetAdvisorCollector: ["CollectorReferencedId"],
  DeleteFleetAdvisorDatabases: ["DatabaseIds"],
  DeleteInstanceProfile: ["InstanceProfileIdentifier"],
  DeleteMigrationProject: ["MigrationProjectIdentifier"],
  DeleteReplicationConfig: ["ReplicationConfigArn"],
  DeleteReplicationInstance: ["ReplicationInstanceArn"],
  DeleteReplicationSubnetGroup: ["ReplicationSubnetGroupIdentifier"],
  DeleteReplicationTask: ["ReplicationTaskArn"],
  DeleteReplicationTaskAssessmentRun: ["ReplicationTaskAssessmentRunArn"],
  DescribeConversionConfiguration: ["MigrationProjectIdentifier"],
  DescribeExtensionPackAssociations: ["MigrationProjectIdentifier"],
  DescribeMetadataModelAssessments: ["MigrationProjectIdentifier"],
  DescribeMetadataModelConversions: ["MigrationProjectIdentifier"],
  DescribeMetadataModelExportsAsScript: ["MigrationProjectIdentifier"],
  DescribeMetadataModelExportsToTarget: ["MigrationProjectIdentifier"],
  DescribeMetadataModelImports: ["MigrationProjectIdentifier"],
  DescribeSchemas: ["EndpointArn"],
  ExportMetadataModelAssessment: ["MigrationProjectIdentifier"],
  ImportCertificate: ["Certificate", "PrivateKey"],
  ListTagsForResource: ["ResourceArn"],
  ModifyConversionConfiguration: ["MigrationProjectIdentifier"],
  ModifyDataProvider: ["DataProviderIdentifier"],
  ModifyEndpoint: ["EndpointArn"],
  ModifyInstanceProfile: ["InstanceProfileIdentifier"],
  ModifyMigrationProject: ["MigrationProjectIdentifier"],
  ModifyReplicationConfig: ["ReplicationConfigArn"],
  ModifyReplicationInstance: ["ReplicationInstanceArn"],
  ModifyReplicationSubnetGroup: ["ReplicationSubnetGroupIdentifier", "SubnetIds"],
  ModifyReplicationTask: ["ReplicationTaskArn"],
  MoveReplicationTask: ["ReplicationTaskArn", "TargetReplicationInstanceArn"],
  RebootReplicationInstance: ["ReplicationInstanceArn"],
  RefreshSchemas: ["EndpointArn", "ReplicationInstanceArn"],
  ReloadReplicationTables: ["ReplicationConfigArn", "TablesToReload"],
  ReloadTables: ["ReplicationTaskArn", "TablesToReload"],
  RemoveTagsFromResource: ["ResourceArn", "TagKeys"],
  StartExtensionPackAssociation: ["MigrationProjectIdentifier"],
  StartMetadataModelAssessment: ["MigrationProjectIdentifier"],
  StartMetadataModelConversion: ["MigrationProjectIdentifier"],
  StartMetadataModelExportAsScript: ["MigrationProjectIdentifier"],
  StartMetadataModelExportToTarget: ["MigrationProjectIdentifier"],
  StartMetadataModelImport: ["MigrationProjectIdentifier"],
  StartRecommendations: ["DatabaseId"],
  StartReplication: ["ReplicationConfigArn"],
  StartReplicationTask: ["ReplicationTaskArn", "StartReplicationTaskType"],
  StartReplicationTaskAssessment: ["ReplicationTaskArn"],
  StartReplicationTaskAssessmentRun: [
    "ReplicationTaskArn",
    "ServiceAccessRoleArn",
    "ResultLocationBucket",
    "AssessmentRunName",
  ],
  StopReplication: ["ReplicationConfigArn"],
  StopReplicationTask: ["ReplicationTaskArn"],
  TestConnection: ["ReplicationInstanceArn", "EndpointArn"],
};

/** Builds the strict input schema of one operation. */
function inputSchemaFor(required: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, schema] of Object.entries(MEMBERS)) {
    shape[name] = required.includes(name) ? schema : schema.optional();
  }
  return z.object(shape).strict();
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DmsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DmsClient) => Promise<unknown>;
}

let sharedClient: DmsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DmsClient {
  if (sharedClient === null) {
    sharedClient = new DmsClient();
  }
  return sharedClient;
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((name) => {
  const inputSchema = inputSchemaFor(REQUIRED_MEMBERS[name] ?? []);
  return {
    name,
    description: SUMMARIES[name],
    method: "POST",
    path: targetPath(name),
    inputSchema,
    handler: (input: unknown, client?: DmsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(name, parsed);
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DmsClient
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
