/**
 * Semantic MCP server for AWS OpsWorks CM (2016-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OpsWorksCmClient,
  SERVICE_TARGET_PREFIX,
  type AssociateNodeRequest,
  type CreateBackupRequest,
  type CreateServerRequest,
  type DeleteBackupRequest,
  type DeleteServerRequest,
  type DescribeAccountAttributesRequest,
  type DescribeBackupsRequest,
  type DescribeEventsRequest,
  type DescribeNodeAssociationStatusRequest,
  type DescribeServersRequest,
  type DisassociateNodeRequest,
  type ExportServerEngineAttributeRequest,
  type JsonObject,
  type ListTagsForResourceRequest,
  type RestoreServerRequest,
  type StartMaintenanceRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateServerEngineAttributesRequest,
  type UpdateServerRequest,
} from "./client";

const serverNameSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]*$/)
  .describe(
    "Name of the server. Unique within the account and region; starts with a letter, then letters, digits or hyphens, up to 40 characters."
  );

const nodeNameSchema = z
  .string()
  .min(1)
  .max(10000)
  .regex(/^[-\p{L}\p{N}_:.]+$/u)
  .describe("Node name used by chef-client or puppet-agent; a unique FQDN is recommended.");

const engineAttributeSchema = z
  .object({
    Name: z
      .string()
      .max(10000)
      .optional()
      .describe("Name of the engine attribute, for example CHEF_ORGANIZATION."),
    Value: z.string().max(10000).optional().describe("Value of the engine attribute."),
  })
  .describe("A name and value pair that is specific to the engine of the server.");

const engineAttributesSchema = z
  .array(engineAttributeSchema)
  .describe("List of engine-specific attribute name/value pairs.");

const backupIdSchema = z
  .string()
  .min(1)
  .max(79)
  .regex(/^[a-zA-Z][a-zA-Z0-9\-.:]*$/)
  .describe("Backup identifier, formatted as ServerName-yyyyMMddHHmmssSSS.");

const resourceArnSchema = z
  .string()
  .min(12)
  .max(2048)
  .regex(/^arn:aws.*:opsworks-cm:.*:[0-9]{12}:.*$/)
  .describe(
    "Amazon Resource Number (ARN) of an OpsWorks CM server or backup, for example arn:aws:opsworks-cm:us-west-2:123456789012:server/my-server/EXAMPLE."
  );

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag key, at most 127 characters; cannot be empty.");

const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag value, at most 255 characters.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema })
  .describe("A key-value tag applied to an OpsWorks CM resource.");

const tagListSchema = z
  .array(tagSchema)
  .max(200)
  .describe("A map of tag keys and values to attach to a server or backup.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .max(200)
  .describe("The keys of the tags to remove.");

const nextTokenSchema = z
  .string()
  .max(10000)
  .optional()
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return in one page.");

const attributeNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Z][A-Z0-9_]*$/)
  .describe("Name of the engine attribute to update, for example CHEF_MAJOR_UPGRADE.");

const attributeValueSchema = z
  .string()
  .max(10000)
  .describe("Value to set for the engine attribute.");

const stringsSchema = z.array(z.string().max(10000)).describe("A list of strings.");

const timeWindowSchema = z
  .string()
  .max(10000)
  .regex(/^((Mon|Tue|Wed|Thu|Fri|Sat|Sun):)?([0-1][0-9]|2[0-3]):[0-5][0-9]$/)
  .describe("DDD:HH:MM weekly start time or HH:MM daily start time, in UTC.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: OpsWorksCmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OpsWorksCmClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: OpsWorksCmClient) => Promise<unknown>;
}

let sharedClient: OpsWorksCmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OpsWorksCmClient {
  if (sharedClient === null) {
    sharedClient = new OpsWorksCmClient();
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
    handler: (input: unknown, client?: OpsWorksCmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateNode",
    description: "Associates a new node with an OpsWorks CM server.",
    method: "POST",
    path: targetPath("AssociateNode"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      NodeName: nodeNameSchema,
      EngineAttributes: engineAttributesSchema,
    }),
    handler: (input, client) => client.associateNode(input as AssociateNodeRequest),
  }),
  defineTool({
    name: "CreateBackup",
    description: "Creates an application-level backup of a server.",
    method: "POST",
    path: targetPath("CreateBackup"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      Description: z.string().max(10000).optional().describe("User-defined backup description."),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createBackup(input as CreateBackupRequest),
  }),
  defineTool({
    name: "CreateServer",
    description: "Creates and immediately starts a new configuration management server.",
    method: "POST",
    path: targetPath("CreateServer"),
    inputSchema: z.object({
      AssociatePublicIpAddress: z.boolean().optional(),
      CustomDomain: z.string().max(253).optional(),
      CustomCertificate: z.string().max(2097152).optional(),
      CustomPrivateKey: z.string().max(4096).optional(),
      DisableAutomatedBackup: z.boolean().optional(),
      Engine: z.string().max(10000).describe("Engine to use: ChefAutomate or Puppet."),
      EngineModel: z.string().max(10000).optional(),
      EngineVersion: z.string().max(10000).optional(),
      EngineAttributes: engineAttributesSchema.optional(),
      BackupRetentionCount: z.number().int().min(1).optional(),
      ServerName: serverNameSchema,
      InstanceProfileArn: z.string().max(10000).describe("ARN of the EC2 instance profile."),
      InstanceType: z.string().max(10000).describe("EC2 instance type, for example m5.large."),
      KeyPair: z.string().max(10000).optional(),
      PreferredMaintenanceWindow: timeWindowSchema.optional(),
      PreferredBackupWindow: timeWindowSchema.optional(),
      SecurityGroupIds: stringsSchema.optional(),
      ServiceRoleArn: z.string().max(10000).describe("ARN of the service role."),
      SubnetIds: stringsSchema.optional(),
      Tags: tagListSchema.optional(),
      BackupId: backupIdSchema.optional(),
    }),
    handler: (input, client) => client.createServer(input as CreateServerRequest),
  }),
  defineTool({
    name: "DeleteBackup",
    description: "Deletes a backup, either manual or automated.",
    method: "POST",
    path: targetPath("DeleteBackup"),
    inputSchema: z.object({ BackupId: backupIdSchema }),
    handler: (input, client) => client.deleteBackup(input as DeleteBackupRequest),
  }),
  defineTool({
    name: "DeleteServer",
    description: "Deletes a server and the CloudFormation stacks that back it.",
    method: "POST",
    path: targetPath("DeleteServer"),
    inputSchema: z.object({ ServerName: serverNameSchema }),
    handler: (input, client) => client.deleteServer(input as DeleteServerRequest),
  }),
  defineTool({
    name: "DescribeAccountAttributes",
    description: "Describes the OpsWorks CM account attributes such as server limits.",
    method: "POST",
    path: targetPath("DescribeAccountAttributes"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) =>
      client.describeAccountAttributes({} as DescribeAccountAttributesRequest),
  }),
  defineTool({
    name: "DescribeBackups",
    description: "Describes backups, newest first, optionally filtered by backup or server.",
    method: "POST",
    path: targetPath("DescribeBackups"),
    inputSchema: z.object({
      BackupId: backupIdSchema.optional(),
      ServerName: serverNameSchema.optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.describeBackups(input as DescribeBackupsRequest),
  }),
  defineTool({
    name: "DescribeEvents",
    description: "Describes events for a specified server, newest first.",
    method: "POST",
    path: targetPath("DescribeEvents"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.describeEvents(input as DescribeEventsRequest),
  }),
  defineTool({
    name: "DescribeNodeAssociationStatus",
    description: "Returns the current status of an existing association or disassociation request.",
    method: "POST",
    path: targetPath("DescribeNodeAssociationStatus"),
    inputSchema: z.object({
      NodeAssociationStatusToken: z
        .string()
        .max(10000)
        .describe("Token returned by AssociateNode or DisassociateNode."),
      ServerName: serverNameSchema,
    }),
    handler: (input, client) =>
      client.describeNodeAssociationStatus(input as DescribeNodeAssociationStatusRequest),
  }),
  defineTool({
    name: "DescribeServers",
    description: "Lists configuration management servers identified with the account.",
    method: "POST",
    path: targetPath("DescribeServers"),
    inputSchema: z.object({
      ServerName: serverNameSchema.optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.describeServers(input as DescribeServersRequest),
  }),
  defineTool({
    name: "DisassociateNode",
    description: "Disassociates a node from an OpsWorks CM server.",
    method: "POST",
    path: targetPath("DisassociateNode"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      NodeName: nodeNameSchema,
      EngineAttributes: engineAttributesSchema.optional(),
    }),
    handler: (input, client) => client.disassociateNode(input as DisassociateNodeRequest),
  }),
  defineTool({
    name: "ExportServerEngineAttribute",
    description: "Exports a server engine attribute as a base64-encoded string.",
    method: "POST",
    path: targetPath("ExportServerEngineAttribute"),
    inputSchema: z.object({
      ExportAttributeName: z
        .string()
        .max(10000)
        .describe("Name of the export attribute; Userdata is currently supported."),
      ServerName: serverNameSchema,
      InputAttributes: engineAttributesSchema.optional(),
    }),
    handler: (input, client) =>
      client.exportServerEngineAttribute(input as ExportServerEngineAttributeRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags applied to a server or backup.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "RestoreServer",
    description: "Restores a backup to a server.",
    method: "POST",
    path: targetPath("RestoreServer"),
    inputSchema: z.object({
      BackupId: backupIdSchema,
      ServerName: serverNameSchema,
      InstanceType: z.string().max(10000).optional(),
      KeyPair: z.string().max(10000).optional(),
    }),
    handler: (input, client) => client.restoreServer(input as RestoreServerRequest),
  }),
  defineTool({
    name: "StartMaintenance",
    description: "Manually starts server maintenance.",
    method: "POST",
    path: targetPath("StartMaintenance"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      EngineAttributes: engineAttributesSchema.optional(),
    }),
    handler: (input, client) => client.startMaintenance(input as StartMaintenanceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Applies tags to a server or server backup.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes specified tags from a server or backup.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({ ResourceArn: resourceArnSchema, TagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateServer",
    description: "Updates settings for a server.",
    method: "POST",
    path: targetPath("UpdateServer"),
    inputSchema: z.object({
      DisableAutomatedBackup: z.boolean().optional(),
      BackupRetentionCount: z.number().int().optional(),
      ServerName: serverNameSchema,
      PreferredMaintenanceWindow: timeWindowSchema.optional(),
      PreferredBackupWindow: timeWindowSchema.optional(),
    }),
    handler: (input, client) => client.updateServer(input as UpdateServerRequest),
  }),
  defineTool({
    name: "UpdateServerEngineAttributes",
    description: "Updates engine-specific attributes on a specified server.",
    method: "POST",
    path: targetPath("UpdateServerEngineAttributes"),
    inputSchema: z.object({
      ServerName: serverNameSchema,
      AttributeName: attributeNameSchema,
      AttributeValue: attributeValueSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateServerEngineAttributes(input as UpdateServerEngineAttributesRequest),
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
  client?: OpsWorksCmClient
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
