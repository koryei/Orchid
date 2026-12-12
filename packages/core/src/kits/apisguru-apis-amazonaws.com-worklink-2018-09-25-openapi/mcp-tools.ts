/**
 * Generic MCP tool assembly for the Amazon WorkLink server.
 *
 * A tool is one endpoint row plus a Zod input schema plus a handler; the
 * schema is assembled from the field vocabulary instead of being typed out,
 * and every handler runs through the same bounded, redacted dispatch.
 */
import { z } from "zod";
import { assertBounded, redactMessage } from "./hardening";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: unknown) => Promise<unknown>;
}

/** Field list of one tool: required names first, optional names with a `?`. */
export interface FieldList {
  readonly required: readonly string[];
  readonly optional: readonly string[];
}

/** Parses `"FleetArn DomainName DisplayName?"` into required and optional names. */
export function parseFieldList(spec: string): FieldList {
  const required: string[] = [];
  const optional: string[] = [];
  for (const name of spec.split(" ")) {
    if (name.endsWith("?")) {
      optional.push(name.slice(0, -1));
    } else {
      required.push(name);
    }
  }
  return { required, optional };
}

/** Assembles the strict object schema of one tool from its field list. */
export function toolInputSchema(
  list: FieldList,
  schemas: Readonly<Record<string, z.ZodTypeAny>>
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of list.required) {
    const schema = schemas[name];
    if (schema === undefined) {
      throw new Error(`No schema for required field: ${name}`);
    }
    shape[name] = schema;
  }
  for (const name of list.optional) {
    const schema = schemas[name];
    if (schema === undefined) {
      throw new Error(`No schema for optional field: ${name}`);
    }
    shape[name] = schema.optional();
  }
  return z.object(shape);
}

/** One tool definition before the shared guards are attached. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: Record<string, unknown>, client: unknown) => Promise<unknown>;
}

/**
 * Wraps a tool definition with the shared guards: the raw input is bounded
 * before schema validation and the handler never sees unvalidated data.
 */
export function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: unknown): Promise<unknown> => {
      assertBounded(input);
      const parsed = spec.inputSchema.parse(input) as Record<string, unknown>;
      return spec.handler(parsed, client);
    },
  };
}

/** Invokes one tool by name, redacting the failure so secrets never leak. */
export async function dispatchTool(
  tools: readonly McpTool[],
  name: string,
  input: Record<string, unknown>,
  client?: unknown
): Promise<unknown> {
  const tool = tools.find((entry) => entry.name === name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  assertBounded(input);
  try {
    return await tool.handler(input, client);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`MCP tool ${name} rejected input: ${redactMessage(error.message)}`);
    }
    throw new Error(`MCP tool ${name} rejected input`);
  }
}
