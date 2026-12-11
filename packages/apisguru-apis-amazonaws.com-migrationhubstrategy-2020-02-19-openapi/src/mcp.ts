/**
 * Semantic MCP server for AWS Migration Hub Strategy Recommendations
 * (2020-02-19).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are built from the same endpoint table as the client, and each Zod
 * schema is derived from the operation's path, query and body parameters.
 */
import { z } from "zod";
import {
  MigrationHubStrategyClient,
  OPERATIONS,
  type EndpointDefinition,
  type JsonObject,
  type OperationId,
} from "./client";

/* ------------------------------------------------------------------ *
 * Reusable schema fragments mirroring the specification constraints
 * ------------------------------------------------------------------ */

const componentIdSchema = z
  .string()
  .max(44)
  .regex(/^[0-9a-zA-Z-]+$/)
  .describe("The ID of the application component. The ID is unique within an AWS account.");

const serverIdSchema = z
  .string()
  .min(1)
  .max(27)
  .regex(/\S/)
  .describe("The ID of the server.");

const assessmentIdSchema = z
  .string()
  .max(52)
  .regex(/^[0-9a-z-:]+$/)
  .describe("The assessmentId returned by StartAssessment.");

const importTaskIdSchema = z
  .string()
  .max(1024)
  .regex(/\S/)
  .describe("The ID of the import file task, as returned by StartImportFileTask.");

const reportTaskIdSchema = z
  .string()
  .max(52)
  .regex(/^[0-9a-z-:]+$/)
  .describe("The recommendation report task id returned by StartRecommendationReportGeneration.");

