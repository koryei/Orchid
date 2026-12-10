/**
 * Semantic MCP server for the AWS Serverless Application Repository
 * (2017-09-08).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ServerlessRepoClient,
  type ApplicationPolicyStatement,
  type CreateApplicationInput,
  type CreateApplicationVersionInput,
  type CreateCloudFormationChangeSetInput,
  type CreateCloudFormationTemplateInput,
  type JsonObject,
  type PutApplicationPolicyInput,
  type UnshareApplicationInput,
  type UpdateApplicationInput,
} from "./client";

const applicationIdSchema = z
  .string()
  .min(1)
  .describe(
    "Amazon Resource Name (ARN) of the application, e.g. arn:aws:serverlessrepo:us-east-1:123456789012:applications/my-app."
  );

const semanticVersionSchema = z
  .string()
  .regex(/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/)
  .describe("Semantic version of the application, e.g. 1.0.0.");

const templateIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("UUID returned by CreateCloudFormationTemplate.");

const maxItemsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Total number of items to return; at most 100.");

const nextTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Token returned by a previous call to continue pagination.");

const labelListSchema = z
  .array(z.string().min(1).max(127))
  .max(10)
  .describe("Labels improving discovery of the app in search results; at most 10.");

const statementSchema = z
  .object({
    Principals: z
      .array(z.string().min(1))
      .min(1)
      .describe('AWS account IDs, or "*" to make the application public.'),
    Actions: z
      .array(z.string().min(1))
      .min(1)
      .describe("Actions supported for the application, e.g. Deploy, GetApplication."),
    PrincipalOrgIDs: z
      .array(z.string().min(1))
      .optional()
      .describe("AWS IAM principal organization IDs used as a condition."),
    StatementId: z.string().min(1).optional().describe("Unique ID of the statement."),
  })
  .describe("Policy statement applied to the application.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServerlessRepoClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ServerlessRepoClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ServerlessRepoClient) => Promise<unknown>;
}

let sharedClient: ServerlessRepoClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ServerlessRepoClient {
  if (sharedClient === null) {
    sharedClient = new ServerlessRepoClient();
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
    handler: (input: unknown, client?: ServerlessRepoClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApplication",
    description:
      "Creates a serverless application in the repository, optionally publishing its first version.",
    method: "POST",
    path: "/applications",
    inputSchema: z.object({
      author: z.string().min(1).max(127).describe("Name of the author publishing the app."),
      description: z
        .string()
        .min(1)
        .max(256)
        .describe("Description of the application."),
      name: z
        .string()
        .min(1)
        .max(140)
        .regex(/^[a-zA-Z0-9-]+$/)
        .describe("Name of the application to publish."),
      homePageUrl: z.string().optional().describe("URL with more information about the app."),
      labels: labelListSchema.optional(),
      licenseBody: z.string().optional().describe("Local license file content."),
      licenseUrl: z.string().optional().describe("S3 link to the license of the app."),
      readmeBody: z.string().optional().describe("Local Markdown readme content."),
      readmeUrl: z.string().optional().describe("S3 link to the Markdown readme."),
      semanticVersion: semanticVersionSchema.optional(),
      sourceCodeArchiveUrl: z
        .string()
        .optional()
        .describe("S3 link to the ZIP archive of the application source code."),
      sourceCodeUrl: z.string().optional().describe("Public repository link of the source code."),
      spdxLicenseId: z.string().optional().describe("Valid SPDX license identifier."),
      templateBody: z.string().optional().describe("Local raw packaged AWS SAM template."),
      templateUrl: z.string().optional().describe("S3 link to the packaged AWS SAM template."),
    }),
    handler: (input, client) => client.createApplication(input as CreateApplicationInput),
  }),
  defineTool({
    name: "ListApplications",
    description: "Lists the serverless applications owned by the requester.",
    method: "GET",
    path: "/applications",
    inputSchema: z.object({
      maxItems: maxItemsSchema,
      nextToken: nextTokenSchema,
      MaxItems: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client) => client.listApplications(input),
  }),
  defineTool({
    name: "CreateApplicationVersion",
    description: "Creates a new version of an existing serverless application.",
    method: "PUT",
    path: "/applications/{applicationId}/versions/{semanticVersion}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      semanticVersion: semanticVersionSchema,
      sourceCodeArchiveUrl: z.string().optional(),
      sourceCodeUrl: z.string().optional(),
      templateBody: z.string().optional(),
      templateUrl: z.string().optional(),
    }),
    handler: (input, client) => {
      const { applicationId, semanticVersion, ...body } = input;
      return client.createApplicationVersion(
        applicationId,
        semanticVersion,
        body as CreateApplicationVersionInput
      );
    },
  }),
  defineTool({
    name: "CreateCloudFormationChangeSet",
    description: "Creates an AWS CloudFormation change set for the given application.",
    method: "POST",
    path: "/applications/{applicationId}/changesets",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      stackName: z.string().min(1).describe("Name of the stack the change set targets."),
      capabilities: z.array(z.string()).optional().describe("Acknowledged stack capabilities."),
      changeSetName: z.string().optional().describe("Name of the change set."),
      clientToken: z.string().optional().describe("Idempotency token of the request."),
      description: z.string().optional().describe("Description of the change set."),
      notificationArns: z.array(z.string()).optional().describe("SNS topics for notifications."),
      parameterOverrides: z
        .array(z.object({ Name: z.string(), Value: z.string() }))
        .optional()
        .describe("Parameter values for the application."),
      resourceTypes: z.array(z.string()).optional().describe("Resource types of the template."),
      rollbackConfiguration: z
        .object({
          MonitoringTimeInMinutes: z.number().int().optional(),
          RollbackTriggers: z.array(z.object({ Arn: z.string(), Type: z.string() })).optional(),
        })
        .optional()
        .describe("Rollback configuration of the stack."),
      semanticVersion: semanticVersionSchema.optional(),
      tags: z
        .array(z.object({ Key: z.string(), Value: z.string() }))
        .optional()
        .describe("Tags applied to the change set."),
      templateId: templateIdSchema.optional(),
    }),
    handler: (input, client) => {
      const { applicationId, ...body } = input;
      return client.createCloudFormationChangeSet(
        applicationId,
        body as CreateCloudFormationChangeSetInput
      );
    },
  }),
  defineTool({
    name: "CreateCloudFormationTemplate",
    description: "Creates an AWS CloudFormation template for the given application version.",
    method: "POST",
    path: "/applications/{applicationId}/templates",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      semanticVersion: semanticVersionSchema.optional(),
    }),
    handler: (input, client) => {
      const { applicationId, ...body } = input;
      return client.createCloudFormationTemplate(
        applicationId,
        body as CreateCloudFormationTemplateInput
      );
    },
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Deletes the specified serverless application.",
    method: "DELETE",
    path: "/applications/{applicationId}",
    inputSchema: z.object({ applicationId: applicationIdSchema }),
    handler: (input, client) => client.deleteApplication(input.applicationId),
  }),
  defineTool({
    name: "GetApplication",
    description: "Gets the specified serverless application with its version details.",
    method: "GET",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      semanticVersion: semanticVersionSchema.optional(),
    }),
    handler: (input, client) => {
      const { applicationId, semanticVersion } = input;
      return client.getApplication(
        applicationId,
        semanticVersion === undefined ? {} : { semanticVersion }
      );
    },
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates the metadata of the specified serverless application.",
    method: "PATCH",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      author: z.string().min(1).max(127).optional(),
      description: z.string().min(1).max(256).optional(),
      homePageUrl: z.string().optional(),
      labels: labelListSchema.optional(),
      readmeBody: z.string().optional(),
      readmeUrl: z.string().optional(),
    }),
    handler: (input, client) => {
      const { applicationId, ...body } = input;
      return client.updateApplication(applicationId, body as UpdateApplicationInput);
    },
  }),
  defineTool({
    name: "GetApplicationPolicy",
    description: "Retrieves the resource-based policy attached to the application.",
    method: "GET",
    path: "/applications/{applicationId}/policy",
    inputSchema: z.object({ applicationId: applicationIdSchema }),
    handler: (input, client) => client.getApplicationPolicy(input.applicationId),
  }),
  defineTool({
    name: "PutApplicationPolicy",
    description: "Sets the resource-based permission policy for the application.",
    method: "PUT",
    path: "/applications/{applicationId}/policy",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      statements: z
        .array(statementSchema)
        .min(1)
        .describe("Policy statements applied to the application."),
    }),
    handler: (input, client) => {
      const { applicationId, statements } = input;
      const body: PutApplicationPolicyInput = {
        statements: statements as ApplicationPolicyStatement[],
      };
      return client.putApplicationPolicy(applicationId, body);
    },
  }),
  defineTool({
    name: "GetCloudFormationTemplate",
    description: "Gets the specified AWS CloudFormation template of an application.",
    method: "GET",
    path: "/applications/{applicationId}/templates/{templateId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      templateId: templateIdSchema,
    }),
    handler: (input, client) =>
      client.getCloudFormationTemplate(input.applicationId, input.templateId),
  }),
  defineTool({
    name: "ListApplicationDependencies",
    description: "Retrieves the list of applications nested in the containing application.",
    method: "GET",
    path: "/applications/{applicationId}/dependencies",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      maxItems: maxItemsSchema,
      nextToken: nextTokenSchema,
      semanticVersion: semanticVersionSchema.optional(),
      MaxItems: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client) => {
      const { applicationId, ...query } = input;
      return client.listApplicationDependencies(applicationId, query);
    },
  }),
  defineTool({
    name: "ListApplicationVersions",
    description: "Lists the versions of the specified serverless application.",
    method: "GET",
    path: "/applications/{applicationId}/versions",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      maxItems: maxItemsSchema,
      nextToken: nextTokenSchema,
      MaxItems: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client) => {
      const { applicationId, ...query } = input;
      return client.listApplicationVersions(applicationId, query);
    },
  }),
  defineTool({
    name: "UnshareApplication",
    description: "Unshares an application from an AWS Organization.",
    method: "POST",
    path: "/applications/{applicationId}/unshare",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      organizationId: z
        .string()
        .min(1)
        .describe("AWS Organization ID to unshare the application from."),
    }),
    handler: (input, client) => {
      const body: UnshareApplicationInput = { organizationId: input.organizationId };
      return client.unshareApplication(input.applicationId, body);
    },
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
  client?: ServerlessRepoClient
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
