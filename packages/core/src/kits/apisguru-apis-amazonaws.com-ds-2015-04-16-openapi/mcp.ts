/**
 * Generic MCP tool catalogue for table-driven AWS JSON SDKs.
 *
 * A package supplies its endpoint rows, one strict Zod schema per operation
 * and one-line descriptions; the tool naming, the input hardening, the handler
 * wiring and the lookup helpers are assembled here, so the MCP surface can not
 * drift from the SDK surface.
 */
import type { z } from "zod";
import type { Route } from "./endpoints";
import { hardenPayload, redactSecrets } from "./security";

/** Tool names are plain operation identifiers; anything else is rejected. */
const TOOL_NAME = /^[A-Z][A-Za-z0-9]{0,63}$/;

/** Limits applied to untrusted MCP tool input before schema validation. */
const MCP_INPUT_LIMITS = { maxDepth: 16, maxNodes: 20_000, maxStringLength: 1_000_000 };

/** Minimal client surface a tool handler needs. */
export interface ToolClient {
  call(operationId: string, body?: Record<string, unknown>): Promise<unknown>;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ToolClient) => Promise<unknown>;
}

/** Everything needed to assemble one tool catalogue. */
export interface ToolCatalogueOptions {
  /** Endpoint rows, in specification order. */
  readonly routes: readonly Route[];
  /** Strict input schema of every operation, keyed by operation identifier. */
  readonly schemas: Record<string, z.ZodTypeAny>;
  /** One-line description of every operation, keyed by operation identifier. */
  readonly descriptions: Record<string, string>;
  /** Schema used for operations without a dedicated entry. */
  readonly fallbackSchema: z.ZodTypeAny;
  /** Service name used in generated descriptions. */
  readonly serviceName: string;
  /** Lazily created client used when a handler gets no explicit one. */
  readonly getClient: () => ToolClient;
}

/** Tool lookup, invocation and listing over a fixed catalogue. */
export interface ToolCatalogue {
  readonly tools: McpTool[];
  findTool(name: string): McpTool | undefined;
  callTool(name: string, input: Record<string, unknown>, client?: ToolClient): Promise<unknown>;
  listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }>;
}

/** Builds one tool: schema validation, payload hardening, SDK dispatch. */
function buildTool(options: ToolCatalogueOptions, [method, path, operationId]: Route): McpTool {
  const schemaFor = (): z.ZodTypeAny => options.schemas[operationId] ?? options.fallbackSchema;
  return {
    name: operationId,
    description: options.descriptions[operationId] ?? `${operationId} operation of ${options.serviceName}.`,
    method,
    path,
    inputSchema: schemaFor(),
    handler: async (input: unknown, client?: ToolClient): Promise<unknown> => {
      const hardened = hardenPayload(input, MCP_INPUT_LIMITS);
      const parsed = schemaFor().parse(hardened) as Record<string, unknown>;
      const body = Object.keys(parsed).length === 0 ? undefined : parsed;
      return (client ?? options.getClient()).call(operationId, body);
    },
  };
}

/** Assembles the tool catalogue of one package. */
export function assembleToolCatalogue(options: ToolCatalogueOptions): ToolCatalogue {
  const tools = options.routes.map((route) => buildTool(options, route));
  const findTool = (name: string): McpTool | undefined => {
    if (!TOOL_NAME.test(name)) {
      return undefined;
    }
    return tools.find((tool) => tool.name === name);
  };
  return {
    tools,
    findTool,
    callTool: async (
      name: string,
      input: Record<string, unknown>,
      client?: ToolClient
    ): Promise<unknown> => {
      const tool = findTool(name);
      if (tool === undefined) {
        const safeName = redactSecrets(String(name)).slice(0, 64);
        throw new Error(`Unknown MCP tool: ${safeName}`);
      }
      return tool.handler(input, client);
    },
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
  };
}
