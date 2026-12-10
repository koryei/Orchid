/**
 * Semantic MCP server for the Amazon CloudWatch Synthetics API (2017-10-11).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { SyntheticsClient, type JsonObject } from "./client";

const canaryNameSchema = z
  .string()
  .min(1)
  .max(21)
  .regex(/^[0-9a-z_-]+$/)
  .describe("The name of the canary (lowercase letters, digits, underscores and dashes).");

const groupIdentifierSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The group name, ARN or group ID.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of a canary or group.");

const canaryArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of a canary.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Token returned by a previous call to retrieve the next set of results.");

const maxGroupResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .describe("Limits how many results are returned by the operation.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Limits how many results are returned by the operation.");

const canaryNamesSchema = z
  .array(canaryNameSchema)
  .min(1)
  .max(5)
  .describe("Return only canaries matching these names.");

const tagMapSchema = z
  .record(z.string().max(256))
  .describe("Key-value pairs to associate with the resource (at most 50 tags).");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^(?!aws:)[a-zA-Z+-=._:/]+$/)
  .describe("A tag key that does not start with the reserved aws: prefix.");

const s3EncryptionSchema = z
  .object({
    EncryptionMode: z.enum(["SSE_S3", "SSE_KMS"]).optional(),
    KmsKeyArn: z.string().min(1).max(2048).optional(),
  })
  .describe("Encryption-at-rest settings for artifacts stored in Amazon S3.");

const artifactConfigSchema = z
  .object({ S3Encryption: s3EncryptionSchema.optional() })
  .describe("Configuration for canary artifacts, including encryption at rest.");

const codeSchema = z
  .object({
    Handler: z.string().min(1).max(128).describe("The entry point used to run the canary script."),
    S3Bucket: z.string().min(1).max(1024).optional(),
    S3Key: z.string().min(1).max(1024).optional(),
    S3Version: z.string().min(1).max(1024).optional(),
    ZipFile: z.string().min(1).max(10000000).optional(),
  })
  .describe("The script code of the canary and where it is stored.");

const scheduleSchema = z
  .object({
    Expression: z
      .string()
      .min(1)
      .max(1024)
      .describe("rate(...) or cron(...) expression defining how often the canary runs."),
    DurationInSeconds: z
      .number()
      .int()
      .min(0)
      .max(31622400)
      .optional()
      .describe("How long, in seconds, the canary keeps running on this schedule."),
  })
  .describe("How often a canary makes runs and when it stops making them.");

const runConfigSchema = z
  .object({
    ActiveTracing: z.boolean().optional(),
    EnvironmentVariables: z.record(z.string()).optional(),
    MemoryInMB: z.number().int().min(960).max(3008).optional(),
    TimeoutInSeconds: z.number().int().min(3).max(840).optional(),
  })
  .describe("Configuration for individual canary runs.");

const vpcConfigSchema = z
  .object({
    SecurityGroupIds: z.array(z.string()).max(5).optional(),
    SubnetIds: z.array(z.string()).max(16).optional(),
  })
  .describe("Subnets and security groups used when the canary runs inside a VPC.");

const baseScreenshotSchema = z
  .object({
    ScreenshotName: z.string().min(1).max(1024),
    IgnoreCoordinates: z.array(z.string()).max(20).optional(),
  })
  .describe("A baseline screenshot used during visual monitoring comparisons.");

const visualReferenceSchema = z
  .object({
    BaseCanaryRunId: z.string().min(1).max(1024),
    BaseScreenshots: z.array(baseScreenshotSchema).optional(),
  })
  .describe("Screenshots used as the baseline for visual monitoring.");

const paginationShape = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

const groupPaginationShape = {
  MaxResults: maxGroupResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SyntheticsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SyntheticsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SyntheticsClient) => Promise<unknown>;
}

let sharedClient: SyntheticsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SyntheticsClient {
  if (sharedClient === null) {
    sharedClient = new SyntheticsClient();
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
    handler: (input: unknown, client?: SyntheticsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateResource",
    description: "Associates a canary with a group.",
    method: "PATCH",
    path: "/group/{groupIdentifier}/associate",
    inputSchema: z.object({ groupIdentifier: groupIdentifierSchema, ResourceArn: canaryArnSchema }),
    handler: (input, client) =>
      client.associateResource(input.groupIdentifier, { ResourceArn: input.ResourceArn }),
  }),
  defineTool({
    name: "CreateCanary",
    description: "Creates a CloudWatch Synthetics canary.",
    method: "POST",
    path: "/canary",
    inputSchema: z.object({
      Name: canaryNameSchema,
      Code: codeSchema,
      ArtifactS3Location: z.string().min(1).max(1024),
      ExecutionRoleArn: z.string().min(1).max(2048),
      Schedule: scheduleSchema,
      RuntimeVersion: z.string().min(1).max(1024),
      ArtifactConfig: artifactConfigSchema.optional(),
      FailureRetentionPeriodInDays: z.number().int().min(1).max(1024).optional(),
      RunConfig: runConfigSchema.optional(),
      SuccessRetentionPeriodInDays: z.number().int().min(1).max(1024).optional(),
      Tags: tagMapSchema.optional(),
      VpcConfig: vpcConfigSchema.optional(),
    }),
    handler: (input, client) =>
      client.createCanary({
        Name: input.Name,
        Code: input.Code,
        ArtifactS3Location: input.ArtifactS3Location,
        ExecutionRoleArn: input.ExecutionRoleArn,
        Schedule: input.Schedule,
        RuntimeVersion: input.RuntimeVersion,
        ArtifactConfig: input.ArtifactConfig,
        FailureRetentionPeriodInDays: input.FailureRetentionPeriodInDays,
        RunConfig: input.RunConfig,
        SuccessRetentionPeriodInDays: input.SuccessRetentionPeriodInDays,
        Tags: input.Tags,
        VpcConfig: input.VpcConfig,
      }),
  }),
  defineTool({
    name: "CreateGroup",
    description: "Creates a group that canaries can be associated with.",
    method: "POST",
    path: "/group",
    inputSchema: z.object({
      Name: z.string().min(1).max(64).describe("The name of the group."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createGroup({ Name: input.Name, Tags: input.Tags }),
  }),
  defineTool({
    name: "DeleteCanary",
    description: "Permanently deletes the specified canary.",
    method: "DELETE",
    path: "/canary/{name}",
    inputSchema: z.object({
      name: canaryNameSchema,
      deleteLambda: z
        .boolean()
        .optional()
        .describe("Also delete the Lambda functions and layers used by the canary."),
    }),
    handler: (input, client) =>
      client.deleteCanary(input.name, { deleteLambda: input.deleteLambda }),
  }),
  defineTool({
    name: "DeleteGroup",
    description: "Deletes a group without deleting the canaries inside it.",
    method: "DELETE",
    path: "/group/{groupIdentifier}",
    inputSchema: z.object({ groupIdentifier: groupIdentifierSchema }),
    handler: (input, client) => client.deleteGroup(input.groupIdentifier),
  }),
  defineTool({
    name: "DescribeCanaries",
    description: "Returns a list of canaries in the account with full details.",
    method: "POST",
    path: "/canaries",
    inputSchema: z.object({
      MaxResults: maxGroupResultsSchema.optional(),
      Names: canaryNamesSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeCanaries({
        MaxResults: input.MaxResults,
        Names: input.Names,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "DescribeCanariesLastRun",
    description: "Returns information from the most recent run of each canary.",
    method: "POST",
    path: "/canaries/last-run",
    inputSchema: z.object({
      ...paginationShape,
      Names: canaryNamesSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeCanariesLastRun({
        MaxResults: input.MaxResults,
        Names: input.Names,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "DescribeRuntimeVersions",
    description: "Returns a list of canary runtime versions.",
    method: "POST",
    path: "/runtime-versions",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) =>
      client.describeRuntimeVersions({
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "DisassociateResource",
    description: "Removes a canary from a group.",
    method: "PATCH",
    path: "/group/{groupIdentifier}/disassociate",
    inputSchema: z.object({ groupIdentifier: groupIdentifierSchema, ResourceArn: canaryArnSchema }),
    handler: (input, client) =>
      client.disassociateResource(input.groupIdentifier, { ResourceArn: input.ResourceArn }),
  }),
  defineTool({
    name: "GetCanary",
    description: "Retrieves complete information about one canary.",
    method: "GET",
    path: "/canary/{name}",
    inputSchema: z.object({ name: canaryNameSchema }),
    handler: (input, client) => client.getCanary(input.name),
  }),
  defineTool({
    name: "GetCanaryRuns",
    description: "Retrieves a list of runs for a specified canary.",
    method: "POST",
    path: "/canary/{name}/runs",
    inputSchema: z.object({ name: canaryNameSchema, ...paginationShape }),
    handler: (input, client) =>
      client.getCanaryRuns(input.name, {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "GetGroup",
    description: "Returns information about one group.",
    method: "GET",
    path: "/group/{groupIdentifier}",
    inputSchema: z.object({ groupIdentifier: groupIdentifierSchema }),
    handler: (input, client) => client.getGroup(input.groupIdentifier),
  }),
  defineTool({
    name: "ListAssociatedGroups",
    description: "Returns the groups that the specified canary is associated with.",
    method: "POST",
    path: "/resource/{resourceArn}/groups",
    inputSchema: z.object({ resourceArn: canaryArnSchema, ...groupPaginationShape }),
    handler: (input, client) =>
      client.listAssociatedGroups(input.resourceArn, {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "ListGroupResources",
    description: "Returns the ARNs of the canaries associated with a group.",
    method: "POST",
    path: "/group/{groupIdentifier}/resources",
    inputSchema: z.object({ groupIdentifier: groupIdentifierSchema, ...groupPaginationShape }),
    handler: (input, client) =>
      client.listGroupResources(input.groupIdentifier, {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "ListGroups",
    description: "Returns a list of all groups in the account.",
    method: "POST",
    path: "/groups",
    inputSchema: z.object({ ...groupPaginationShape }),
    handler: (input, client) =>
      client.listGroups({ MaxResults: input.MaxResults, NextToken: input.NextToken }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Displays the tags associated with a canary or group.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "StartCanary",
    description: "Runs a canary that has already been created.",
    method: "POST",
    path: "/canary/{name}/start",
    inputSchema: z.object({ name: canaryNameSchema }),
    handler: (input, client) => client.startCanary(input.name),
  }),
  defineTool({
    name: "StopCanary",
    description: "Stops the canary to prevent all future runs.",
    method: "POST",
    path: "/canary/{name}/stop",
    inputSchema: z.object({ name: canaryNameSchema }),
    handler: (input, client) => client.stopCanary(input.name),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to the specified canary or group.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, Tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { Tags: input.Tags }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .min(1)
        .max(50)
        .describe("The list of tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateCanary",
    description: "Updates the configuration of a canary that has already been created.",
    method: "PATCH",
    path: "/canary/{name}",
    inputSchema: z.object({
      name: canaryNameSchema,
      ArtifactConfig: artifactConfigSchema.optional(),
      ArtifactS3Location: z.string().min(1).max(1024).optional(),
      Code: codeSchema.optional(),
      ExecutionRoleArn: z.string().min(1).max(2048).optional(),
      FailureRetentionPeriodInDays: z.number().int().min(1).max(1024).optional(),
      RunConfig: runConfigSchema.optional(),
      RuntimeVersion: z.string().min(1).max(1024).optional(),
      Schedule: scheduleSchema.optional(),
      SuccessRetentionPeriodInDays: z.number().int().min(1).max(1024).optional(),
      VisualReference: visualReferenceSchema.optional(),
      VpcConfig: vpcConfigSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateCanary(input.name, {
        ArtifactConfig: input.ArtifactConfig,
        ArtifactS3Location: input.ArtifactS3Location,
        Code: input.Code,
        ExecutionRoleArn: input.ExecutionRoleArn,
        FailureRetentionPeriodInDays: input.FailureRetentionPeriodInDays,
        RunConfig: input.RunConfig,
        RuntimeVersion: input.RuntimeVersion,
        Schedule: input.Schedule,
        SuccessRetentionPeriodInDays: input.SuccessRetentionPeriodInDays,
        VisualReference: input.VisualReference,
        VpcConfig: input.VpcConfig,
      }),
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
  client?: SyntheticsClient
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
