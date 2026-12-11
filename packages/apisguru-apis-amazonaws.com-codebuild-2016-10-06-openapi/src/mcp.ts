/**
 * Semantic MCP server for AWS CodeBuild (2016-10-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool list is derived from {@link OPERATION_ROWS}, so a new operation is
 * one extra table row rather than a hand-written tool definition.
 */
import { z } from "zod";
import {
  CodeBuildClient,
  type JsonObject,
  OPERATION_ROWS,
  targetPath,
} from "./client";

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

const paging = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
  sortOrder: sortOrderSchema.optional(),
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

function buildSchema(operationId: string, requiredKey: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  const required = keySchemas[requiredKey];
  if (required !== undefined) {
    shape[requiredKey] = required;
  }
  Object.assign(shape, extraFields[operationId] ?? {});
  return z.object(shape);
}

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

let sharedClient: CodeBuildClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeBuildClient {
  if (sharedClient === null) {
    sharedClient = new CodeBuildClient();
  }
  return sharedClient;
}

function defineTool(operationId: string, requiredKey: string): McpTool {
  const inputSchema = buildSchema(operationId, requiredKey);
  return {
    name: operationId,
    description: `Invokes the ${operationId} operation of the CodeBuild API.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema,
    handler: async (input: unknown, client?: CodeBuildClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      return target.call(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_ROWS.map((row) => defineTool(row[0], row[1]));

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
