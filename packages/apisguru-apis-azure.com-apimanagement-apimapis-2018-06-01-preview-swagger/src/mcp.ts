/**
 * Semantic MCP server for the Azure API Management "apimapis" surface.
 *
 * Every tool carries a strict Zod input schema and an executable handler that
 * is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  createClient,
  SDK_ENDPOINTS,
  type Client,
  type ClientConfig,
  type OperationId,
  type QueryParams,
  type SdkResponse,
} from "./client";

export interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<SdkResponse>;
}

const PATH_PARAM_NAMES = [
  "subscriptionId",
  "resourceGroupName",
  "serviceName",
  "apiId",
  "diagnosticId",
  "issueId",
  "attachmentId",
  "commentId",
  "operationId",
  "policyId",
  "releaseId",
  "schemaId",
  "tagId",
] as const;

const QUERY_PARAM_NAMES = [
  "$filter",
  "$top",
  "$skip",
  "tags",
  "expandApiVersionSet",
  "expandCommentsAttachments",
  "deleteRevisions",
  "includeNotTaggedOperations",
  "force",
  "api-version",
] as const;

const HEADER_PARAM_NAMES = ["If-Match"] as const;

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure API Management.`;

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const buildSchema = (template: string, hasBody: boolean): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  const queryShape: z.ZodRawShape = {};
  for (const name of QUERY_PARAM_NAMES) {
    if (name === "api-version") {
      queryShape.apiVersion = z
        .string()
        .optional()
        .describe("Version of the API to be used with the client request.");
    } else if (name === "$top") {
      queryShape.top = z.number().int().min(1).optional().describe("Number of records to return.");
    } else if (name === "$skip") {
      queryShape.skip = z.number().int().min(0).optional().describe("Number of records to skip.");
    } else if (
      name === "expandApiVersionSet" ||
      name === "expandCommentsAttachments" ||
      name === "deleteRevisions" ||
      name === "includeNotTaggedOperations" ||
      name === "force"
    ) {
      queryShape[name] = z.boolean().optional().describe(`Query flag ${name}.`);
    } else {
      queryShape[name === "$filter" ? "filter" : name] = z
        .string()
        .optional()
        .describe(`Query parameter ${name}.`);
    }
  }
  const headerShape: z.ZodRawShape = {};
  for (const name of HEADER_PARAM_NAMES) {
    headerShape[name] = z
      .string()
      .optional()
      .describe("ETag of the Entity used for conditional requests.");
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
    headers: z.object(headerShape).strict().optional().describe("Optional header parameters."),
  };
  if (hasBody) shape.body = z.unknown().optional().describe("Optional JSON request body.");
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (key === "apiVersion") {
      out["api-version"] = String(value);
    } else if (key === "filter") {
      out["$filter"] = String(value);
    } else if (key === "top") {
      out["$top"] = Number(value);
    } else if (key === "skip") {
      out["$skip"] = Number(value);
    } else if (typeof value === "boolean" || typeof value === "number") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => String(item));
    } else {
      out[key] = String(value);
    }
  }
  return out;
};

const BODY_OPERATION_IDS = new Set<string>([
  "Api_CreateOrUpdate",
  "Api_Update",
  "ApiDiagnostic_CreateOrUpdate",
  "ApiDiagnostic_Update",
  "ApiIssue_CreateOrUpdate",
  "ApiIssue_Update",
  "ApiIssueAttachment_CreateOrUpdate",
  "ApiIssueComment_CreateOrUpdate",
  "ApiOperation_CreateOrUpdate",
  "ApiOperation_Update",
  "ApiOperationPolicy_CreateOrUpdate",
  "ApiPolicy_CreateOrUpdate",
  "ApiRelease_Create",
  "ApiRelease_Update",
  "ApiSchema_CreateOrUpdate",
  "TagDescription_CreateOrUpdate",
]);

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(
      endpoint.path,
      BODY_OPERATION_IDS.has(endpoint.operationId as string)
    );
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string | number>;
          query?: Record<string, unknown>;
          headers?: Record<string, string | undefined>;
          body?: unknown;
        };
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: parsed.headers,
          body: parsed.body,
        });
      },
    };
  });
}

export interface McpServer {
  tools: ToolDefinition[];
  client: Client;
  listTools: () => { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool: (name: string, input: unknown) => Promise<SdkResponse>;
}

export function createMcpServer(config: ClientConfig = {}): McpServer {
  const client = createClient(config);
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    tools,
    client,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: unknown): Promise<SdkResponse> => {
      const tool = byName.get(name);
      if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
      return tool.handler(input);
    },
  };
}

export const MCP_TOOLS: ToolDefinition[] = createMcpTools(createClient());
export const MCP_TOOL_NAMES: string[] = MCP_TOOLS.map((tool) => tool.name);
