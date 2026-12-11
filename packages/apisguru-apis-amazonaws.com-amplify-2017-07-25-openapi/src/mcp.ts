/**
 * Semantic MCP server for the AWS Amplify API (2017-07-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Untrusted tool input is bounded before it reaches a schema: nesting depth,
 * node count, string length and prototype-polluting keys are all refused, and
 * rejection messages carry only a field path and an issue code so a submitted
 * value (and any credential inside it) is never echoed back.
 */
import { z } from "zod";
import { assertBoundedInput } from "./security";
import {
  AmplifyClient,
  type CreateAppRequest,
  type CreateBackendEnvironmentRequest,
  type CreateBranchRequest,
  type CreateDeploymentRequest,
  type CreateDomainAssociationRequest,
  type CreateWebhookRequest,
  type GenerateAccessLogsRequest,
  type JsonObject,
  type StartDeploymentRequest,
  type StartJobRequest,
  type TagResourceRequest,
  type UpdateAppRequest,
  type UpdateBranchRequest,
  type UpdateDomainAssociationRequest,
  type UpdateWebhookRequest,
} from "./client";

const appIdSchema = z
  .string()
  .regex(/^d[a-z0-9]+$/)
  .min(1)
  .max(20)
  .describe("Unique ID for an Amplify app, e.g. d1abcdefghijkl.");

const branchNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of a branch that is part of an Amplify app.");

const jobIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .max(255)
  .describe("Unique numeric ID for a job.");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of a backend environment of an Amplify app.");

const domainNameSchema = z
  .string()
  .max(64)
  .refine(isDomainName, { message: "Not a valid fully qualified domain name" })
  .describe("Fully qualified domain name, e.g. example.com.");

const webhookIdSchema = z
  .string()
  .max(255)
  .describe("Unique ID for a webhook.");

