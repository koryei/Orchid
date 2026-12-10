/**
 * Semantic MCP server for AWS CodeBuild (2016-10-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CodeBuildClient, type JsonObject, type OperationId, targetPath } from "./client";

const idsSchema = z
  .array(z.string().min(1))
  .min(1)
  .max(100)
  .describe("One or more resource identifiers (build, batch or project ARNs).");

const projectNameSchema = z
  .string()
  .min(2)
  .max(255)
  .regex(/^[A-Za-z0-9][A-Za-z0-9\-_]{1,254}$/)
  .describe("Name of the CodeBuild project.");

const arnSchema = z.string().min(1).describe("Amazon Resource Name of the target resource.");
const reportArnSchema = z.string().min(1).describe("ARN of the report to operate on.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return, between 1 and 100.");

const sortOrderSchema = z
  .enum(["ASCENDING", "DESCENDING"])
  .describe("Sort direction of the returned items.");

const statusFilterSchema = z
  .object({
    status: z
      .enum(["SUCCEEDED", "FAILED", "FAULT", "TIMED_OUT", "IN_PROGRESS", "STOPPED"])
      .describe("Only return resources with this status.")
      .optional(),
  })
  .describe("Filter applied to the returned resources.");

const reportFilterSchema = z
  .object({
    status: z
      .enum(["GENERATING", "SUCCEEDED", "FAILED", "INCOMPLETE", "DELETING"])
      .describe("Only return reports with this status.")
      .optional(),
  })
  .describe("Filter applied to the returned reports.");

const projectSourceSchema = z
  .object({
    type: z
      .enum([
        "CODECOMMIT",
        "CODEPIPELINE",
        "GITHUB",
        "S3",
        "BITBUCKET",
        "GITHUB_ENTERPRISE",
        "NO_SOURCE",
      ])
      .describe("Repository kind of the source."),
    location: z.string().describe("Clone URL or S3 object location of the source.").optional(),
    buildspec: z.string().describe("Inline buildspec or path to the buildspec file.").optional(),
    gitCloneDepth: z.number().int().min(0).describe("Git history depth to clone.").optional(),
    insecureSsl: z.boolean().describe("Ignore SSL warnings for the source host.").optional(),
    reportBuildStatus: z.boolean().describe("Report build status to the provider.").optional(),
    sourceIdentifier: z.string().max(128).describe("Identifier of this source.").optional(),
  })
  .describe("Source code configuration of a project.");

const projectArtifactsSchema = z
  .object({
    type: z
      .enum(["CODEPIPELINE", "S3", "NO_ARTIFACTS"])
      .describe("Kind of build output artifact."),
    location: z.string().describe("Bucket or pipeline location of the artifacts.").optional(),
    name: z.string().describe("Artifact object name.").optional(),
    path: z.string().describe("Path prefix inside the output bucket.").optional(),
    packaging: z.enum(["NONE", "ZIP"]).describe("Artifact packaging mode.").optional(),
    namespaceType: z
      .enum(["NONE", "BUILD_ID"])
      .describe("Whether the build ID is part of the artifact path.")
      .optional(),
    encryptionDisabled: z.boolean().describe("Skip artifact encryption.").optional(),
    overrideArtifactName: z.boolean().describe("Let the buildspec override the name.").optional(),
    artifactIdentifier: z.string().describe("Identifier of this artifact definition.").optional(),
  })
  .describe("Build output artifact configuration.");

const environmentVariableSchema = z
  .object({
    name: z.string().min(1).describe("Name of the environment variable."),
    value: z.string().describe("Value of the environment variable."),
    type: z
      .enum(["PLAINTEXT", "PARAMETER_STORE", "SECRETS_MANAGER"])
      .describe("Storage backend of the value.")
      .optional(),
  })
  .describe("One environment variable.");

const projectEnvironmentSchema = z
  .object({
    type: z
      .enum([
        "WINDOWS_CONTAINER",
        "LINUX_CONTAINER",
        "LINUX_GPU_CONTAINER",
        "ARM_CONTAINER",
        "WINDOWS_SERVER_2019_CONTAINER",
      ])
      .describe("Container flavour of the build environment."),
    image: z.string().min(1).describe("Docker image tag or digest."),
    computeType: z
      .enum([
        "BUILD_GENERAL1_SMALL",
        "BUILD_GENERAL1_MEDIUM",
        "BUILD_GENERAL1_LARGE",
        "BUILD_GENERAL1_2XLARGE",
      ])
      .describe("Compute class of the build environment."),
    environmentVariables: z
      .array(environmentVariableSchema)
      .describe("Variables exposed to the build.")
      .optional(),
    privilegedMode: z.boolean().describe("Run the Docker daemon in the build.").optional(),
    certificate: z.string().describe("S3 location of a PEM certificate.").optional(),
    imagePullCredentialsType: z
      .enum(["CODEBUILD", "SERVICE_ROLE"])
      .describe("Credentials used to pull the image.")
      .optional(),
  })
  .describe("Build environment of a project.");

const exportConfigSchema = z
  .object({
    exportConfigType: z.enum(["S3", "NO_EXPORT"]).describe("Where results are exported.").optional(),
    s3Destination: z
      .object({
        bucket: z.string().describe("S3 bucket receiving the raw report data.").optional(),
        path: z.string().describe("Path prefix inside the bucket.").optional(),
        packaging: z.enum(["ZIP", "NONE"]).describe("Export packaging mode.").optional(),
        encryptionDisabled: z.boolean().describe("Skip export encryption.").optional(),
      })
      .describe("S3 destination of the export.")
      .optional(),
  })
  .describe("Report export configuration.");

const filterGroupsSchema = z
  .array(
    z.array(
      z.object({
        type: z
          .enum([
            "EVENT",
            "BASE_REF",
            "HEAD_REF",
            "ACTOR_ACCOUNT_ID",
            "FILE_PATH",
            "COMMIT_MESSAGE",
          ])
          .describe("Filter dimension."),
        pattern: z.string().min(1).describe("Event list or regular expression to match."),
        excludeMatchedPattern: z
          .boolean()
          .describe("Invert the match so non-matching events trigger.")
          .optional(),
      })
    )
  )
  .describe("Groups of webhook filters; every group must match.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeBuildClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeBuildClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeBuildClient) => Promise<unknown>;
}

let sharedClient: CodeBuildClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeBuildClient {
  if (sharedClient === null) {
    sharedClient = new CodeBuildClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: CodeBuildClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchDeleteBuilds",
    description: "Deletes one or more CodeBuild builds.",
    inputSchema: z.object({ ids: idsSchema }),
    handler: (input, client) => client.batchDeleteBuilds(input),
  }),
  defineTool({
    name: "BatchGetBuildBatches",
    description: "Retrieves information about one or more batch builds.",
    inputSchema: z.object({ ids: idsSchema }),
    handler: (input, client) => client.batchGetBuildBatches(input),
  }),
  defineTool({
    name: "BatchGetBuilds",
    description: "Gets information about one or more builds.",
    inputSchema: z.object({ ids: idsSchema }),
    handler: (input, client) => client.batchGetBuilds(input),
  }),
  defineTool({
    name: "BatchGetProjects",
    description: "Gets information about one or more build projects.",
    inputSchema: z.object({ names: idsSchema }),
    handler: (input, client) => client.batchGetProjects(input),
  }),
  defineTool({
    name: "BatchGetReportGroups",
    description: "Returns an array of report groups.",
    inputSchema: z.object({ reportGroupArns: idsSchema }),
    handler: (input, client) => client.batchGetReportGroups(input),
  }),
  defineTool({
    name: "BatchGetReports",
    description: "Returns an array of reports.",
    inputSchema: z.object({ reportArns: idsSchema }),
    handler: (input, client) => client.batchGetReports(input),
  }),
  defineTool({
    name: "CreateProject",
    description: "Creates a CodeBuild build project.",
    inputSchema: z.object({
      name: projectNameSchema,
      source: projectSourceSchema,
      artifacts: projectArtifactsSchema,
      environment: projectEnvironmentSchema,
      serviceRole: z.string().min(1).describe("IAM role ARN used by the build."),
      description: z.string().max(255).describe("Human readable description.").optional(),
      timeoutInMinutes: z.number().int().min(5).max(480).describe("Build timeout.").optional(),
      queuedTimeoutInMinutes: z.number().int().min(5).max(480).describe("Queue timeout.").optional(),
      concurrentBuildLimit: z.number().int().describe("Maximum concurrent builds.").optional(),
    }),
    handler: (input, client) => client.createProject(input),
  }),
  defineTool({
    name: "CreateReportGroup",
    description: "Creates a report group that contains a collection of reports.",
    inputSchema: z.object({
      name: z.string().min(2).max(128).describe("Name of the report group."),
      type: z.enum(["TEST", "CODE_COVERAGE"]).describe("Kind of reports it holds."),
      exportConfig: exportConfigSchema,
    }),
    handler: (input, client) => client.createReportGroup(input),
  }),
  defineTool({
    name: "CreateWebhook",
    description: "Enables CodeBuild to rebuild a project when its repository changes.",
    inputSchema: z.object({
      projectName: projectNameSchema,
      branchFilter: z.string().describe("Regular expression of branches to build.").optional(),
      filterGroups: filterGroupsSchema.optional(),
      buildType: z.enum(["BUILD", "BUILD_BATCH"]).describe("Kind of build to trigger.").optional(),
    }),
    handler: (input, client) => client.createWebhook(input),
  }),
  defineTool({
    name: "DeleteBuildBatch",
    description: "Deletes a batch build.",
    inputSchema: z.object({ id: z.string().min(1).describe("Identifier of the batch build.") }),
    handler: (input, client) => client.deleteBuildBatch(input),
  }),
  defineTool({
    name: "DeleteProject",
    description: "Deletes a build project; its builds are not deleted.",
    inputSchema: z.object({ name: projectNameSchema }),
    handler: (input, client) => client.deleteProject(input),
  }),
  defineTool({
    name: "DeleteReport",
    description: "Deletes a report.",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.deleteReport(input),
  }),
  defineTool({
    name: "DeleteReportGroup",
    description: "Deletes a report group, optionally deleting its reports first.",
    inputSchema: z.object({
      arn: arnSchema,
      deleteReports: z
        .boolean()
        .describe("Delete the reports that belong to the group before deleting it.")
        .optional(),
    }),
    handler: (input, client) => client.deleteReportGroup(input),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes a resource policy identified by its resource ARN.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.deleteResourcePolicy(input),
  }),
  defineTool({
    name: "DeleteSourceCredentials",
    description: "Deletes a set of GitHub, GitHub Enterprise or Bitbucket source credentials.",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.deleteSourceCredentials(input),
  }),
  defineTool({
    name: "DeleteWebhook",
    description: "Stops CodeBuild from rebuilding a project when its repository changes.",
    inputSchema: z.object({ projectName: projectNameSchema }),
    handler: (input, client) => client.deleteWebhook(input),
  }),
  defineTool({
    name: "DescribeCodeCoverages",
    description: "Retrieves one or more code coverage reports.",
    inputSchema: z.object({
      reportArn: reportArnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      sortOrder: sortOrderSchema.optional(),
      sortBy: z
        .enum(["LINE_COVERAGE_PERCENTAGE", "FILE_PATH"])
        .describe("Sort key of the returned coverages.")
        .optional(),
      minLineCoveragePercentage: z
        .number()
        .min(0)
        .max(100)
        .describe("Minimum line coverage percentage to report.")
        .optional(),
      maxLineCoveragePercentage: z
        .number()
        .min(0)
        .max(100)
        .describe("Maximum line coverage percentage to report.")
        .optional(),
    }),
    handler: (input, client) => client.describeCodeCoverages(input),
  }),
  defineTool({
    name: "DescribeTestCases",
    description: "Returns a list of details about test cases for a report.",
    inputSchema: z.object({
      reportArn: reportArnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filter: z
        .object({
          status: z
            .enum(["SUCCEEDED", "FAILED", "ERROR", "SKIPPED", "UNKNOWN"])
            .describe("Only return test cases with this status.")
            .optional(),
          keyword: z.string().describe("Substring matched against name or prefix.").optional(),
        })
        .describe("Filter applied to the returned test cases.")
        .optional(),
    }),
    handler: (input, client) => client.describeTestCases(input),
  }),
  defineTool({
    name: "GetReportGroupTrend",
    description: "Analyzes and accumulates test report values for a report group.",
    inputSchema: z.object({
      reportGroupArn: reportArnSchema,
      numOfReports: maxResultsSchema.optional(),
      trendField: z
        .enum([
          "PASS_RATE",
          "DURATION",
          "TOTAL",
          "LINE_COVERAGE",
          "LINES_COVERED",
          "LINES_MISSED",
          "BRANCH_COVERAGE",
          "BRANCHES_COVERED",
          "BRANCHES_MISSED",
        ])
        .describe("Report value to accumulate."),
    }),
    handler: (input, client) => client.getReportGroupTrend(input),
  }),
  defineTool({
    name: "GetResourcePolicy",
    description: "Gets a resource policy identified by its resource ARN.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.getResourcePolicy(input),
  }),
  defineTool({
    name: "ImportSourceCredentials",
    description: "Imports source repository credentials for a CodeBuild project.",
    inputSchema: z.object({
      username: z
        .string()
        .min(1)
        .describe("Bitbucket username when authType is BASIC_AUTH.")
        .optional(),
      token: z.string().min(1).describe("Personal access token or Bitbucket app password."),
      serverType: z
        .enum(["GITHUB", "BITBUCKET", "GITHUB_ENTERPRISE"])
        .describe("Source provider of the credentials."),
      authType: z
        .enum(["OAUTH", "BASIC_AUTH", "PERSONAL_ACCESS_TOKEN"])
        .describe("Authentication flavour of the credentials."),
      shouldOverwrite: z.boolean().describe("Overwrite credentials that already exist.").optional(),
    }),
    handler: (input, client) => client.importSourceCredentials(input),
  }),
  defineTool({
    name: "InvalidateProjectCache",
    description: "Resets the cache for a project.",
    inputSchema: z.object({ projectName: projectNameSchema }),
    handler: (input, client) => client.invalidateProjectCache(input),
  }),
  defineTool({
    name: "ListBuildBatches",
    description: "Retrieves the identifiers of the batch builds in the current region.",
    inputSchema: z.object({
      filter: statusFilterSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listBuildBatches(input),
  }),
  defineTool({
    name: "ListBuildBatchesForProject",
    description: "Retrieves the identifiers of the batch builds for a specific project.",
    inputSchema: z.object({
      projectName: projectNameSchema.optional(),
      filter: statusFilterSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listBuildBatchesForProject(input),
  }),
  defineTool({
    name: "ListBuilds",
    description: "Gets a list of build IDs, each representing a single build.",
    inputSchema: z.object({
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listBuilds(input),
  }),
  defineTool({
    name: "ListBuildsForProject",
    description: "Gets a list of build identifiers for the specified build project.",
    inputSchema: z.object({
      projectName: projectNameSchema,
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listBuildsForProject(input),
  }),
  defineTool({
    name: "ListCuratedEnvironmentImages",
    description: "Gets information about Docker images that are managed by CodeBuild.",
    inputSchema: z.object({}),
    handler: (input, client) => client.listCuratedEnvironmentImages(input),
  }),
  defineTool({
    name: "ListProjects",
    description: "Gets a list of build project names.",
    inputSchema: z.object({
      sortBy: z
        .enum(["NAME", "CREATED_TIME", "LAST_MODIFIED_TIME"])
        .describe("Criterion used to order the project names.")
        .optional(),
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listProjects(input),
  }),
  defineTool({
    name: "ListReportGroups",
    description: "Gets a list of ARNs for the report groups in the current account.",
    inputSchema: z.object({
      sortOrder: sortOrderSchema.optional(),
      sortBy: z
        .enum(["NAME", "CREATED_TIME", "LAST_MODIFIED_TIME"])
        .describe("Criterion used to order the report groups.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listReportGroups(input),
  }),
  defineTool({
    name: "ListReports",
    description: "Returns a list of ARNs for the reports in the current account.",
    inputSchema: z.object({
      sortOrder: sortOrderSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filter: reportFilterSchema.optional(),
    }),
    handler: (input, client) => client.listReports(input),
  }),
  defineTool({
    name: "ListReportsForReportGroup",
    description: "Returns a list of ARNs for the reports that belong to a report group.",
    inputSchema: z.object({
      reportGroupArn: reportArnSchema,
      nextToken: nextTokenSchema.optional(),
      sortOrder: sortOrderSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filter: reportFilterSchema.optional(),
    }),
    handler: (input, client) => client.listReportsForReportGroup(input),
  }),
  defineTool({
    name: "ListSharedProjects",
    description: "Gets a list of projects shared with other accounts or users.",
    inputSchema: z.object({
      sortBy: z
        .enum(["ARN", "MODIFIED_TIME"])
        .describe("Criterion used to order the shared projects.")
        .optional(),
      sortOrder: sortOrderSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listSharedProjects(input),
  }),
  defineTool({
    name: "ListSharedReportGroups",
    description: "Gets a list of report groups shared with other accounts or users.",
    inputSchema: z.object({
      sortOrder: sortOrderSchema.optional(),
      sortBy: z
        .enum(["ARN", "MODIFIED_TIME"])
        .describe("Criterion used to order the shared report groups.")
        .optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listSharedReportGroups(input),
  }),
  defineTool({
    name: "ListSourceCredentials",
    description: "Returns a list of source credentials information objects.",
    inputSchema: z.object({}),
    handler: (input, client) => client.listSourceCredentials(input),
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Stores a resource policy for a project or report group ARN.",
    inputSchema: z.object({
      policy: z.string().min(1).describe("JSON formatted resource policy document."),
      resourceArn: arnSchema,
    }),
    handler: (input, client) => client.putResourcePolicy(input),
  }),
  defineTool({
    name: "RetryBuild",
    description: "Restarts a build.",
    inputSchema: z.object({ id: z.string().min(1).describe("Identifier of the build.").optional() }),
    handler: (input, client) => client.retryBuild(input),
  }),
  defineTool({
    name: "RetryBuildBatch",
    description: "Restarts a failed batch build.",
    inputSchema: z.object({
      id: z.string().min(1).describe("Identifier of the batch build.").optional(),
      retryType: z
        .enum(["RETRY_ALL_BUILDS", "RETRY_FAILED_BUILDS"])
        .describe("Which builds of the batch to retry.")
        .optional(),
    }),
    handler: (input, client) => client.retryBuildBatch(input),
  }),
  defineTool({
    name: "StartBuild",
    description: "Starts running a build.",
    inputSchema: z.object({
      projectName: projectNameSchema,
      sourceVersion: z.string().describe("Source version to build.").optional(),
      environmentVariablesOverride: z
        .array(environmentVariableSchema)
        .describe("Environment variables that override the project ones.")
        .optional(),
    }),
    handler: (input, client) => client.startBuild(input),
  }),
  defineTool({
    name: "StartBuildBatch",
    description: "Starts a batch build for a project.",
    inputSchema: z.object({
      projectName: projectNameSchema,
      sourceVersion: z.string().describe("Source version to build.").optional(),
      environmentVariablesOverride: z
        .array(environmentVariableSchema)
        .describe("Environment variables that override the project ones.")
        .optional(),
    }),
    handler: (input, client) => client.startBuildBatch(input),
  }),
  defineTool({
    name: "StopBuild",
    description: "Attempts to stop a running build.",
    inputSchema: z.object({ id: z.string().min(1).describe("Identifier of the build.") }),
    handler: (input, client) => client.stopBuild(input),
  }),
  defineTool({
    name: "StopBuildBatch",
    description: "Stops a running batch build.",
    inputSchema: z.object({ id: z.string().min(1).describe("Identifier of the batch build.") }),
    handler: (input, client) => client.stopBuildBatch(input),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Changes the settings of a build project.",
    inputSchema: z.object({
      name: projectNameSchema,
      description: z.string().max(255).describe("Replacement description.").optional(),
      source: projectSourceSchema.optional(),
      artifacts: projectArtifactsSchema.optional(),
      environment: projectEnvironmentSchema.optional(),
      serviceRole: z.string().min(1).describe("Replacement IAM role ARN.").optional(),
      timeoutInMinutes: z.number().int().min(5).max(480).describe("Build timeout.").optional(),
      concurrentBuildLimit: z.number().int().describe("Maximum concurrent builds.").optional(),
    }),
    handler: (input, client) => client.updateProject(input),
  }),
  defineTool({
    name: "UpdateProjectVisibility",
    description: "Changes the public visibility of a project.",
    inputSchema: z.object({
      projectArn: arnSchema,
      projectVisibility: z
        .enum(["PUBLIC_READ", "PRIVATE"])
        .describe("New visibility of the project's builds."),
      resourceAccessRole: z
        .string()
        .min(1)
        .describe("IAM role granting access to logs and artifacts.")
        .optional(),
    }),
    handler: (input, client) => client.updateProjectVisibility(input),
  }),
  defineTool({
    name: "UpdateReportGroup",
    description: "Updates a report group.",
    inputSchema: z.object({
      arn: arnSchema,
      exportConfig: exportConfigSchema.optional(),
    }),
    handler: (input, client) => client.updateReportGroup(input),
  }),
  defineTool({
    name: "UpdateWebhook",
    description: "Updates the webhook associated with a CodeBuild build project.",
    inputSchema: z.object({
      projectName: projectNameSchema,
      branchFilter: z.string().describe("Regular expression of branches to build.").optional(),
      rotateSecret: z.boolean().describe("Rotate the repository secret token.").optional(),
      filterGroups: filterGroupsSchema.optional(),
      buildType: z.enum(["BUILD", "BUILD_BATCH"]).describe("Kind of build to trigger.").optional(),
    }),
    handler: (input, client) => client.updateWebhook(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: CodeBuildClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    return Promise.reject(new Error(`Unknown MCP tool: ${name}`));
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
