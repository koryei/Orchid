import { z } from "zod";
import {
  ApiError,
  MacieClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  type Json,
  type OperationId,
  type Query,
  type QueryValue,
} from "./client";
import { ENDPOINTS, paramNames } from "./endpoints";
import {
  containsUnsafeKey,
  isSafeJsonValue,
  isSafeParam,
  redactSecrets,
  sanitizeQueryEntry,
} from "./security";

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
  readonly operationId: OperationId;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Amazon Macie 2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-macie2-2020-01-01-openapi";
const SERVER_VERSION = "2020-01-01";

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  id: "The unique identifier for the Amazon Macie resource that the request applies to.",
  jobId: "The unique identifier for the classification job.",
  findingId: "The unique identifier for the finding.",
  resourceArn: "The Amazon Resource Name (ARN) of the resource.",
  adminAccountId: "The Amazon Web Services account ID of the delegated Macie administrator account.",
  tagKeys: "One or more tag keys to remove from the resource.",
  maxResults: "The maximum number of items to include in each page of a paginated response.",
  nextToken: "The nextToken string that specifies which page of results to return.",
  ignoreJobChecks: "Force deletion of the allow list even if active classification jobs use it.",
  onlyAssociated: "Whether to include all accounts or only current member accounts.",
  timeRange: "The inclusive time period to retrieve usage data for.",
  name: "The name of the classification scope.",
};

/** Query parameters that the API marks as required. */
const REQUIRED_QUERY: Readonly<Record<string, readonly string[]>> = {
  DisableOrganizationAdminAccount: ["adminAccountId"],
  GetResourceProfile: ["resourceArn"],
  UpdateResourceProfile: ["resourceArn"],
  ListResourceProfileArtifacts: ["resourceArn"],
  ListResourceProfileDetections: ["resourceArn"],
  UpdateResourceProfileDetections: ["resourceArn"],
  UntagResource: ["tagKeys"],
};

/** Query parameters accepted by operations that declare a query string. */
const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  ListAllowLists: ["maxResults", "nextToken"],
  ListFindingsFilters: ["maxResults", "nextToken"],
  ListInvitations: ["maxResults", "nextToken"],
  ListMembers: ["maxResults", "nextToken", "onlyAssociated"],
  DeleteAllowList: ["ignoreJobChecks"],
  DescribeBuckets: ["maxResults", "nextToken"],
  DisableOrganizationAdminAccount: ["adminAccountId"],
  ListOrganizationAdminAccounts: ["maxResults", "nextToken"],
  GetResourceProfile: ["resourceArn"],
  UpdateResourceProfile: ["resourceArn"],
  GetUsageStatistics: ["maxResults", "nextToken"],
  GetUsageTotals: ["timeRange"],
  ListClassificationJobs: ["maxResults", "nextToken"],
  ListClassificationScopes: ["name", "nextToken"],
  ListCustomDataIdentifiers: ["maxResults", "nextToken"],
  ListFindings: ["maxResults", "nextToken"],
  ListManagedDataIdentifiers: ["nextToken"],
  ListResourceProfileArtifacts: ["nextToken", "resourceArn"],
  ListResourceProfileDetections: ["maxResults", "nextToken", "resourceArn"],
  UpdateResourceProfileDetections: ["resourceArn"],
  ListSensitivityInspectionTemplates: ["maxResults", "nextToken"],
  SearchResources: ["maxResults", "nextToken"],
  UntagResource: ["tagKeys"],
};

/** Human readable summary of one operation, derived from its identifier. */
function summarise(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
  return `Macie 2 operation: ${words}.`;
}

function toToolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * A path/query parameter schema.
 *
 * The string is bounded and must not contain dot-segments, control characters
 * or an over-long value, so traversal and CRLF payloads are refused by the
 * schema before a handler ever runs.
 */
const safeParam = z
  .string()
  .min(1)
  .max(2048)
  .refine(isSafeParam, { message: "Unsafe parameter value (traversal or control characters)" });

function paramSchema(name: string, required: boolean): z.ZodTypeAny {
  const description = PARAM_DESCRIPTIONS[name] ?? `The ${name} parameter.`;
  if (name === "tagKeys") {
    return z.array(safeParam).min(1).describe(description);
  }
  if (required) {
    return safeParam.describe(description);
  }
  return z
    .union([safeParam, z.number(), z.boolean()])
    .optional()
    .describe(description);
}

/**
 * A JSON request body schema.
 *
 * Enforces the size, depth and prototype-pollution budgets of
 * `isSafeJsonValue` so a hostile payload cannot exhaust the process.
 */
const safeBody = z.unknown().refine(isSafeJsonValue, {
  message: "Unsafe JSON body (too large, too deep, or prototype-polluting keys)",
});

function buildSchema(
  pathTemplate: string,
  operationId: string,
  body: boolean,
  query: boolean
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of paramNames(pathTemplate)) {
    shape[name] = z
      .string()
      .min(1)
      .max(2048)
      .refine(isSafeParam, { message: "Unsafe path parameter" })
      .describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} path parameter.`);
  }
  const requiredQuery = new Set(REQUIRED_QUERY[operationId] ?? []);
  if (query) {
    for (const name of QUERY_PARAMS[operationId] ?? []) {
      shape[name] = paramSchema(name, requiredQuery.has(name));
    }
  }
  if (body) {
    shape.body = safeBody.describe(
      "JSON request body accepted by the operation, as documented by the OpenAPI schema."
    );
  }
  return z.object(shape).strict();
}

/** Normalise an unknown value into a query-string value. */
function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === "string");
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined || data === null ? "{}" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link SDK_ENDPOINTS}. Every tool validates
 * its input against a strict Zod schema and refuses prototype-polluting
 * payloads before dispatching to the SDK client.
 */
export function createMcpTools(client: MacieClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => {
    const { operationId, method, path, body, query: takesQuery } = endpoint;
    const schema = buildSchema(path, operationId, body, takesQuery);
    const pathNames = paramNames(path);
    const queryNames = takesQuery ? (QUERY_PARAMS[operationId] ?? []) : [];
    return {
      name: toToolName(operationId),
      description: `${summarise(operationId)} (${method} ${path})`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        if (containsUnsafeKey(input)) {
          return errorResult(new Error("Unsafe input: prototype-polluting key"));
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")
            )
          );
        }
        const data = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of pathNames) {
          const value = data[name];
          if (typeof value === "string") {
            pathParams[name] = value;
          }
        }
        const query: Record<string, QueryValue> = {};
        for (const name of queryNames) {
          const value = toQueryValue(data[name]);
          if (value === undefined) {
            continue;
          }
          if (Array.isArray(value)) {
            query[name] = value.map((entry) => sanitizeQueryEntry(name, entry)[1]);
          } else {
            query[name] = sanitizeQueryEntry(name, String(value))[1];
          }
        }
        try {
          const result = await client.request(operationId, {
            pathParams,
            query,
            body: body ? (data.body as Json | undefined) : undefined,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MacieClient): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = byName.get(toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MacieClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MacieClient());

/** The OpenAPI operation identifiers covered by {@link MCP_TOOLS}. */
export const MCP_OPERATION_IDS: readonly OperationId[] = OPERATION_IDS;
