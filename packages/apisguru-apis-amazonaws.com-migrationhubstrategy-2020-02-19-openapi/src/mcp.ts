/**
 * Semantic MCP server for AWS Migration Hub Strategy Recommendations
 * (2020-02-19).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MigrationHubStrategyClient,
  OPERATION_PATHS,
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

const groupSchema = z
  .object({
    name: z
      .enum(["ExternalId", "ExternalSourceType"])
      .describe("The key of the specific import group.")
      .optional(),
    value: z.string().max(1024).describe("The value of the specific import group.").optional(),
  })
  .describe("The object containing information about distinct imports or groups.");

const strategySchema = z
  .enum(["Rehost", "Retirement", "Refactor", "Replatform", "Retain", "Relocate", "Repurchase"])
  .describe("Type of transformation, for example Rehost or Replatform.");

const targetDestinationSchema = z
  .enum([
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
  ])
  .describe("Destination the application component can migrate to.");

const transformationToolNameSchema = z
  .enum([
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
  ])
  .describe("The name of the tool that can transform an application component.");

const strategyOptionSchema = z
  .object({
    isPreferred: z.boolean().describe("Indicates if a specific strategy is preferred.").optional(),
    strategy: strategySchema.optional(),
    targetDestination: targetDestinationSchema.optional(),
    toolName: transformationToolNameSchema.optional(),
  })
  .describe("Information about all the available strategy options.");

const sourceCodeSchema = z
  .object({
    location: z.string().min(1).max(128).regex(/\S/).describe("The repository name.").optional(),
    projectName: z.string().min(1).max(128).regex(/\S/).describe("The name of the project.").optional(),
    sourceVersion: z.string().min(1).max(40).regex(/\S/).describe("The branch of the source code.").optional(),
    versionControl: z
      .enum(["GITHUB", "GITHUB_ENTERPRISE", "AZURE_DEVOPS_GIT"])
      .describe("The type of repository to use for the source code.")
      .optional(),
  })
  .describe("Object containing source code information linked to an application component.");

const assessmentTargetSchema = z
  .object({
    condition: z
      .enum(["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS"])
      .describe("Condition of an assessment."),
    name: z.string().max(1024).regex(/\S/).describe("Name of an assessment."),
    values: z
      .array(z.string().max(1024).regex(/\S/))
      .describe("Values of an assessment target.")
      .max(10),
  })
  .describe("Defines the criteria of assessment.");

const s3BucketSchema = z
  .string()
  .max(63)
  .regex(/^[0-9a-z]+[0-9a-z.\-]*[0-9a-z]+$/)
  .describe("An S3 bucket name. It must begin with migrationhub-strategy-.");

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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly method: "GET" | "POST";
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MigrationHubStrategyClient
  ) => Promise<unknown>;
}

let sharedClient: MigrationHubStrategyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubStrategyClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubStrategyClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const path = OPERATION_PATHS[spec.name];
  if (path === undefined) {
    throw new Error(`Unknown operation id: ${spec.name}`);
  }
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MigrationHubStrategyClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/* ------------------------------------------------------------------ *
 * Tools, one per OpenAPI operation
 * ------------------------------------------------------------------ */

