/**
 * Semantic MCP server for the AWS Cloud9 API (2017-09-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  Cloud9Client,
  type CreateEnvironmentEC2Request,
  type CreateEnvironmentMembershipRequest,
  type DeleteEnvironmentMembershipRequest,
  type DeleteEnvironmentRequest,
  type DescribeEnvironmentMembershipsRequest,
  type DescribeEnvironmentStatusRequest,
  type DescribeEnvironmentsRequest,
  type JsonObject,
  type ListEnvironmentsRequest,
  type ListTagsForResourceRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateEnvironmentMembershipRequest,
  type UpdateEnvironmentRequest,
} from "./client";

const environmentIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9]{8,32}$/)
  .describe("Identifier of the Cloud9 environment, 8 to 32 alphanumeric characters.");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(60)
  .describe("Name of the Cloud9 environment, visible to other IAM users in the account.");

const environmentDescriptionSchema = z
  .string()
  .max(200)
  .describe("Human readable description of the environment.");

const userArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("ARN of an IAM user, federated user or assumed role, e.g. arn:aws:iam::123456789012:user/Ada.");

const environmentArnSchema = z
  .string()
  .regex(/^arn:(aws|aws-cn|aws-us-gov|aws-iso|aws-iso-b):cloud9:([a-z]{2}-[a-z]+-\d{1}):[0-9]{12}:environment:[a-zA-Z0-9]{8,32}$/)
  .describe("ARN of the Cloud9 environment, e.g. arn:aws:cloud9:us-east-1:123456789012:environment:abcd1234efgh5678.");

const instanceTypeSchema = z
  .string()
  .min(5)
  .max(20)
  .regex(/^[a-z][1-9][.][a-z0-9]+$/)
  .describe("Amazon EC2 instance type for the environment, e.g. t3.micro.");

const clientRequestTokenSchema = z
  .string()
  .min(10)
  .max(128)
  .regex(/^[\x20-\x7E]+$/)
  .describe("Idempotency token that keeps this creation to a single successful call.");

const subnetIdSchema = z
  .string()
  .min(15)
  .max(24)
  .regex(/^(subnet-[0-9a-f]{8}|subnet-[0-9a-f]{17})$/)
  .describe("ID of the Amazon VPC subnet used to reach the EC2 instance.");

const imageIdSchema = z
  .string()
  .max(512)
  .describe("AMI alias or SSM path for the EC2 instance, e.g. amazonlinux-2-x86_64.");

const automaticStopTimeMinutesSchema = z
  .number()
  .int()
  .min(0)
  .max(20160)
  .describe("Minutes of inactivity before the running instance is shut down.");

const connectionTypeSchema = z
  .enum(["CONNECT_SSH", "CONNECT_SSM"])
  .describe("How to connect to the EC2 environment: CONNECT_SSH (default) or CONNECT_SSM.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Name part of the tag."),
    Value: z.string().min(0).max(256).describe("Value part of the tag."),
  })
  .describe("Key/value metadata attached to a Cloud9 environment.");

const tagListSchema = z
  .array(tagSchema)
  .min(0)
  .max(200)
  .describe("List of tags to associate with the environment.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(0)
  .max(200)
  .describe("Tag names to remove from the environment.");

const memberPermissionsSchema = z
  .enum(["read-write", "read-only"])
  .describe("Permissions granted to the member: read-write or read-only.");

const permissionsFilterSchema = z
  .array(z.enum(["owner", "read-write", "read-only"]))
  .describe("Filter memberships by these permission levels.");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(25)
  .describe("Maximum number of items to return, between 0 and 25.");

const environmentIdListSchema = z
  .array(environmentIdSchema)
  .min(1)
  .max(25)
  .describe("IDs of the environments to describe, 1 to 25 entries.");

const managedCredentialsActionSchema = z
  .enum(["ENABLE", "DISABLE"])
  .describe("Turn AWS managed temporary credentials on or off for the environment.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: Cloud9Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Cloud9Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: Cloud9Client,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: Cloud9Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Cloud9Client {
  if (sharedClient === null) {
    sharedClient = new Cloud9Client();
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
    handler: (input: unknown, client?: Cloud9Client): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const TARGET_PREFIX = "AWSCloud9WorkspaceManagementService";
const targetPath = (operationId: string): string =>
  `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateEnvironmentEC2",
    description:
      "Creates a Cloud9 development environment backed by an Amazon EC2 instance.",
    method: "POST",
    path: targetPath("CreateEnvironmentEC2"),
    inputSchema: z.object({
      name: environmentNameSchema,
      description: environmentDescriptionSchema.optional(),
      clientRequestToken: clientRequestTokenSchema.optional(),
      instanceType: instanceTypeSchema,
      subnetId: subnetIdSchema.optional(),
      imageId: imageIdSchema.optional(),
      automaticStopTimeMinutes: automaticStopTimeMinutesSchema.optional(),
      ownerArn: userArnSchema.optional(),
      tags: tagListSchema.optional(),
      connectionType: connectionTypeSchema.optional(),
      dryRun: z
        .boolean()
        .describe("Checks permissions without creating the environment.")
        .optional(),
    }),
    handler: (input, client) =>
      client.createEnvironmentEC2(input as CreateEnvironmentEC2Request),
  }),
  defineTool({
    name: "CreateEnvironmentMembership",
    description: "Adds an environment member to a Cloud9 development environment.",
    method: "POST",
    path: targetPath("CreateEnvironmentMembership"),
    inputSchema: z.object({
      environmentId: environmentIdSchema,
      userArn: userArnSchema,
      permissions: memberPermissionsSchema,
    }),
    handler: (input, client) =>
      client.createEnvironmentMembership(input as CreateEnvironmentMembershipRequest),
  }),
  defineTool({
    name: "DeleteEnvironment",
    description:
      "Deletes a Cloud9 development environment, terminating its EC2 instance when connected.",
    method: "POST",
    path: targetPath("DeleteEnvironment"),
    inputSchema: z.object({ environmentId: environmentIdSchema }),
    handler: (input, client) => client.deleteEnvironment(input as DeleteEnvironmentRequest),
  }),
  defineTool({
    name: "DeleteEnvironmentMembership",
    description: "Deletes an environment member from a Cloud9 development environment.",
    method: "POST",
    path: targetPath("DeleteEnvironmentMembership"),
    inputSchema: z.object({
      environmentId: environmentIdSchema,
      userArn: userArnSchema,
    }),
    handler: (input, client) =>
      client.deleteEnvironmentMembership(input as DeleteEnvironmentMembershipRequest),
  }),
  defineTool({
    name: "DescribeEnvironmentMemberships",
    description: "Gets information about environment members for a Cloud9 environment.",
    method: "POST",
    path: targetPath("DescribeEnvironmentMemberships"),
    inputSchema: z.object({
      userArn: userArnSchema.optional(),
      environmentId: environmentIdSchema.optional(),
      permissions: permissionsFilterSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeEnvironmentMemberships(input as DescribeEnvironmentMembershipsRequest),
  }),
  defineTool({
    name: "DescribeEnvironmentStatus",
    description: "Gets status information for a Cloud9 development environment.",
    method: "POST",
    path: targetPath("DescribeEnvironmentStatus"),
    inputSchema: z.object({ environmentId: environmentIdSchema }),
    handler: (input, client) =>
      client.describeEnvironmentStatus(input as DescribeEnvironmentStatusRequest),
  }),
  defineTool({
    name: "DescribeEnvironments",
    description: "Gets information about Cloud9 development environments.",
    method: "POST",
    path: targetPath("DescribeEnvironments"),
    inputSchema: z.object({ environmentIds: environmentIdListSchema }),
    handler: (input, client) => client.describeEnvironments(input as DescribeEnvironmentsRequest),
  }),
  defineTool({
    name: "ListEnvironments",
    description: "Gets a list of Cloud9 development environment identifiers.",
    method: "POST",
    path: targetPath("ListEnvironments"),
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listEnvironments(input as ListEnvironmentsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets the tags associated with a Cloud9 development environment.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ ResourceARN: environmentArnSchema }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a Cloud9 development environment.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({
      ResourceARN: environmentArnSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a Cloud9 development environment.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({
      ResourceARN: environmentArnSchema,
      TagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateEnvironment",
    description: "Changes the settings of an existing Cloud9 development environment.",
    method: "POST",
    path: targetPath("UpdateEnvironment"),
    inputSchema: z.object({
      environmentId: environmentIdSchema,
      name: environmentNameSchema.optional(),
      description: environmentDescriptionSchema.optional(),
      managedCredentialsAction: managedCredentialsActionSchema.optional(),
    }),
    handler: (input, client) => client.updateEnvironment(input as UpdateEnvironmentRequest),
  }),
  defineTool({
    name: "UpdateEnvironmentMembership",
    description:
      "Changes the settings of an existing environment member for a Cloud9 environment.",
    method: "POST",
    path: targetPath("UpdateEnvironmentMembership"),
    inputSchema: z.object({
      environmentId: environmentIdSchema,
      userArn: userArnSchema,
      permissions: memberPermissionsSchema,
    }),
    handler: (input, client) =>
      client.updateEnvironmentMembership(input as UpdateEnvironmentMembershipRequest),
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
  client?: Cloud9Client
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
