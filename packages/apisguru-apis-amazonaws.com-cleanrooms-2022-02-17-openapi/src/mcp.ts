/**
 * Semantic MCP server for the AWS Clean Rooms Service API (2022-02-17).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency {@link CleanRoomsClient}. Tools are generated from
 * {@link SDK_ENDPOINTS}, so SDK and MCP can never drift apart.
 *
 * Inputs are treated as hostile: prototype keys are dropped, payload depth is
 * bounded before any Zod validation runs, and body schemas are strict objects.
 */
import { z } from "zod";
import {
  CleanRoomsClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
  type PathParams,
  type QueryParams,
} from "./client";
import { assertSafeStructure, isForbiddenKey, sanitizePayload } from "./security";

/** Context handed to MCP tool handlers. */
export interface McpToolContext {
  readonly client: CleanRoomsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CleanRoomsClient) => Promise<unknown>;
}

/** Maximum number of keys accepted in one MCP tool input. */
export const MAX_INPUT_KEYS = 64;

const ENDPOINTS_BY_ID = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

let sharedClient: CleanRoomsClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): CleanRoomsClient {
  if (sharedClient === null) {
    sharedClient = new CleanRoomsClient();
  }
  return sharedClient;
}

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Refuses inputs that are not plain records, carry prototype keys, are too
 * deep or too large, before Zod ever walks them.
 */
export function assertSafeInput(input: unknown): void {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("MCP tool input must be a JSON object");
  }
  const keys = Object.keys(input as Record<string, unknown>);
  if (keys.length > MAX_INPUT_KEYS) {
    throw new Error("MCP tool input has too many keys");
  }
  for (const key of keys) {
    if (isForbiddenKey(key)) {
      throw new Error("MCP tool input contains a forbidden prototype key");
    }
  }
  assertSafeStructure(input, 16, 2_000);
}

/** Picks query parameters from `record`, sorted by key for deterministic URLs. */
function toQuery(record: Record<string, unknown>, keys: readonly string[]): QueryParams {
  const query: QueryParams = {};
  for (const key of [...keys].sort()) {
    const value = record[key];
    if (value === undefined || isForbiddenKey(key)) {
      continue;
    }
    query[key] = Array.isArray(value) ? value.map((item) => String(item)) : String(value);
  }
  return query;
}

function toBody(record: Record<string, unknown>, reserved: readonly string[]): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(record)) {
    if (reserved.includes(key) || value === undefined || isForbiddenKey(key)) {
      continue;
    }
    Object.defineProperty(body, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return sanitizePayload(body) as JsonObject;
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Length-bounded string that also refuses control characters. */
const bounded = (max: number): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "Value must not contain control characters",
    });

const uuid = z
  .string()
  .max(64)
  .length(36)
  .regex(/^.*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}.*$/)
  .describe("Resource identifier (UUID form).");
const arn = bounded(200).describe("Amazon Resource Name.");
const alias = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_](([a-zA-Z0-9_ ]+-)*([a-zA-Z0-9_ ]+))?$/)
  .describe("Table or schema alias name.");
const analysisRuleType = z
  .enum(["AGGREGATION", "LIST", "CUSTOM"])
  .describe("The analysis rule type.");
const accountId = z
  .string()
  .regex(/^\d{12}$/)
  .describe("Twelve digit AWS account identifier.");

/** Schema for a path placeholder, chosen by its name. */
const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  accountId,
  analysisRuleType,
  analysisTemplateArn: arn,
  name: alias,
  resourceArn: arn,
  type: bounded(64).describe("Schema analysis rule type."),
};

function paramSchema(name: string): z.ZodTypeAny {
  return PATH_SCHEMAS[name] ?? uuid;
}

const pagination = {
  nextToken: z.string().max(10240).optional().describe("Token for the next page of results."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results per call."),
};

/** Query parameters accepted per operation, beyond the path placeholders. */
const QUERY_SCHEMAS: Partial<Record<OperationId, Record<string, z.ZodTypeAny>>> = {
  ListAnalysisTemplates: pagination,
  ListConfiguredTableAssociations: pagination,
  ListConfiguredTables: pagination,
  ListCollaborationAnalysisTemplates: pagination,
  ListMembers: pagination,
  ListCollaborations: {
    ...pagination,
    memberStatus: z.enum(["INVITED", "ACTIVE"]).optional(),
  },
  ListMemberships: {
    ...pagination,
    status: z.enum(["ACTIVE", "REMOVED", "COLLABORATION_DELETED"]).optional(),
  },
  ListProtectedQueries: {
    ...pagination,
    status: z
      .enum(["SUBMITTED", "STARTED", "CANCELLED", "CANCELLING", "FAILED", "SUCCESS", "TIMED_OUT"])
      .optional(),
  },
  ListSchemas: {
    ...pagination,
    schemaType: z.enum(["TABLE"]).optional(),
  },
  UntagResource: {
    tagKeys: z
      .array(z.string().min(1).max(128))
      .min(1)
      .max(10)
      .describe("Keys of the tags to remove."),
  },
};

function describeOperation(operationId: string, method: string, path: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${words} via the Clean Rooms API (${method} ${path}).`;
}

/**
 * Builds one MCP tool from an endpoint row: the Zod object is generated from
 * the path placeholders plus the operation's query parameters, remaining keys
 * of body operations become the JSON request body.
 */
function buildTool(operationId: OperationId): McpTool {
  const endpoint = ENDPOINTS_BY_ID.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  const names = pathParamNames(endpoint.path);
  const isBody = endpoint.method === "POST" || endpoint.method === "PATCH";
  const querySchemas = QUERY_SCHEMAS[operationId] ?? {};
  const queryKeys = Object.keys(querySchemas);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = paramSchema(name);
  }
  Object.assign(shape, querySchemas);
  const base = z.object(shape);
  const inputSchema = isBody ? base.passthrough() : base.strict();
  return {
    name: operationId,
    description: describeOperation(operationId, endpoint.method, endpoint.path),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (input: unknown, client?: CleanRoomsClient): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of names) {
        pathParams[name] = String(parsed[name]);
      }
      const reserved = [...names, ...queryKeys];
      return (client ?? getSharedClient()).invoke(operationId, {
        pathParams,
        query: toQuery(parsed, queryKeys),
        body: isBody ? toBody(parsed, reserved) : undefined,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = Array.from(ENDPOINTS_BY_ID.keys()).map((operationId) =>
  buildTool(operationId as OperationId)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CleanRoomsClient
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