export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetApplicationComponentDetails",
    description:
      "Retrieves details about an application component, including associated applications and servers.",
    method: "GET",
    inputSchema: z.object({ applicationComponentId: componentIdSchema }),
    handler: (input, client) => client.getApplicationComponentDetails(input),
  }),
  defineTool({
    name: "GetApplicationComponentStrategies",
    description:
      "Retrieves a list of all the recommended strategies and tools for an application component running on a server.",
    method: "GET",
    inputSchema: z.object({ applicationComponentId: componentIdSchema }),
    handler: (input, client) => client.getApplicationComponentStrategies(input),
  }),
  defineTool({
    name: "GetAssessment",
    description: "Retrieves the status of an on-going assessment.",
    method: "GET",
    inputSchema: z.object({ id: assessmentIdSchema }),
    handler: (input, client) => client.getAssessment(input),
  }),
  defineTool({
    name: "GetImportFileTask",
    description: "Retrieves the details about a specific import task.",
    method: "GET",
    inputSchema: z.object({ id: importTaskIdSchema }),
    handler: (input, client) => client.getImportFileTask(input),
  }),
  defineTool({
    name: "GetLatestAssessmentId",
    description: "Retrieve the latest ID of a specific assessment task.",
    method: "GET",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, client) => client.getLatestAssessmentId(),
  }),
  defineTool({
    name: "GetPortfolioPreferences",
    description: "Retrieves your migration and modernization preferences.",
    method: "GET",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, client) => client.getPortfolioPreferences(),
  }),
  defineTool({
    name: "GetPortfolioSummary",
    description:
      "Retrieves overall summary including the number of servers to rehost and the overall number of anti-patterns.",
    method: "GET",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, client) => client.getPortfolioSummary(),
  }),
  defineTool({
    name: "GetRecommendationReportDetails",
    description: "Retrieves detailed information about the specified recommendation report.",
    method: "GET",
    inputSchema: z.object({ id: reportTaskIdSchema }),
    handler: (input, client) => client.getRecommendationReportDetails(input),
  }),
  defineTool({
    name: "GetServerDetails",
    description: "Retrieves detailed information about a specified server.",
    method: "GET",
    inputSchema: z.object({
      serverId: serverIdSchema,
      maxResults: maxResultsQuerySchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.getServerDetails(input),
  }),
  defineTool({
    name: "GetServerStrategies",
    description: "Retrieves recommended strategies and tools for the specified server.",
    method: "GET",
    inputSchema: z.object({ serverId: serverIdSchema }),
    handler: (input, client) => client.getServerStrategies(input),
  }),
  defineTool({
    name: "ListApplicationComponents",
    description: "Retrieves a list of all the application components (processes).",
    method: "POST",
    inputSchema: z.object({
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
        .describe("Criteria for filtering the list of application components.")
        .optional(),
      filterValue: z
        .string()
        .max(256)
        .regex(/\S/)
        .describe("The value matching the application component criteria type.")
        .optional(),
      groupIdFilter: z
        .array(groupSchema)
        .describe("The group ID specified to filter on.")
        .optional(),
      maxResults: z
        .number()
        .int()
        .describe("The maximum number of items to include in the response. The maximum value is 100.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
      sort: z.enum(["ASC", "DESC"]).describe("Sort ascending or descending.").optional(),
      query: z
        .object({
          maxResults: z.string().describe("Pagination limit.").optional(),
          nextToken: z.string().describe("Pagination token.").optional(),
        })
        .describe("Query string parameters of the request.")
        .optional(),
    }),
    handler: (input, client) => {
      const { query, ...body } = input;
      return client.listApplicationComponents(body, query ?? {});
    },
  }),
  defineTool({
    name: "ListCollectors",
    description: "Retrieves a list of all the installed collectors.",
    method: "GET",
    inputSchema: z.object({
      maxResults: maxResultsQuerySchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCollectors(input),
  }),
  defineTool({
    name: "ListImportFileTask",
    description: "Retrieves a list of all the imports performed.",
    method: "GET",
    inputSchema: z.object({
      maxResults: maxResultsQuerySchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listImportFileTask(input),
  }),
  defineTool({
    name: "ListServers",
    description: "Returns a list of all the servers.",
    method: "POST",
    inputSchema: z.object({
      filterValue: z
        .string()
        .max(1024)
        .regex(/\S/)
        .describe("The filter value, based on the type of server criteria.")
        .optional(),
      groupIdFilter: z.array(groupSchema).describe("The group ID to filter on.").optional(),
      maxResults: z
        .number()
        .int()
        .describe("The maximum number of items to include in the response. The maximum value is 100.")
        .optional(),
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
        .describe("Criteria for filtering servers.")
        .optional(),
      sort: z.enum(["ASC", "DESC"]).describe("Sort ascending or descending.").optional(),
      query: z
        .object({
          maxResults: z.string().describe("Pagination limit.").optional(),
          nextToken: z.string().describe("Pagination token.").optional(),
        })
        .describe("Query string parameters of the request.")
        .optional(),
    }),
    handler: (input, client) => {
      const { query, ...body } = input;
      return client.listServers(body, query ?? {});
    },
  }),
  defineTool({
    name: "PutPortfolioPreferences",
    description: "Saves the specified migration and modernization preferences.",
    method: "POST",
    inputSchema: z.object({
      applicationMode: z
        .enum(["ALL", "KNOWN", "UNKNOWN"])
        .describe("The classification for application component types.")
        .optional(),
      applicationPreferences: z
        .object({
          managementPreference: z
            .object({
              awsManagedResources: z
                .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
                .describe("Indicates interest in solutions that are managed by AWS.")
                .optional(),
              noPreference: z
                .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
                .describe("No specific preference.")
                .optional(),
              selfManageResources: z
                .object({ targetDestination: z.array(targetDestinationSchema).min(1).max(1) })
                .describe("Indicates interest in managing your own resources on AWS.")
                .optional(),
            })
            .describe("Application preferences that you specify to prefer managed environment.")
            .optional(),
        })
        .describe("The transformation preferences for non-database applications.")
        .optional(),
      databasePreferences: z
        .object({
          databaseManagementPreference: z
            .enum(["AWS-managed", "Self-manage", "No preference"])
            .describe("Whether you prefer self-managed databases or databases managed by AWS.")
            .optional(),
          databaseMigrationPreference: z
            .object({
              heterogeneous: z
                .object({ targetDatabaseEngine: z.array(z.string()).min(1).max(1) })
                .describe("Target engine for heterogeneous migration.")
                .optional(),
              homogeneous: z
                .object({ targetDatabaseEngine: z.array(z.string()).min(0).max(1) })
                .describe("Target engine for homogeneous migration.")
                .optional(),
              noPreference: z
                .object({ targetDatabaseEngine: z.array(z.string()).min(1).max(1) })
                .describe("No particular database migration preference.")
                .optional(),
            })
            .describe("Specifies your preferred migration path.")
            .optional(),
        })
        .describe("The transformation preferences for database applications.")
        .optional(),
      prioritizeBusinessGoals: z
        .object({
          businessGoals: z
            .object({
              licenseCostReduction: z.number().int().min(1).max(5).optional(),
              modernizeInfrastructureWithCloudNativeTechnologies: z
                .number()
                .int()
                .min(1)
                .max(5)
                .optional(),
              reduceOperationalOverheadWithManagedServices: z
                .number()
                .int()
                .min(1)
                .max(5)
                .optional(),
              speedOfMigration: z.number().int().min(1).max(5).optional(),
            })
            .describe("Business goals that you specify.")
            .optional(),
        })
        .describe("The rank of the business goals based on priority.")
        .optional(),
    }),
    handler: (input, client) => client.putPortfolioPreferences(input),
  }),
  defineTool({
    name: "StartAssessment",
    description: "Starts the assessment of an on-premises environment.",
    method: "POST",
    inputSchema: z.object({
      assessmentTargets: z
        .array(assessmentTargetSchema)
        .min(0)
        .max(10)
        .describe("List of criteria for assessment.")
        .optional(),
      s3bucketForAnalysisData: s3BucketSchema.optional(),
      s3bucketForReportData: s3BucketSchema.optional(),
    }),
    handler: (input, client) => client.startAssessment(input),
  }),
  defineTool({
    name: "StartImportFileTask",
    description: "Starts a file import.",
    method: "POST",
    inputSchema: z.object({
      S3Bucket: s3BucketSchema,
      dataSourceType: z
        .enum(["ApplicationDiscoveryService", "MPA", "Import"])
        .describe("Specifies the source that the servers are coming from.")
        .optional(),
      groupId: z
        .array(groupSchema)
        .describe("Groups the resources in the import file together with a unique name.")
        .optional(),
      name: z
        .string()
        .min(1)
        .max(50)
        .regex(/^[a-zA-Z0-9_-]+$/)
        .describe("A descriptive name for the request."),
      s3bucketForReportData: s3BucketSchema.optional(),
      s3key: z.string().max(1024).regex(/\S/).describe("The Amazon S3 key name of the import file."),
    }),
    handler: (input, client) => client.startImportFileTask(input),
  }),
  defineTool({
    name: "StartRecommendationReportGeneration",
    description: "Starts generating a recommendation report.",
    method: "POST",
    inputSchema: z.object({
      groupIdFilter: z
        .array(groupSchema)
        .describe("Groups the resources in the recommendation report with a unique name.")
        .optional(),
      outputFormat: z
        .enum(["Excel", "Json"])
        .describe("The output format for the recommendation report file.")
        .optional(),
    }),
    handler: (input, client) => client.startRecommendationReportGeneration(input),
  }),
  defineTool({
    name: "StopAssessment",
    description: "Stops the assessment of an on-premises environment.",
    method: "POST",
    inputSchema: z.object({ assessmentId: assessmentIdSchema }),
    handler: (input, client) => client.stopAssessment(input),
  }),
  defineTool({
    name: "UpdateApplicationComponentConfig",
    description: "Updates the configuration of an application component.",
    method: "POST",
    inputSchema: z.object({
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
        .describe("The type of known component.")
        .optional(),
      applicationComponentId: componentIdSchema,
      configureOnly: z
        .boolean()
        .describe(
          "When true only configuration is updated, when false an analysis is also initiated."
        )
        .optional(),
      inclusionStatus: z
        .enum(["excludeFromAssessment", "includeInAssessment"])
        .describe("Indicates whether the application component is included for recommendation.")
        .optional(),
      secretsManagerKey: z
        .string()
        .min(1)
        .max(512)
        .describe("AWS Secrets Manager key holding database credentials.")
        .optional(),
      sourceCodeList: z
        .array(sourceCodeSchema)
        .describe("The list of source code configurations to update.")
        .optional(),
      strategyOption: strategyOptionSchema.optional(),
    }),
    handler: (input, client) => client.updateApplicationComponentConfig(input),
  }),
  defineTool({
    name: "UpdateServerConfig",
    description: "Updates the configuration of the specified server.",
    method: "POST",
    inputSchema: z.object({
      serverId: serverIdSchema,
      strategyOption: strategyOptionSchema.optional(),
    }),
    handler: (input, client) => client.updateServerConfig(input),
  }),
];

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
