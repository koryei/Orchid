/**
 * Semantic MCP server for the AWS DataSync API (2018-11-09).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATIONS,
  QUERY_KEYS,
  DataSyncClient,
  targetPath,
  type JsonObject,
  type OpName,
} from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DataSyncClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DataSyncClient) => Promise<unknown>;
}

const ARN_HINT = "arn:aws:datasync:us-east-1:123456789012";

const FIELD_DESCRIPTIONS: Record<string, string> = {
  ServerConfiguration: "Server name and management port of the on-premises storage system.",
  SystemType: "On-premises storage system type, currently NetAppONTAP.",
  AgentArns: `Array of DataSync agent ARNs, for example ${ARN_HINT}:agent/agent-0123456789abcdef0.`,
  ClientToken: "Idempotency token, a UUID such as 6f2a1a3c-1234-4abc-9def-0123456789ab.",
  Credentials: "User name and password for the storage system management interface.",
  TaskExecutionArn: `Task execution ARN, for example ${ARN_HINT}:task/task-0123456789abcdef0/execution/exec-0123456789abcdef0.`,
  ActivationKey: "Agent activation key in the form AAAAA-BBBBB-CCCCC-DDDDD-EEEEE.",
  ContainerUrl: "URL of the Azure Blob Storage container involved in the transfer.",
  AuthenticationType: "Authentication method used to access the location.",
  EfsFilesystemArn: "ARN of the Amazon EFS file system.",
  Ec2Config: "Subnet ARN and security group ARNs used to reach the file system.",
  FsxFilesystemArn: "ARN of the Amazon FSx file system.",
  SecurityGroupArns: "Array of Amazon EC2 security group ARNs.",
  Protocol: "Protocol configuration used to access the file system.",
  StorageVirtualMachineArn: "ARN of the FSx for ONTAP storage virtual machine.",
  User: "User name that can mount the file server and read the transferred files.",
  Password: "Password of the user that can mount the file server.",
  NameNodes: "Array of HDFS NameNode host name and port objects.",
  Subdirectory: "Path inside the location that DataSync reads from or writes to.",
  ServerHostname: "DNS name or IP address of the file server.",
  OnPremConfig: "Object holding the agent ARNs that connect to the file server.",
  BucketName: "Name of the object storage bucket involved in the transfer.",
  S3BucketArn: "ARN of the Amazon S3 bucket or access point.",
  S3Config: "Object holding the IAM role ARN used to access the S3 bucket.",
  SourceLocationArn: "ARN of the source location for the task.",
  DestinationLocationArn: "ARN of the destination location for the task.",
  AgentArn: "ARN of the DataSync agent.",
  LocationArn: "ARN of the DataSync location.",
  TaskArn: "ARN of the DataSync task.",
  DiscoveryJobArn: "ARN of the DataSync Discovery job.",
  StorageSystemArn: "ARN of the on-premises storage system.",
  ResourceType: "Discovery resource type: SVM, VOLUME or CLUSTER.",
  ResourceId: "UUID of the storage system resource.",
  ResourceIds: "Array of storage system resource UUIDs.",
  ResourceArn: "ARN of the resource that the tag operations apply to.",
  Tags: "Array of key/value tag objects.",
  Keys: "Array of tag keys to remove.",
  CollectionDurationMinutes: "How long the discovery job runs, in minutes.",
  Options: "Task execution options object, for example bandwidth limits.",
};

const STRING_ARRAY_KEYS = new Set(["AgentArns", "SecurityGroupArns", "ResourceIds", "Keys"]);
const OBJECT_KEYS = new Set([
  "ServerConfiguration",
  "Credentials",
  "Ec2Config",
  "Protocol",
  "OnPremConfig",
  "S3Config",
  "Options",
]);
const OBJECT_ARRAY_KEYS = new Set(["Tags", "NameNodes"]);
const INTEGER_KEYS = new Set(["CollectionDurationMinutes"]);

function fieldSchema(field: string): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  if (INTEGER_KEYS.has(field)) {
    base = z.number().int().min(60).max(44640);
  } else if (STRING_ARRAY_KEYS.has(field)) {
    base = z.array(z.string().min(1).max(2048)).min(1);
  } else if (OBJECT_ARRAY_KEYS.has(field)) {
    base = z.array(z.record(z.unknown())).min(1);
  } else if (OBJECT_KEYS.has(field)) {
    base = z.record(z.unknown());
  } else {
    base = z.string().min(1).max(4096);
  }
  const described = FIELD_DESCRIPTIONS[field];
  return described === undefined ? base : base.describe(described);
}

function schemaFor(operationId: OpName): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const field of OPERATIONS[operationId]) {
    shape[field] = fieldSchema(field);
  }
  for (const key of QUERY_KEYS) {
    shape[key] = z
      .string()
      .optional()
      .describe(key === "MaxResults" ? "Maximum number of items to return." : "Pagination token.");
  }
  return z.object(shape).catchall(z.unknown());
}

function describeTool(operationId: OpName): string {
  const required = OPERATIONS[operationId];
  const needs =
    required.length === 0 ? "no required parameters" : `requires ${required.join(", ")}`;
  return `AWS DataSync ${operationId} operation (POST ${targetPath(operationId)}); ${needs}.`;
}

let sharedClient: DataSyncClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DataSyncClient {
  if (sharedClient === null) {
    sharedClient = new DataSyncClient();
  }
  return sharedClient;
}

function defineTool(operationId: OpName): McpTool {
  const inputSchema = schemaFor(operationId);
  return {
    name: operationId,
    description: describeTool(operationId),
    method: "POST",
    path: targetPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: DataSyncClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.dispatch(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = (Object.keys(OPERATIONS) as OpName[]).map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DataSyncClient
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
