/**
 * Semantic MCP server for the AWS Transfer Family API (2018-11-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATIONS,
  QUERY_KEYS,
  TransferClient,
  targetPath,
  type JsonObject,
  type OpName,
} from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TransferClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TransferClient) => Promise<unknown>;
}

const FIELD_DESCRIPTIONS: Record<string, string> = {
  ServerId: "Server identifier, for example s-01234567890abcdef.",
  ExternalId: "Directory group SID or access external identifier.",
  UserName: "Transfer Family user name, 3-100 characters of a-z A-Z 0-9 _ - . @.",
  AgreementId: "Agreement identifier, for example a-01234567890abcdef.",
  CertificateId: "Imported certificate identifier, for example cert-01234567890abcdef.",
  ConnectorId: "Connector identifier, for example c-01234567890abcdef.",
  HostKeyId: "Host key identifier, for example hostkey-01234567890abcdef.",
  ProfileId: "AS2 profile identifier, for example p-01234567890abcdef.",
  WorkflowId: "Workflow identifier, for example w-01234567890abcdef.",
  ExecutionId: "Workflow execution identifier.",
  SecurityPolicyName: "Security policy name, for example TransferSecurityPolicy-2024-01.",
  Role: "ARN of the IAM role used for the operation.",
  Arn: "ARN of the resource, for example arn:aws:transfer:us-east-1:123456789012:server/s-01234567890abcdef.",
  Url: "URL of the partner endpoint or of the authentication service.",
  As2Id: "AS2 identifier of the local or partner profile, without spaces.",
  ProfileType: "Profile type: LOCAL or PARTNER.",
  Usage: "Certificate usage: SIGNING or ENCRYPTION.",
  Certificate: "PEM encoded certificate body.",
  HostKeyBody: "Private key portion of an SSH key pair.",
  SshPublicKeyBody: "Public key portion of an SSH key pair.",
  SshPublicKeyId: "Identifier of the user's SSH public key.",
  Steps: "Workflow steps, as an array of step objects.",
  Token: "Callback token passed to the custom step.",
  Status: "Step status: SUCCESS or FAILURE.",
  Tags: "Array of key/value tag objects.",
  TagKeys: "Array of tag keys to remove.",
  BaseDirectory: "Landing directory (folder) used for AS2 transfers.",
  AccessRole: "ARN of the IAM role that grants the service access to the file location.",
  LocalProfileId: "AS2 local profile identifier.",
  PartnerProfileId: "AS2 partner profile identifier.",
  Description: "Human readable description.",
};

const ARRAY_KEYS = new Set(["TagKeys"]);
const OBJECT_ARRAY_KEYS = new Set(["Tags", "Steps"]);

function fieldSchema(field: string): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  if (OBJECT_ARRAY_KEYS.has(field)) {
    base = z.array(z.record(z.unknown()));
  } else if (ARRAY_KEYS.has(field)) {
    base = z.array(z.string());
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
  return `AWS Transfer Family ${operationId} operation (POST ${targetPath(operationId)}); ${needs}.`;
}

let sharedClient: TransferClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TransferClient {
  if (sharedClient === null) {
    sharedClient = new TransferClient();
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
    handler: (input: unknown, client?: TransferClient): Promise<unknown> => {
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
  client?: TransferClient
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