const maxResultsQuerySchema = z
  .number()
  .int()
  .min(1)
  .describe("The maximum number of items to include in the response. The maximum value is 100.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .regex(/\S/)
  .describe("The token from a previous call that you use to retrieve the next set of results.");

const groupSchema = z.object({
  name: z.enum(["ExternalId", "ExternalSourceType"]).describe("The key of the import group.").optional(),
  value: z.string().max(1024).describe("The value of the import group.").optional(),
});

const strategySchema = z.enum([
  "Rehost",
  "Retirement",
  "Refactor",
  "Replatform",
  "Retain",
  "Relocate",
  "Repurchase",
]);

const targetDestinationSchema = z.enum([
  "None specified",
  "AWS Elastic BeanStalk",
  "AWS Fargate",
  "Amazon Elastic Cloud Compute (EC2)",
  "Amazon Elastic Container Service (ECS)",
  "Amazon Elastic Kubernetes Service (EKS)",
  "Aurora MySQL",
  "Aurora PostgreSQL",
  "Amazon Relational Database Service on MySQL",
  "Amazon Relational Database Service on PostgreSQL",
  "Amazon DocumentDB",
  "Amazon DynamoDB",
  "Amazon Relational Database Service",
  "Babelfish for Aurora PostgreSQL",
]);

const toolNameSchema = z.enum([
  "App2Container",
  "Porting Assistant For .NET",
  "End of Support Migration",
  "Windows Web Application Migration Assistant",
  "Application Migration Service",
  "Strategy Recommendation Support",
  "In Place Operating System Upgrade",
  "Schema Conversion Tool",
  "Database Migration Service",
  "Native SQL Server Backup/Restore",
]);

const strategyOptionSchema = z.object({
  isPreferred: z.boolean().optional(),
  strategy: strategySchema.optional(),
  targetDestination: targetDestinationSchema.optional(),
  toolName: toolNameSchema.optional(),
});

const sourceCodeSchema = z.object({
  location: z.string().min(1).max(128).optional(),
  projectName: z.string().min(1).max(128).optional(),
  sourceVersion: z.string().min(1).max(40).optional(),
  versionControl: z.enum(["GITHUB", "GITHUB_ENTERPRISE", "AZURE_DEVOPS_GIT"]).optional(),
});

const assessmentTargetSchema = z.object({
  condition: z.enum(["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS"]),
  name: z.string().max(1024).regex(/\S/),
  values: z.array(z.string().max(1024).regex(/\S/)).max(10),
});

const s3BucketSchema = z
  .string()
  .max(63)
  .regex(/^[0-9a-z]+[0-9a-z.\-]*[0-9a-z]+$/)
  .describe("An S3 bucket name. It must begin with migrationhub-strategy-.");

const sortSchema = z.enum(["ASC", "DESC"]);

const querySchema = z.object({
  maxResults: z.string().describe("Pagination limit.").optional(),
  nextToken: z.string().describe("Pagination token.").optional(),
});

/* ------------------------------------------------------------------ *
 * Per-operation parameter table
 * ------------------------------------------------------------------ */

type Fields = Record<string, z.ZodTypeAny>;

const PARAM_FIELDS: Record<string, Fields> = {
  GetApplicationComponentDetails: { applicationComponentId: componentIdSchema },
  GetApplicationComponentStrategies: { applicationComponentId: componentIdSchema },
  GetAssessment: { id: assessmentIdSchema },
  GetImportFileTask: { id: importTaskIdSchema },
  GetRecommendationReportDetails: { id: reportTaskIdSchema },
  GetServerDetails: {
    serverId: serverIdSchema,
    maxResults: maxResultsQuerySchema.optional(),
    nextToken: nextTokenSchema.optional(),
  },
  GetServerStrategies: { serverId: serverIdSchema },
  ListCollectors: {
    maxResults: maxResultsQuerySchema.optional(),
    nextToken: nextTokenSchema.optional(),
  },
  ListImportFileTask: {
    maxResults: maxResultsQuerySchema.optional(),
    nextToken: nextTokenSchema.optional(),
  },
  ListApplicationComponents: {
    applicationComponentCriteria: z
      .enum([
        "NOT_DEFINED",
        "APP_NAME",
        "SERVER_ID",
        "APP_TYPE",
        "STRATEGY",
        "DESTINATION",
        "ANALYSIS_STATUS",
        "ERROR_CATEGORY",
      ])
      .optional(),
    filterValue: z.string().max(256).regex(/\S/).optional(),
    groupIdFilter: z.array(groupSchema).optional(),
    maxResults: z.number().int().optional(),
    nextToken: nextTokenSchema.optional(),
    sort: sortSchema.optional(),
    query: querySchema.optional(),
  },
  ListServers: {
    filterValue: z.string().max(1024).regex(/\S/).optional(),
    groupIdFilter: z.array(groupSchema).optional(),
    maxResults: z.number().int().optional(),
    nextToken: nextTokenSchema.optional(),
    serverCriteria: z
      .enum([
        "NOT_DEFINED",
        "OS_NAME",
        "STRATEGY",
        "DESTINATION",
        "SERVER_ID",
        "ANALYSIS_STATUS",
        "ERROR_CATEGORY",
      ])
      .optional(),
    sort: sortSchema.optional(),
    query: querySchema.optional(),
  },
  StartAssessment: {
    assessmentTargets: z.array(assessmentTargetSchema).max(10).optional(),
    s3bucketForAnalysisData: s3BucketSchema.optional(),
    s3bucketForReportData: s3BucketSchema.optional(),
  },
  StartImportFileTask: {
    S3Bucket: s3BucketSchema,
    dataSourceType: z.enum(["ApplicationDiscoveryService", "MPA", "Import"]).optional(),
    groupId: z.array(groupSchema).optional(),
    name: z.string().min(1).max(50).regex(/^[a-zA-Z0-9_-]+$/),
    s3bucketForReportData: s3BucketSchema.optional(),
    s3key: z.string().max(1024).regex(/\S/),
  },
  StartRecommendationReportGeneration: {
    groupIdFilter: z.array(groupSchema).optional(),
    outputFormat: z.enum(["Excel", "Json"]).optional(),
  },
  StopAssessment: { assessmentId: assessmentIdSchema },
  UpdateApplicationComponentConfig: {
    appType: z
      .enum([
        "DotNetFramework",
        "Java",
        "SQLServer",
        "IIS",
        "Oracle",
        "Other",
        "Tomcat",
        "JBoss",
        "Spring",
        "Mongo DB",
        "DB2",
        "Maria DB",
        "MySQL",
        "Sybase",
        "PostgreSQLServer",
        "Cassandra",
        "IBM WebSphere",
        "Oracle WebLogic",
        "Visual Basic",
        "Unknown",
        "DotnetCore",
        "Dotnet",
      ])
      .optional(),
    applicationComponentId: componentIdSchema,
    configureOnly: z.boolean().optional(),
    inclusionStatus: z.enum(["excludeFromAssessment", "includeInAssessment"]).optional(),
    secretsManagerKey: z.string().min(1).max(512).optional(),
    sourceCodeList: z.array(sourceCodeSchema).optional(),
    strategyOption: strategyOptionSchema.optional(),
  },
  UpdateServerConfig: { serverId: serverIdSchema, strategyOption: strategyOptionSchema.optional() },
};

PARAM_FIELDS.PutPortfolioPreferences = {
  applicationMode: z.enum(["ALL", "KNOWN", "UNKNOWN"]).optional(),
  applicationPreferences: z
    .object({
      managementPreference: z
        .object({
          awsManagedResources: z
            .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
            .optional(),
          noPreference: z
            .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
            .optional(),
          selfManageResources: z
            .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
            .optional(),
        })
        .optional(),
    })
    .optional(),
  databasePreferences: z
    .object({
      databaseManagementPreference: z
        .enum(["AWS-managed", "Self-manage", "No preference"])
        .optional(),
      databaseMigrationPreference: z
        .object({
          heterogeneous: z.object({ targetDatabaseEngine: z.array(z.string()).min(1).max(1) }).optional(),
          homogeneous: z.object({ targetDatabaseEngine: z.array(z.string()).min(0).max(1) }).optional(),
          noPreference: z.object({ targetDatabaseEngine: z.array(z.string()).min(1).max(1) }).optional(),
        })
        .optional(),
    })
    .optional(),
  prioritizeBusinessGoals: z
    .object({
      businessGoals: z
        .object({
          licenseCostReduction: z.number().int().min(1).max(5).optional(),
          modernizeInfrastructureWithCloudNativeTechnologies: z.number().int().min(1).max(5).optional(),
          reduceOperationalOverheadWithManagedServices: z.number().int().min(1).max(5).optional(),
          speedOfMigration: z.number().int().min(1).max(5).optional(),
        })
        .optional(),
    })
    .optional(),
};

/** Operations that carry `maxResults` / `nextToken` in the query string. */
const QUERY_OPS = new Set([
  "GetServerDetails",
  "ListCollectors",
  "ListImportFileTask",
  "ListApplicationComponents",
  "ListServers",
]);

/* ------------------------------------------------------------------ *
 * Tool plumbing
 * ------------------------------------------------------------------ */

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: OperationId;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationHubStrategyClient) => Promise<unknown>;
}

let sharedClient: MigrationHubStrategyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubStrategyClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubStrategyClient();
  }
  return sharedClient;
}

function buildTool(endpoint: EndpointDefinition): McpTool {
  const fields = PARAM_FIELDS[endpoint.operationId] ?? {};
  const schema = z.object(fields);
  const withQuery = QUERY_OPS.has(endpoint.operationId);
  return {
    name: endpoint.operationId,
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path} of the Migration Hub Strategy Recommendations API.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: MigrationHubStrategyClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      if (endpoint.method === "POST" && withQuery) {
        const { query, ...body } = parsed;
        return target.invoke(endpoint, body, (query ?? {}) as JsonObject, undefined);
      }
      return target.invoke(endpoint, parsed, {}, undefined);
    },
  };
}

/* ------------------------------------------------------------------ *
 * Tools, one per OpenAPI operation
 * ------------------------------------------------------------------ */

export const MCP_TOOLS: McpTool[] = Object.values(OPERATIONS).map((endpoint) => buildTool(endpoint));

/* ------------------------------------------------------------------ *
 * Dispatch helpers
 * ------------------------------------------------------------------ */

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MigrationHubStrategyClient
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
