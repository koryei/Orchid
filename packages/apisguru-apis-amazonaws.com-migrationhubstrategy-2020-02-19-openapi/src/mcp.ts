/**
 * Semantic MCP server for AWS Migration Hub Strategy Recommendations
 * (2020-02-19).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are built from the same endpoint table as the client, and each Zod
 * schema is derived from the operation's path, query and body parameters.
 *
 * Hostile input is bounded before Zod ever sees it, so oversized, deeply
 * nested or prototype-polluting payloads are refused early.
 */
import { z } from "zod";
import { boundedInput, MAX_ENTRIES } from "./guard";
import {
  MigrationHubStrategyClient,
  OPERATIONS,
  type EndpointDefinition,
  type JsonObject,
  type OperationId,
} from "./client";
import {
  assessmentIdSchema,
  assessmentTargetSchema,
  componentIdSchema,
  groupSchema,
  importTaskIdSchema,
  maxResultsQuerySchema,
  nextTokenSchema,
  querySchema,
  reportTaskIdSchema,
  s3BucketSchema,
  serverIdSchema,
  sortSchema,
  sourceCodeSchema,
  strategyOptionSchema,
  targetDestinationSchema,
} from "./schemas";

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
    groupIdFilter: z.array(groupSchema).max(MAX_ENTRIES).optional(),
    maxResults: z.number().int().optional(),
    nextToken: nextTokenSchema.optional(),
    sort: sortSchema.optional(),
    query: querySchema.optional(),
  },
  ListServers: {
    filterValue: z.string().max(1024).regex(/\S/).optional(),
    groupIdFilter: z.array(groupSchema).max(MAX_ENTRIES).optional(),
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
    groupId: z.array(groupSchema).max(MAX_ENTRIES).optional(),
    name: z.string().min(1).max(50).regex(/^[a-zA-Z0-9_-]+$/),
    s3bucketForReportData: s3BucketSchema.optional(),
    s3key: z.string().max(1024).regex(/\S/),
  },
  StartRecommendationReportGeneration: {
    groupIdFilter: z.array(groupSchema).max(MAX_ENTRIES).optional(),
    outputFormat: z.enum(["Excel", "Json"]).optional(),
  },
  StopAssessment: { assessmentId: assessmentIdSchema },
  UpdateApplicationComponentConfig: {
    appType: z.enum([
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
    ]).optional(),
    applicationComponentId: componentIdSchema,
    configureOnly: z.boolean().optional(),
    inclusionStatus: z.enum(["excludeFromAssessment", "includeInAssessment"]).optional(),
    secretsManagerKey: z.string().min(1).max(512).optional(),
    sourceCodeList: z.array(sourceCodeSchema).max(MAX_ENTRIES).optional(),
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
  const schema = z.object(fields).strict();
  const withQuery = QUERY_OPS.has(endpoint.operationId);
  return {
    name: endpoint.operationId,
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path} of the Migration Hub Strategy Recommendations API.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: MigrationHubStrategyClient): Promise<unknown> => {
      const parsed = schema.parse(boundedInput(input)) as JsonObject;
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
