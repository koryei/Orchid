/**
 * Semantic MCP layer shared by the Azure Resource Management packages: one
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table.
 */
import { z } from "zod";
import { buildArgs, resolveCall, type DispatchTarget, type InputBag } from "./dispatch";
import {
  MAX_PARAM_LENGTH,
  isSafePathParam,
  isSafePayload,
  redactBearer,
  redactSecrets,
  safeStringify,
} from "./security";
import type { OperationSpec } from "./table";
import { ApiError } from "./transport";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

function words(operationId: string): string[] {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** snake_case tool name derived from an operation id. */
export function toolNameOf(operationId: string): string {
  return words(operationId).join("_").toLowerCase();
}

/** Short human sentence describing an operation. */
export function humanize(operationId: string): string {
  const list = words(operationId);
  const head = list.shift() ?? operationId;
  const rest = list.join(" ").toLowerCase();
  const title = head.charAt(0).toUpperCase() + head.slice(1);
  return rest.length > 0 ? `${title}: ${rest}` : title;
}

/** Description shown to an MCP client for one operation. */
export function describeOperation(spec: OperationSpec): string {
  return `${humanize(spec.operationId)}. Azure Resource Management operation ${spec.operationId} (${spec.method} ${spec.path}).`;
}

/** Strict Zod schema generated from the path, query and body of an operation. */
export function buildSchema(spec: OperationSpec): z.ZodType<InputBag> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of spec.pathParams) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_PARAM_LENGTH)
      .refine(isSafePathParam, { message: `${name} must be a safe path segment` })
      .describe(`Path parameter \`${name}\` of ${spec.method} ${spec.path}`);
  }
  for (const name of spec.queryParams) {
    shape[name] = z
      .union([z.string().max(MAX_PARAM_LENGTH), z.number().finite()])
      .optional()
      .describe(`Optional query parameter \`${name}\` of ${spec.method} ${spec.path}`);
  }
  if (spec.hasBody) {
    shape["body"] = z
      .record(z.unknown())
      .refine(isSafePayload, { message: "body must be a bounded JSON object" })
      .describe(`JSON request body for ${spec.method} ${spec.path}`);
  }
  return z.object(shape).strict() as unknown as z.ZodType<InputBag>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : safeStringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactBearer(redactSecrets(raw, secrets));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds one MCP tool bound to a client instance. */
export function makeTool(client: DispatchTarget, spec: OperationSpec): McpTool {
  const inputSchema = buildSchema(spec);
  const name = toolNameOf(spec.operationId);
  return {
    name,
    description: describeOperation(spec),
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(`Invalid input for ${name}: ${issues}`));
      }
      try {
        const call = resolveCall(client, spec.methodName);
        return textResult(await call(...buildArgs(spec, parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the MCP tool catalogue for a set of operations. */
export function createTools(client: DispatchTarget, operations: readonly OperationSpec[]): readonly McpTool[] {
  return operations.map((spec) => makeTool(client, spec));
}

/** Builds a semantic MCP server over a client and its operations. */
export function createServer(
  client: DispatchTarget,
  operations: readonly OperationSpec[],
  name: string,
  version: string
): McpServer {
  const tools = createTools(client, operations);
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
