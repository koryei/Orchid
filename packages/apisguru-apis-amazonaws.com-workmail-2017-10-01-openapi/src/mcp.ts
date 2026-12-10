/**
 * Semantic MCP server for the Amazon WorkMail API
 * (`apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi`).
 *
 * Every operation of the OpenAPI document is exposed as one MCP tool with a
 * strict Zod input schema and an executable handler wired to the SDK client.
 */

import { z } from "zod";
import {
  OPERATIONS,
  REQUIRED_INPUT,
  SDK_ENDPOINTS,
  WorkMailClient,
  type OperationId,
  type OperationOutput,
  type QueryValue,
} from "./client";

/** Text content block returned by an MCP tool. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** Query-string parameters accepted by a tool. */
export const QuerySchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

/**
 * Zod type used for each request property. Properties the WorkMail API models
 * as scalars, enums or lists get their real type; everything else is a
 * non-empty string identifier.
 */
const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  OrganizationId: z.string().min(1),
  EntityId: z.string().min(1),
  ResourceId: z.string().min(1),
  GroupId: z.string().min(1),
  MemberId: z.string().min(1),
  UserId: z.string().min(1),
  GranteeId: z.string().min(1),
  ImpersonationRoleId: z.string().min(1),
  MobileDeviceAccessRuleId: z.string().min(1),
  DeviceId: z.string().min(1),
  JobId: z.string().min(1),
  Id: z.string().min(1),
  TargetUser: z.string().min(1),
  Name: z.string().min(1),
  Alias: z.string().min(1),
  Email: z.string().min(1),
  DomainName: z.string().min(1),
  DisplayName: z.string().min(1),
  Description: z.string(),
  Password: z.string().min(1),
  Type: z.string().min(1),
  ResourceARN: z.string().min(1),
  RoleArn: z.string().min(1),
  LogGroupArn: z.string().min(1),
  KmsKeyArn: z.string().min(1),
  S3BucketName: z.string().min(1),
  S3Prefix: z.string().min(1),
  ClientToken: z.string().min(1),
  Effect: z.enum(["ALLOW", "DENY"]),
  Rules: z.array(z.record(z.unknown())),
  FolderConfigurations: z.array(z.record(z.unknown())),
  DeleteDirectory: z.boolean(),
  Enforced: z.boolean(),
  MailboxQuota: z.number().int().positive(),
  PermissionValues: z.array(z.enum(["FULL_ACCESS", "SEND_AS", "SEND_ON_BEHALF"])),
  Tags: z.array(z.object({ Key: z.string(), Value: z.string() }).strict()),
  TagKeys: z.array(z.string()),
};

function fieldSchema(field: string): z.ZodTypeAny {
  return FIELD_SCHEMAS[field] ?? z.string().min(1);
}

/** Build the strict Zod input schema of one operation. */
export function inputSchemaFor(operationId: OperationId): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of REQUIRED_INPUT[operationId]) {
    shape[field] = fieldSchema(field);
  }
  shape.body = z.record(z.unknown()).optional();
  shape.query = QuerySchema.optional();
  return z.object(shape).strict();
}

/** Convert `PascalCase` operation identifiers to `snake_case` tool names. */
export function toolNameFor(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** One MCP tool: identity, OpenAPI binding, schema and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationId;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown) => Promise<McpToolResult>;
}

/** Short description for a tool, derived from the operation identifier. */
function describe(operationId: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `Amazon WorkMail ${operationId}: ${words} (POST / with X-Amz-Target WorkMailService.${operationId}).`;
}

type ParsedInput = Record<string, unknown>;

async function invoke(
  client: WorkMailClient,
  operationId: OperationId,
  args: unknown
): Promise<McpToolResult> {
  const schema = inputSchemaFor(operationId);
  const parsed = schema.safeParse(args ?? {});
  if (!parsed.success) {
    return {
      content: [{ type: "text", text: `Invalid input: ${parsed.error.message}` }],
      isError: true,
    };
  }
  const input = parsed.data as ParsedInput;
  const extra = input.body;
  const body: Record<string, unknown> = {
    ...(extra !== null && typeof extra === "object" ? (extra as Record<string, unknown>) : {}),
  };
  for (const field of REQUIRED_INPUT[operationId]) {
    body[field] = input[field];
  }
  const query = input.query;
  const queryParams: Record<string, QueryValue> = {};
  if (query !== null && typeof query === "object") {
    for (const [key, value] of Object.entries(query as Record<string, QueryValue>)) {
      queryParams[key] = value;
    }
  }
  try {
    const result: OperationOutput = await client.request(operationId, {
      body,
      query: queryParams,
    });
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? String(error.status) : "";
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: status ? `${status}: ${message}` : message }],
      isError: true,
    };
  }
}

/** Bind every OpenAPI operation to a client instance. */
export function createMcpTools(client: WorkMailClient): readonly McpTool[] {
  return OPERATIONS.map((operationId) => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    const path = endpoint ? endpoint.path : `/#X-Amz-Target=WorkMailService.${operationId}`;
    return {
      name: toolNameFor(operationId),
      description: describe(operationId),
      method: endpoint ? endpoint.method : "POST",
      path,
      operationId,
      inputSchema: inputSchemaFor(operationId),
      handler: (args: unknown) => invoke(client, operationId, args),
    };
  });
}

/** Every WorkMail operation as an MCP tool, bound to a default-region client. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkMailClient());

/** Tool listing returned by {@link McpServer.listTools}. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Minimal MCP server surface used by agent hosts. */
export interface McpServer {
  listTools(): readonly McpToolInfo[];
  callTool(name: string, args: unknown): Promise<McpToolResult>;
}

/** Create an MCP server whose tools dispatch through `client`. */
export function createMcpServer(client: WorkMailClient = new WorkMailClient()): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, args: unknown) => {
      const tool = byName.get(name);
      if (!tool) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
      }
      return tool.handler(args);
    },
  };
}
