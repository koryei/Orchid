/**
 * Strict Zod input schemas for every AWS CodeBuild (2016-10-06) operation.
 *
 * Living in `@factory/core` keeps the per-package MCP server a thin wiring
 * layer: a package only declares its operation table and calls
 * {@link codebuildToolSchema} for each row.
 */
import { z } from "zod";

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

const paging = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
  sortOrder: sortOrderSchema.optional(),
};

const keySchemas: Record<string, z.ZodTypeAny> = {
  ids: idsSchema,
  names: idsSchema,
  name: projectNameSchema,
  projectName: projectNameSchema,
  arn: arnSchema,
  reportArn: arnSchema.describe("ARN of the report to operate on."),
  reportGroupArn: arnSchema.describe("ARN of the report group to operate on."),
  resourceArn: arnSchema,
  projectArn: arnSchema,
  id: z.string().min(1).describe("Identifier of the build or batch build."),
  token: z.string().min(1).describe("Personal access token or app password."),
  policy: z.string().min(1).describe("JSON formatted resource policy document."),
};

const extraFields: Record<string, z.ZodRawShape> = {
  CreateWebhook: {
    branchFilter: z.string().describe("Regular expression of branches to build.").optional(),
    buildType: z.enum(["BUILD", "BUILD_BATCH"]).describe("Kind of build to trigger.").optional(),
  },
  DeleteReportGroup: {
    deleteReports: z.boolean().describe("Delete the reports of the group first.").optional(),
  },
  DescribeCodeCoverages: {
    ...paging,
    sortBy: z
      .enum(["LINE_COVERAGE_PERCENTAGE", "FILE_PATH"])
      .describe("Sort key of the returned coverages.")
      .optional(),
  },
  DescribeTestCases: paging,
  ImportSourceCredentials: {
    username: z.string().min(1).describe("Bitbucket username for BASIC_AUTH.").optional(),
    serverType: z
      .enum(["GITHUB", "BITBUCKET", "GITHUB_ENTERPRISE"])
      .describe("Source provider of the credentials."),
    authType: z
      .enum(["OAUTH", "BASIC_AUTH", "PERSONAL_ACCESS_TOKEN"])
      .describe("Authentication flavour of the credentials."),
  },
  ListBuildBatches: paging,
  ListBuildBatchesForProject: { ...paging, projectName: projectNameSchema.optional() },
  ListBuilds: { nextToken: nextTokenSchema.optional(), sortOrder: sortOrderSchema.optional() },
  ListBuildsForProject: {
    nextToken: nextTokenSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
  },
  ListProjects: {
    sortBy: z
      .enum(["NAME", "CREATED_TIME", "LAST_MODIFIED_TIME"])
      .describe("Criterion used to order the project names.")
      .optional(),
    ...paging,
  },
  ListReportGroups: paging,
  ListReports: paging,
  ListReportsForReportGroup: paging,
  ListSharedProjects: paging,
  ListSharedReportGroups: paging,
  RetryBuild: { id: z.string().min(1).describe("Identifier of the build.").optional() },
  RetryBuildBatch: {
    id: z.string().min(1).describe("Identifier of the batch build.").optional(),
    retryType: z
      .enum(["RETRY_ALL_BUILDS", "RETRY_FAILED_BUILDS"])
      .describe("Which builds of the batch to retry.")
      .optional(),
  },
  StartBuild: { sourceVersion: z.string().describe("Source version to build.").optional() },
  StartBuildBatch: { sourceVersion: z.string().describe("Source version to build.").optional() },
  UpdateProject: {
    description: z.string().max(255).describe("Replacement description.").optional(),
    serviceRole: z.string().min(1).describe("Replacement IAM role ARN.").optional(),
  },
  UpdateProjectVisibility: {
    resourceAccessRole: z
      .string()
      .min(1)
      .describe("IAM role granting access to logs and artifacts.")
      .optional(),
  },
  UpdateReportGroup: {},
  UpdateWebhook: {
    branchFilter: z.string().describe("Regular expression of branches to build.").optional(),
    rotateSecret: z.boolean().describe("Rotate the repository secret token.").optional(),
    buildType: z.enum(["BUILD", "BUILD_BATCH"]).describe("Kind of build to trigger.").optional(),
  },
};

/** Builds the strict input schema of one CodeBuild operation row. */
export function codebuildToolSchema(operationId: string, requiredKey: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  const required = keySchemas[requiredKey];
  if (required !== undefined) {
    shape[requiredKey] = required;
  }
  Object.assign(shape, extraFields[operationId] ?? {});
  return z.object(shape);
}