const artifactIdSchema = z
  .string()
  .max(255)
  .describe("Unique ID for an artifact.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:amplify:.*/)
  .max(2048)
  .describe("Amazon Resource Name of an Amplify resource.");

const nextTokenSchema = z
  .string()
  .max(2000)
  .describe("Pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of records to list in a single response.");

const platformSchema = z
  .enum(["WEB", "WEB_DYNAMIC", "WEB_COMPUTE"])
  .describe("Hosting platform: WEB (static), WEB_COMPUTE (SSR) or WEB_DYNAMIC (legacy SSR).");

const stageSchema = z
  .enum(["PRODUCTION", "BETA", "DEVELOPMENT", "EXPERIMENTAL", "PULL_REQUEST"])
  .describe("Deployment stage of the branch.");

const jobTypeSchema = z
  .enum(["RELEASE", "RETRY", "MANUAL", "WEB_HOOK"])
  .describe("Type of job to start: RELEASE, RETRY, MANUAL or WEB_HOOK.");

const environmentVariablesSchema = z
  .record(z.string().max(5500))
  .refine(isBoundedRecord, { message: "At most 50 environment variables" })
  .describe("Map of environment variable name to value.");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine(isBoundedRecord, { message: "At most 50 tags" })
  .describe("Map of tag key to tag value, at most 50 entries.");

const customRulesSchema = z
  .array(
    z.object({
      source: z.string().min(1).max(2048).describe("Source pattern of the rule."),
      target: z.string().min(1).max(2048).describe("Target pattern of the rule."),
      status: z.string().min(3).max(7).optional().describe("HTTP status code, e.g. 200 or 302."),
      condition: z.string().max(2048).optional().describe("Condition such as a country code."),
    })
  )
  .max(100)
  .describe("Custom rewrite and redirect rules for the app.");

const autoBranchCreationConfigSchema = z
  .object({
    stage: stageSchema.optional(),
    framework: z.string().max(255).optional(),
    enableAutoBuild: z.boolean().optional(),
    environmentVariables: environmentVariablesSchema.optional(),
    basicAuthCredentials: z.string().max(2000).optional(),
    enableBasicAuth: z.boolean().optional(),
    enablePerformanceMode: z.boolean().optional(),
    buildSpec: z.string().min(1).max(25000).optional(),
    enablePullRequestPreview: z.boolean().optional(),
    pullRequestEnvironmentName: z.string().max(20).optional(),
  })
  .describe("Configuration applied to automatically created branches.");

const subDomainSettingsSchema = z
  .array(
    z.object({
      prefix: z.string().max(255).describe("Subdomain prefix."),
      branchName: branchNameSchema,
    })
  )
  .max(500)
  .describe("Subdomain prefix to branch mappings for a domain association.");

const autoSubDomainPatternsSchema = z
  .array(z.string().min(1).max(2048))
  .max(100)
  .describe("Branch patterns for automatic subdomain creation.");

const autoSubDomainRoleSchema = z
  .string()
  .max(1000)
  .describe("IAM service role ARN used to create subdomains automatically.");

const pageSchema = { nextToken: nextTokenSchema.optional(), maxResults: maxResultsSchema.optional() };

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AmplifyClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AmplifyClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AmplifyClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: AmplifyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AmplifyClient {
  if (sharedClient === null) {
    sharedClient = new AmplifyClient();
  }
  return sharedClient;
}

/** Mutable view of a tool, used to install the hardened schema in place. */
interface HardenedToolView {
  inputSchema: z.ZodTypeAny;
}

/**
 * Wraps `schema` with the shared hostile-input limits so oversized, deeply
 * nested or prototype-polluting payloads are refused before any field
 * validation runs.
 */
function boundedSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z.unknown().superRefine((value, ctx) => {
    try {
      assertBoundedInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid tool input",
      });
      return;
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${issue.path.join(".") || "(root)"}: ${issue.code}`,
        });
      }
    }
  });
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const tool: McpTool = {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: boundedSchema(spec.inputSchema),
    handler: (input: unknown, client?: AmplifyClient): Promise<unknown> => {
      const parsed = tool.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
  return tool;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApp",
    description: "Creates a new Amplify app.",
    method: "POST",
    path: "/apps",
    inputSchema: z.object({
      name: z.string().min(1).max(255).describe("Name for the Amplify app."),
      description: z.string().max(1000).optional(),
      repository: z.string().max(1000).optional(),
      platform: platformSchema.optional(),
      iamServiceRoleArn: z.string().max(1000).optional(),
      oauthToken: z.string().min(1).max(255).optional(),
      accessToken: z.string().min(1).max(255).optional(),
      environmentVariables: environmentVariablesSchema.optional(),
      enableBranchAutoBuild: z.boolean().optional(),
      enableBranchAutoDeletion: z.boolean().optional(),
      enableBasicAuth: z.boolean().optional(),
      basicAuthCredentials: z.string().max(2000).optional(),
      customRules: customRulesSchema.optional(),
      tags: tagMapSchema.optional(),
      buildSpec: z.string().min(1).max(25000).optional(),
      customHeaders: z.string().max(25000).optional(),
      enableAutoBranchCreation: z.boolean().optional(),
      autoBranchCreationPatterns: z.array(z.string().min(1).max(2048)).max(100).optional(),
      autoBranchCreationConfig: autoBranchCreationConfigSchema.optional(),
    }),
    handler: (input, client) => client.createApp(input as CreateAppRequest),
  }),
  defineTool({
    name: "ListApps",
    description: "Returns a list of the existing Amplify apps.",
    method: "GET",
    path: "/apps",
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listApps(input),
  }),
  defineTool({
    name: "CreateBackendEnvironment",
    description: "Creates a new backend environment for an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/backendenvironments",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema,
      stackName: z.string().min(1).max(255).optional(),
      deploymentArtifacts: z.string().min(1).max(1000).optional(),
    }),
    handler: (input, client) =>
      client.createBackendEnvironment(input.appId, input as CreateBackendEnvironmentRequest),
  }),
  defineTool({
    name: "ListBackendEnvironments",
    description: "Lists the backend environments for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/backendenvironments",
    inputSchema: z.object({
      appId: appIdSchema,
      environmentName: environmentNameSchema.optional(),
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listBackendEnvironments(input.appId, {
        environmentName: input.environmentName,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "CreateBranch",
    description: "Creates a new branch for an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/branches",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      description: z.string().max(1000).optional(),
      stage: stageSchema.optional(),
      framework: z.string().max(255).optional(),
      enableNotification: z.boolean().optional(),
      enableAutoBuild: z.boolean().optional(),
      environmentVariables: environmentVariablesSchema.optional(),
      basicAuthCredentials: z.string().max(2000).optional(),
      enableBasicAuth: z.boolean().optional(),
      enablePerformanceMode: z.boolean().optional(),
      tags: tagMapSchema.optional(),
      buildSpec: z.string().min(1).max(25000).optional(),
      ttl: z.string().max(32).optional(),
      displayName: z.string().max(255).optional(),
      enablePullRequestPreview: z.boolean().optional(),
      pullRequestEnvironmentName: z.string().max(20).optional(),
      backendEnvironmentArn: z.string().max(1000).optional(),
    }),
    handler: (input, client) => {
      const { appId, ...body } = input;
      return client.createBranch(appId, body as CreateBranchRequest);
    },
  }),
  defineTool({
    name: "ListBranches",
    description: "Lists the branches of an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/branches",
    inputSchema: z.object({ appId: appIdSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listBranches(input.appId, {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "CreateDeployment",
    description: "Creates a deployment for a manually deployed Amplify app.",
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}/deployments",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      fileMap: z
        .record(z.string().max(32))
        .optional()
        .describe("Map of file name to file content MD5 hash."),
    }),
    handler: (input, client) => {
      const body: CreateDeploymentRequest = { fileMap: input.fileMap };
      return client.createDeployment(input.appId, input.branchName, body);
    },
  }),
  defineTool({
    name: "CreateDomainAssociation",
    description: "Creates a new domain association for an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/domains",
    inputSchema: z.object({
      appId: appIdSchema,
      domainName: domainNameSchema,
      subDomainSettings: subDomainSettingsSchema,
      enableAutoSubDomain: z.boolean().optional(),
      autoSubDomainCreationPatterns: autoSubDomainPatternsSchema.optional(),
      autoSubDomainIAMRole: autoSubDomainRoleSchema.optional(),
    }),
    handler: (input, client) => {
      const { appId, ...body } = input;
      return client.createDomainAssociation(appId, body as CreateDomainAssociationRequest);
    },
  }),
  defineTool({
    name: "ListDomainAssociations",
    description: "Returns the domain associations for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/domains",
    inputSchema: z.object({ appId: appIdSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listDomainAssociations(input.appId, {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "CreateWebhook",
    description: "Creates a new webhook on an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/webhooks",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      description: z.string().max(1000).optional(),
    }),
    handler: (input, client) => {
      const body: CreateWebhookRequest = {
        branchName: input.branchName,
        description: input.description,
      };
      return client.createWebhook(input.appId, body);
    },
  }),
  defineTool({
    name: "ListWebhooks",
    description: "Returns a list of webhooks for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/webhooks",
    inputSchema: z.object({ appId: appIdSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listWebhooks(input.appId, {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "DeleteApp",
    description: "Deletes an existing Amplify app specified by an app ID.",
    method: "DELETE",
    path: "/apps/{appId}",
    inputSchema: z.object({ appId: appIdSchema }),
    handler: (input, client) => client.deleteApp(input.appId),
  }),
  defineTool({
    name: "GetApp",
    description: "Returns an existing Amplify app by app ID.",
    method: "GET",
    path: "/apps/{appId}",
    inputSchema: z.object({ appId: appIdSchema }),
    handler: (input, client) => client.getApp(input.appId),
  }),
  defineTool({
    name: "UpdateApp",
    description: "Updates an existing Amplify app.",
    method: "POST",
    path: "/apps/{appId}",
    inputSchema: z.object({
      appId: appIdSchema,
      name: z.string().min(1).max(255).optional(),
      description: z.string().max(1000).optional(),
      platform: platformSchema.optional(),
      iamServiceRoleArn: z.string().max(1000).optional(),
      environmentVariables: environmentVariablesSchema.optional(),
      enableBranchAutoBuild: z.boolean().optional(),
      enableBranchAutoDeletion: z.boolean().optional(),
      enableBasicAuth: z.boolean().optional(),
      basicAuthCredentials: z.string().max(2000).optional(),
      customRules: customRulesSchema.optional(),
      buildSpec: z.string().min(1).max(25000).optional(),
      customHeaders: z.string().max(25000).optional(),
      enableAutoBranchCreation: z.boolean().optional(),
      autoBranchCreationPatterns: z.array(z.string().min(1).max(2048)).max(100).optional(),
      autoBranchCreationConfig: autoBranchCreationConfigSchema.optional(),
      repository: z.string().max(1000).optional(),
      oauthToken: z.string().max(1000).optional(),
      accessToken: z.string().min(1).max(255).optional(),
    }),
    handler: (input, client) => {
      const { appId, ...body } = input;
      return client.updateApp(appId, body as UpdateAppRequest);
    },
  }),
  defineTool({
    name: "DeleteBackendEnvironment",
    description: "Deletes a backend environment for an Amplify app.",
    method: "DELETE",
    path: "/apps/{appId}/backendenvironments/{environmentName}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema }),
    handler: (input, client) => client.deleteBackendEnvironment(input.appId, input.environmentName),
  }),
  defineTool({
    name: "GetBackendEnvironment",
    description: "Returns a backend environment for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/backendenvironments/{environmentName}",
    inputSchema: z.object({ appId: appIdSchema, environmentName: environmentNameSchema }),
    handler: (input, client) => client.getBackendEnvironment(input.appId, input.environmentName),
  }),
  defineTool({
    name: "DeleteBranch",
    description: "Deletes a branch for an Amplify app.",
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}",
    inputSchema: z.object({ appId: appIdSchema, branchName: branchNameSchema }),
    handler: (input, client) => client.deleteBranch(input.appId, input.branchName),
  }),
  defineTool({
    name: "GetBranch",
    description: "Returns a branch for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}",
    inputSchema: z.object({ appId: appIdSchema, branchName: branchNameSchema }),
    handler: (input, client) => client.getBranch(input.appId, input.branchName),
  }),
  defineTool({
    name: "UpdateBranch",
    description: "Updates a branch for an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      description: z.string().max(1000).optional(),
      framework: z.string().max(255).optional(),
      stage: stageSchema.optional(),
      enableNotification: z.boolean().optional(),
      enableAutoBuild: z.boolean().optional(),
      environmentVariables: environmentVariablesSchema.optional(),
      basicAuthCredentials: z.string().max(2000).optional(),
      enableBasicAuth: z.boolean().optional(),
      enablePerformanceMode: z.boolean().optional(),
      buildSpec: z.string().min(1).max(25000).optional(),
      ttl: z.string().max(32).optional(),
      displayName: z.string().max(255).optional(),
      enablePullRequestPreview: z.boolean().optional(),
      pullRequestEnvironmentName: z.string().max(20).optional(),
      backendEnvironmentArn: z.string().max(1000).optional(),
    }),
    handler: (input, client) => {
      const { appId, branchName, ...body } = input;
      return client.updateBranch(appId, branchName, body as UpdateBranchRequest);
    },
  }),
  defineTool({
    name: "DeleteDomainAssociation",
    description: "Deletes a domain association for an Amplify app.",
    method: "DELETE",
    path: "/apps/{appId}/domains/{domainName}",
    inputSchema: z.object({ appId: appIdSchema, domainName: domainNameSchema }),
    handler: (input, client) => client.deleteDomainAssociation(input.appId, input.domainName),
  }),
  defineTool({
    name: "GetDomainAssociation",
    description: "Returns the domain information for an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/domains/{domainName}",
    inputSchema: z.object({ appId: appIdSchema, domainName: domainNameSchema }),
    handler: (input, client) => client.getDomainAssociation(input.appId, input.domainName),
  }),
  defineTool({
    name: "UpdateDomainAssociation",
    description: "Updates a domain association for an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/domains/{domainName}",
    inputSchema: z.object({
      appId: appIdSchema,
      domainName: domainNameSchema,
      enableAutoSubDomain: z.boolean().optional(),
      subDomainSettings: subDomainSettingsSchema.optional(),
      autoSubDomainCreationPatterns: autoSubDomainPatternsSchema.optional(),
      autoSubDomainIAMRole: autoSubDomainRoleSchema.optional(),
    }),
    handler: (input, client) => {
      const { appId, domainName, ...body } = input;
      return client.updateDomainAssociation(appId, domainName, body as UpdateDomainAssociationRequest);
    },
  }),
  defineTool({
    name: "DeleteJob",
    description: "Deletes a job for a branch of an Amplify app.",
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
    inputSchema: z.object({ appId: appIdSchema, branchName: branchNameSchema, jobId: jobIdSchema }),
    handler: (input, client) => client.deleteJob(input.appId, input.branchName, input.jobId),
  }),
  defineTool({
    name: "GetJob",
    description: "Returns a job for a branch of an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
    inputSchema: z.object({ appId: appIdSchema, branchName: branchNameSchema, jobId: jobIdSchema }),
    handler: (input, client) => client.getJob(input.appId, input.branchName, input.jobId),
  }),
  defineTool({
    name: "DeleteWebhook",
    description: "Deletes a webhook.",
    method: "DELETE",
    path: "/webhooks/{webhookId}",
    inputSchema: z.object({ webhookId: webhookIdSchema }),
    handler: (input, client) => client.deleteWebhook(input.webhookId),
  }),
  defineTool({
    name: "GetWebhook",
    description: "Returns the webhook information that corresponds to a specified webhook ID.",
    method: "GET",
    path: "/webhooks/{webhookId}",
    inputSchema: z.object({ webhookId: webhookIdSchema }),
    handler: (input, client) => client.getWebhook(input.webhookId),
  }),
  defineTool({
    name: "UpdateWebhook",
    description: "Updates a webhook.",
    method: "POST",
    path: "/webhooks/{webhookId}",
    inputSchema: z.object({
      webhookId: webhookIdSchema,
      branchName: branchNameSchema.optional(),
      description: z.string().max(1000).optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWebhookRequest = {
        branchName: input.branchName,
        description: input.description,
      };
      return client.updateWebhook(input.webhookId, body);
    },
  }),
  defineTool({
    name: "GenerateAccessLogs",
    description: "Returns the website access logs for a specific time range using a presigned URL.",
    method: "POST",
    path: "/apps/{appId}/accesslogs",
    inputSchema: z.object({
      appId: appIdSchema,
      domainName: domainNameSchema,
      startTime: z.string().datetime().optional().describe("Inclusive start of the log range."),
      endTime: z.string().datetime().optional().describe("Inclusive end of the log range."),
    }),
    handler: (input, client) => {
      const body: GenerateAccessLogsRequest = {
        domainName: input.domainName,
        startTime: input.startTime,
        endTime: input.endTime,
      };
      return client.generateAccessLogs(input.appId, body);
    },
  }),
  defineTool({
    name: "GetArtifactUrl",
    description: "Returns the artifact info that corresponds to an artifact id.",
    method: "GET",
    path: "/artifacts/{artifactId}",
    inputSchema: z.object({ artifactId: artifactIdSchema }),
    handler: (input, client) => client.getArtifactUrl(input.artifactId),
  }),
  defineTool({
    name: "ListArtifacts",
    description: "Returns a list of artifacts for a specified app, branch, and job.",
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      jobId: jobIdSchema,
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listArtifacts(input.appId, input.branchName, input.jobId, {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListJobs",
    description: "Lists the jobs for a branch of an Amplify app.",
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}/jobs",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listJobs(input.appId, input.branchName, {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "StartJob",
    description: "Starts a new job for a branch of an Amplify app.",
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}/jobs",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      jobType: jobTypeSchema,
      jobId: jobIdSchema.optional(),
      jobReason: z.string().max(255).optional(),
      commitId: z.string().max(255).optional(),
      commitMessage: z.string().max(10000).optional(),
      commitTime: z.string().datetime().optional(),
    }),
    handler: (input, client) => {
      const { appId, branchName, ...body } = input;
      return client.startJob(appId, branchName, body as StartJobRequest);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of tags for a specified Amazon Resource Name (ARN).",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags the resource with a tag key and value.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.resourceArn, body);
    },
  }),
  defineTool({
    name: "StartDeployment",
    description: "Starts a deployment for a manually deployed app.",
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}/deployments/start",
    inputSchema: z.object({
      appId: appIdSchema,
      branchName: branchNameSchema,
      jobId: jobIdSchema.optional(),
      sourceUrl: z.string().max(3000).optional(),
    }),
    handler: (input, client) => {
      const body: StartDeploymentRequest = { jobId: input.jobId, sourceUrl: input.sourceUrl };
      return client.startDeployment(input.appId, input.branchName, body);
    },
  }),
  defineTool({
    name: "StopJob",
    description: "Stops a job that is in progress for a branch of an Amplify app.",
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop",
    inputSchema: z.object({ appId: appIdSchema, branchName: branchNameSchema, jobId: jobIdSchema }),
    handler: (input, client) => client.stopJob(input.appId, input.branchName, input.jobId),
  }),
  defineTool({
    name: "UntagResource",
    description: "Untags a resource with a specified Amazon Resource Name (ARN).",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("Tag keys to remove; values are ignored."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: AmplifyClient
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

/** Maximum number of environment variables or tags accepted in one call. */
export const MAX_RECORD_ENTRIES = 50;

/**
 * True when `value` is a DNS name whose labels are 1-63 characters, contain no
 * leading or trailing hyphen, and whose total length is at most 253. Splitting
 * first keeps the check linear: no regex backtracking on hostile input.
 */
export function isDomainName(value: string): boolean {
  const trimmed = value.endsWith(".") ? value.slice(0, -1) : value;
  if (trimmed.length === 0 || trimmed.length > 253) {
    return false;
  }
  const labels = trimmed.split(".");
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return false;
    }
    if (label.startsWith("-") || label.endsWith("-")) {
      return false;
    }
    for (const char of label) {
      const isAlnum = (char >= "a" && char <= "z") || (char >= "A" && char <= "Z") || (char >= "0" && char <= "9");
      if (!isAlnum && char !== "-") {
        return false;
      }
    }
  }
  return true;
}

/** True when a record stays within {@link MAX_RECORD_ENTRIES} entries. */
export function isBoundedRecord(value: Record<string, string>): boolean {
  return Object.keys(value).length <= MAX_RECORD_ENTRIES;
}
