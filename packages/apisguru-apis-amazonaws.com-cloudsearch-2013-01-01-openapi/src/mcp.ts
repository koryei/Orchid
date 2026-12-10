import { z } from "zod";
import {
  ApiError,
  CloudSearchClient,
  DOMAIN_NAME_PATTERN,
  OPERATION_SPECS,
  actionPath,
  isPlainRecord,
  type ActionName,
  type HttpMethod,
  type OperationResult,
  type ParamKind,
  type ParamValue,
} from "./client";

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

/** Semantic MCP server exposing every operation of the CloudSearch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Strictly validated argument object produced by an MCP tool schema. */
export type ToolInput = z.ZodObject<z.ZodRawShape, "strict">;

const SERVER_NAME = "apisguru-apis-amazonaws.com-cloudsearch-2013-01-01-openapi";
const SERVER_VERSION = "2013-01-01";

/** Human-readable summary of each CloudSearch configuration action. */
const ACTION_DESCRIPTIONS: Readonly<Record<ActionName, string>> = {
  BuildSuggesters: "Index the search suggestions configured for a domain.",
  CreateDomain: "Create a new search domain.",
  DefineAnalysisScheme: "Configure a language analysis scheme for text fields in a domain.",
  DefineExpression: "Create or replace a named search-time expression in a domain.",
  DefineIndexField: "Create or replace an index field, including its type-specific options.",
  DefineSuggester: "Configure a search suggester for a domain.",
  DeleteAnalysisScheme: "Delete an analysis scheme from a domain.",
  DeleteDomain: "Permanently delete a search domain and all of its data.",
  DeleteExpression: "Remove a named expression from a domain.",
  DeleteIndexField: "Remove an index field from a domain.",
  DeleteSuggester: "Delete a suggester from a domain.",
  DescribeAnalysisSchemes: "List the analysis schemes configured for a domain.",
  DescribeAvailabilityOptions: "Show the Multi-AZ availability options of a domain.",
  DescribeDomainEndpointOptions:
    "Show the endpoint options (HTTPS enforcement, TLS policy) of a domain.",
  DescribeDomains: "Show information about the domains owned by the account.",
  DescribeExpressions: "List the expressions configured for a domain.",
  DescribeIndexFields: "List the index fields configured for a domain.",
  DescribeScalingParameters: "Show the scaling parameters configured for a domain.",
  DescribeServiceAccessPolicies:
    "Show the access policies of a domain's document and search endpoints.",
  DescribeSuggesters: "List the suggesters configured for a domain.",
  IndexDocuments: "Start indexing documents with the latest indexing options.",
  ListDomainNames: "List the names of all search domains owned by the account.",
  UpdateAvailabilityOptions: "Enable or disable the Multi-AZ availability option of a domain.",
  UpdateDomainEndpointOptions:
    "Update the endpoint options (HTTPS enforcement, TLS policy) of a domain.",
  UpdateScalingParameters:
    "Configure the desired instance type and replication count of a domain.",
  UpdateServiceAccessPolicies:
    "Replace the access rules of a domain's document and search endpoints.",
};

/** `DefineIndexField` -> `define_index_field`. */
function snakeCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function baseSchema(kind: ParamKind): z.ZodTypeAny {
  switch (kind) {
    case "boolean":
      return z.boolean();
    case "int":
      return z.number().int();
    case "stringList":
      return z.array(z.string().min(1)).min(1);
    case "json":
      return z.record(z.unknown());
    case "string":
      return z.string().min(1);
  }
}

function paramSchema(name: string, kind: ParamKind, required: boolean): z.ZodTypeAny {
  const base = name === "DomainName" ? z.string().regex(DOMAIN_NAME_PATTERN) : baseSchema(kind);
  const described = base.describe(
    name === "DomainName"
      ? "Name of the CloudSearch domain (3-28 chars, a-z, 0-9 and hyphen)"
      : `${name} parameter of the CloudSearch action`
  );
  return required ? described : described.optional();
}

function inputSchemaFor(action: ActionName): ToolInput {
  const spec = OPERATION_SPECS[action];
  const required: readonly string[] = spec.required;
  const shape: z.ZodRawShape = {};
  for (const [name, kind] of Object.entries(spec.params) as [string, ParamKind][]) {
    shape[name] = paramSchema(name, kind, required.includes(name));
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function summarize(result: OperationResult): Record<string, unknown> {
  return { status: result.status, contentType: result.contentType, body: result.body };
}

/** Narrow loosely-typed tool input down to the SDK's parameter value union. */
function toParams(data: Readonly<Record<string, unknown>>): Record<string, ParamValue> {
  const params: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[key] = value;
    } else if (Array.isArray(value)) {
      params[key] = value.filter((item): item is string => typeof item === "string");
    } else if (isPlainRecord(value)) {
      params[key] = value;
    }
  }
  return params;
}

function makeTool(action: ActionName, method: HttpMethod, client: CloudSearchClient): McpTool {
  const path = actionPath(action);
  const inputSchema = inputSchemaFor(action);
  return {
    name: `${method.toLowerCase()}_${snakeCase(action)}`,
    description: `${ACTION_DESCRIPTIONS[action]} (${method} ${path})`,
    method,
    path,
    operationId: `${method}_${action}`,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new TypeError(parsed.error.issues.map((issue) => issue.message).join("; "))
        );
      }
      try {
        const result = await client.invoke(action, toParams(parsed.data), method);
        return textResult(summarize(result));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (one tool per OpenAPI operation) for a client. */
export function createMcpTools(client: CloudSearchClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const action of Object.keys(OPERATION_SPECS) as ActionName[]) {
    tools.push(makeTool(action, "GET", client));
    tools.push(makeTool(action, "POST", client));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudSearchClient): McpServer {
  const tools = createMcpTools(client);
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
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudSearchClient());
