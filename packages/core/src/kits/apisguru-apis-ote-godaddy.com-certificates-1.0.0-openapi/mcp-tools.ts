/**
 * Table-driven MCP tool catalogue for the GoDaddy Certificates API.
 *
 * One tool is generated per route row: its input schema is assembled from the
 * row's path parameters, query parameters, body and market header, and its
 * handler replays the same arguments into the matching SDK method. Nothing is
 * written out per endpoint, so the catalogue can never drift from the SDK.
 */
import { z } from "zod";
import { ROUTES, camel, pathParamNames, type Route } from "./routes";
import { bodySchema, marketIdSchema, pathSchema, querySchema } from "./mcp-schema";
import { assertInputSize, errorResult, inspectInput, redactText, textResult } from "./mcp-guard";
import type { McpServer, McpTool, McpToolDescriptor, McpToolResult } from "./mcp-types";
import type { CertificatesClient } from "./client";

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** One input field of a generated tool. */
interface Field {
  readonly key: string;
  readonly schema: z.ZodTypeAny;
}

/** Input fields described by one route row, in declaration order. */
function fields(route: Route): Field[] {
  const out: Field[] = pathParamNames(route.path).map((name) => ({ key: name, schema: pathSchema(name) }));
  for (const spec of route.specs) {
    const [kind = "", names = ""] = spec.split(":");
    if (kind === "q") {
      out.push({ key: names, schema: querySchema(names) });
    } else if (kind === "s") {
      for (const key of names.split(",")) {
        out.push({ key, schema: querySchema(key) });
      }
    } else if (kind === "b") {
      out.push({ key: "body", schema: bodySchema(route.operationId) });
    } else if (kind === "m") {
      out.push({ key: "marketId", schema: marketIdSchema });
    }
  }
  return out;
}

/** Strict object schema built from a route's input fields. */
function inputSchema(route: Route): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields(route)) {
    shape[field.key] = field.schema;
  }
  return z.object(shape).strict();
}

/** Positional SDK arguments rebuilt from a parsed tool input. */
function callArgs(route: Route, parsed: Record<string, unknown>): unknown[] {
  const args: unknown[] = [];
  for (const spec of route.specs) {
    const [kind = "", names = ""] = spec.split(":");
    if (kind === "s") {
      const spread: Record<string, unknown> = {};
      for (const key of names.split(",")) {
        spread[key] = parsed[key];
      }
      args.push(spread);
    } else if (kind === "b") {
      args.push(parsed.body);
    } else if (kind === "m") {
      args.push({ marketId: parsed.marketId });
    } else {
      args.push(parsed[names]);
    }
  }
  return args;
}

/** `certificate_get` -> `Certificate get (GET /v1/certificates/{certificateId}).` */
function describe(route: Route): string {
  const spaced = route.operationId.replace(/_([a-z0-9])/g, (_match: string, letter: string) => ` ${letter}`);
  return `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)} (${route.method} ${route.path}).`;
}

/** Guard, parse and execute one tool call, converting every failure to a result. */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertInputSize(input);
    inspectInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CertificatesClient): readonly McpTool[] {
  const dispatch = client as unknown as Record<string, ((...args: unknown[]) => Promise<unknown>) | undefined>;
  return ROUTES.map((route) => {
    const schema = inputSchema(route);
    const method = camel(route.operationId);
    return {
      name: route.operationId,
      description: describe(route),
      method: route.method,
      path: route.path,
      operationId: route.operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> =>
        run(schema, input, async (parsed) => {
          const call = dispatch[method];
          if (call === undefined) {
            throw new Error(`Unknown operation: ${route.operationId}`);
          }
          return call.apply(client, callArgs(route, parsed));
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CertificatesClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: (): McpToolDescriptor[] =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Bodyless input schema kept for callers that need an empty strict object. */
export const emptySchema = z.object({}).strict();
