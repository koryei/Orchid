/**
 * MCP wiring shared by the Migration Hub Orchestrator package.
 *
 * One tool is one endpoint row plus one strict Zod schema and one handler
 * wired to the SDK client. The bounds checking of inbound payloads, the
 * prototype-safe record schema and the tool registry boilerplate live here so
 * the package keeps only its operation table and its vocabulary.
 */
import { z } from "zod";
import { assertBoundedPayload, isDangerousKey, type JsonObject } from "./guards";
import type { MigrationHubOrchestratorClient } from "./transport";

/** Depth, node and size budget applied to every inbound tool payload. */
export const MCP_INPUT_LIMITS = {
  maxDepth: 12,
  maxNodes: 5_000,
  maxBytes: 262_144,
  maxString: 4_096,
} as const;

/**
 * A string-keyed record that rejects `__proto__`, `constructor` and
 * `prototype` keys on the raw input, before Zod builds the parsed object
 * (prototype-pollution guard).
 */
export function safeRecord<V extends z.ZodTypeAny>(
  key: z.ZodType<string>,
  value: V,
  description: string
): z.ZodType<Record<string, z.infer<V>>> {
  const guard = z.custom<Record<string, unknown>>(
    (input) => {
      if (input === null || typeof input !== "object") {
        return true;
      }
      return !Object.keys(input).some((entry) => isDangerousKey(entry));
    },
    { message: "Record contains an unsafe key (__proto__, constructor or prototype)" }
  );
  const schema = guard.pipe(z.record(key, value)).describe(description);
  return schema as unknown as z.ZodType<Record<string, z.infer<V>>>;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationHubOrchestratorClient) => Promise<unknown>;
}

/** Declarative definition of one tool. */
export interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MigrationHubOrchestratorClient
  ) => Promise<unknown>;
}

/** Default client factory, injected by the package so nothing is global. */
export type ClientFactory = () => MigrationHubOrchestratorClient;

/**
 * Binds one tool definition to a client factory: the input is bounds-checked,
 * then parsed by the Zod schema, then handed to the handler.
 */
export function defineToolWith(createClient: ClientFactory, spec: ToolSpec<z.ZodTypeAny>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MigrationHubOrchestratorClient): Promise<unknown> => {
      assertBoundedPayload(input, MCP_INPUT_LIMITS);
      const parsed = spec.inputSchema.parse(input) as z.infer<typeof spec.inputSchema>;
      return spec.handler(parsed, client ?? createClient());
    },
  };
}

/** Finds a tool by name. */
export function findToolIn(tools: readonly McpTool[], name: string): McpTool | undefined {
  return tools.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its schema. */
export async function callToolIn(
  tools: readonly McpTool[],
  name: string,
  input: JsonObject,
  client?: MigrationHubOrchestratorClient
): Promise<unknown> {
  const tool = findToolIn(tools, name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listToolsIn(
  tools: readonly McpTool[]
): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** A bounded identifier string. */
export function boundedString(min: number, max: number, description: string): z.ZodTypeAny {
  return z.string().min(min).max(max).describe(description);
}
