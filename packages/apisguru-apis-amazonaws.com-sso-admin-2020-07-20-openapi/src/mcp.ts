/**
 * Semantic MCP server for the AWS IAM Identity Center (SSO Admin) API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client. The tools
 * are rows in ./tools/part-*.ts; their paths, methods and the hostile-input
 * guard come from the shared @factory/core kit, so nothing is repeated here.
 */
import {
  assertSafeToolInput,
  toolRoute,
  type McpTool as CoreMcpTool,
  type ToolSpec,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin-mcp";
import { methodName } from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";
import { SsoAdminClient } from "./client";
import { TOOL_ROWS_1 } from "./tools/part-1";
import { TOOL_ROWS_2 } from "./tools/part-2";
import type { OperationId } from "./operations";
import type { InstanceArn, PermissionSetArn, SsoAdminInput } from "./types";
import type { JsonObject } from "./reexports";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool extends CoreMcpTool {
  readonly handler: (input: unknown, client?: SsoAdminClient) => Promise<unknown>;
}

export { assertSafeToolInput };

let sharedClient: SsoAdminClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsoAdminClient {
  if (sharedClient === null) {
    sharedClient = new SsoAdminClient();
  }
  return sharedClient;
}

/** Validates one raw input against its tool schema and dispatches the SDK call. */
function runTool(spec: ToolSpec, input: unknown, client?: SsoAdminClient): Promise<unknown> {
  assertSafeToolInput(input);
  const parsed = spec.inputSchema.parse(input) as SsoAdminInput;
  const target = client ?? getSharedClient();
  const method = methodName(spec.name) as keyof SsoAdminClient;
  const call = target[method] as unknown as (payload: SsoAdminInput) => Promise<unknown>;
  return call.call(target, parsed);
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [...TOOL_ROWS_1, ...TOOL_ROWS_2].map((spec) => ({
  name: spec.name,
  description: spec.description,
  ...toolRoute(spec.name),
  inputSchema: spec.inputSchema,
  handler: (input: unknown, client?: SsoAdminClient): Promise<unknown> =>
    runTool(spec, input, client),
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SsoAdminClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: McpTool["inputSchema"];
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Instance ARN type, re-exported for tool consumers. */
export type SsoAdminInstanceArn = InstanceArn;
/** Permission set ARN type, re-exported for tool consumers. */
export type SsoAdminPermissionSetArn = PermissionSetArn;
/** Operations exposed as tools, for callers that switch on the name. */
export type SsoAdminToolName = OperationId;
