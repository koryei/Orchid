/**
 * Semantic MCP server over the GitLab v3 SDK: one strict Zod tool per
 * OpenAPI operation, each handler wired to the SDK client.
 */
import { z } from "zod";
import { OrchidClient } from "./client";
import { ApiError } from "./errors";
import { pathParamsOf } from "./http";
import {
  MAX_INPUT_ITEMS,
  MAX_STRING_LENGTH,
  assertSafeKey,
  assertSafePathParam,
  assertSafeStructure,
  isSafeKey,
  redactDeep,
  safeErrorMessage,
} from "./security";
import { SDK_ENDPOINTS } from "./table";
import type { EndpointSpec, QueryValue } from "./types";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.AnyZodObject;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the GitLab v3 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.AnyZodObject }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gitlab.com-v3-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_PATH_PARAM_LENGTH = 1024;
const MAX_LIST_ITEMS = 64;
const MAX_RECORD_KEYS = 128;

type Scalar = string | number | boolean;
type ScalarInput = Record<string, Scalar | readonly Scalar[] | undefined>;

const boundedString = z.string().max(MAX_STRING_LENGTH);
const pathParamSchema = z.union([z.string().max(MAX_PATH_PARAM_LENGTH), z.number().finite(), z.boolean()]);
const scalarSchema = z.union([boundedString, z.number().finite(), z.boolean()]);
const scalarListSchema = z.union([scalarSchema, z.array(scalarSchema).max(MAX_LIST_ITEMS)]);

function safeRecordSchema(description: string): z.ZodType<Record<string, Scalar | readonly Scalar[]>> {
  return z
    .record(z.string().max(128), scalarListSchema)
    .refine((record) => Object.keys(record).every(isSafeKey), {
      message: "Unsafe key (prototype pollution or control characters)",
    })
    .refine((record) => Object.keys(record).length <= MAX_RECORD_KEYS, {
      message: `Too many keys (max ${MAX_RECORD_KEYS})`,
    })
    .describe(description);
}

function toolNameOf(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
}

function buildInputSchema(pathTemplate: string): z.AnyZodObject {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(pathTemplate)) {
    shape[name] = pathParamSchema.describe(`Path parameter ${name}`);
  }
  const base = {
    query: safeRecordSchema("Query-string parameters").optional(),
    body: safeRecordSchema("Form-urlencoded request body").optional(),
  };
  return z.object({ ...base, ...shape }).strict();
}

function splitInput(
  pathTemplate: string,
  input: Record<string, unknown>
): { path: Record<string, Scalar>; query?: ScalarInput; body?: ScalarInput } {
  const names = pathParamsOf(pathTemplate);
  const path: Record<string, Scalar> = {};
  for (const name of names) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      path[name] = value;
    }
  }
  const query = names.includes("query") ? undefined : (input.query as ScalarInput | undefined);
  const body = names.includes("body") ? undefined : (input.body as ScalarInput | undefined);
  return { path, query, body };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const message = safeErrorMessage(error);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQueryRecord(input: ScalarInput | undefined): Record<string, QueryValue | readonly QueryValue[]> {
  const out: Record<string, QueryValue | readonly QueryValue[]> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    assertSafeKey(key);
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function makeTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolNameOf(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeStructure(input);
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      const { path, query, body } = splitInput(endpoint.path, parsed);
      try {
        for (const [name, value] of Object.entries(path)) {
          assertSafePathParam(name, String(value));
        }
        const queryRecord = toQueryRecord(query);
        const bodyRecord = toQueryRecord(body);
        if (Object.keys(queryRecord).length + Object.keys(bodyRecord).length > MAX_INPUT_ITEMS) {
          throw new Error("Input larger than the supported parameter budget");
        }
        const data = await client.call(endpoint.operationId, {
          path,
          query: queryRecord,
          body: bodyRecord,
        });
        return textResult(redactDeep(data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
