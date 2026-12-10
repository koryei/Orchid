import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the SwaggerHub Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-swaggerhub.com-1.0.66-swagger";
const SERVER_VERSION = "1.0.66";

const str = z.string().min(1);
const optionalBool = z.boolean().optional();
const optionalInt = z.number().int().min(0).optional();
const optionalStr = z.string().min(1).optional();

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  query: optionalStr.describe("Free text query to match"),
  state: z.enum(["ALL", "PUBLISHED", "UNPUBLISHED"]).optional().describe("Matches against published state"),
  page: optionalInt.describe("Page to return (zero-based)"),
  limit: z.number().int().min(1).max(100).optional().describe("Number of results per page (1..100)"),
  sort: optionalStr.describe("Sort criteria of the result set"),
  order: z.enum(["ASC", "DESC"]).optional().describe("Sort order"),
  isPrivate: optionalBool.describe("Whether the definition is private"),
  version: optionalStr.describe("Version identifier"),
  force: optionalBool.describe("Force the operation"),
  newName: str.describe("New name of the definition"),
  resolved: optionalBool.describe("Resolve external $refs in the returned definition"),
  flatten: optionalBool.describe("Create models from inline schemas"),
  commitMessage: optionalStr.describe("Commit message for source control integrations"),
  nameOnly: optionalBool.describe("Return project information excluding APIs and domains"),
  specType: z.enum(["API", "DOMAIN", "TEMPLATE", "ANY"]).optional().describe("Definition type filter"),
  visibility: z.enum(["PUBLIC", "PRIVATE", "ANY"]).optional().describe("Visibility filter"),
  owner: optionalStr.describe("Owner name (case-sensitive)"),
  projectName: optionalStr.describe("Project to add the definition to"),
};

interface OperationMeta {
  readonly query: readonly string[];
  readonly body: boolean;
}

/** Query parameters and request bodies per operation, taken from the OpenAPI document. */
const OPERATION_META: Readonly<Record<string, OperationMeta>> = {
  searchApis: { query: ["query", "state", "page", "limit", "sort", "order"], body: false },
  getOwnerApis: { query: ["page", "limit", "sort", "order"], body: false },
  deleteApi: { query: [], body: false },
  getApiVersions: { query: [], body: false },
  saveDefinition: { query: ["isPrivate", "version", "force"], body: true },
  renameApi: { query: ["newName"], body: false },
  getApiDefaultVersion: { query: [], body: false },
  setApiDefaultVersion: { query: [], body: true },
  deleteApiVersion: { query: [], body: false },
  getDefinition: { query: ["resolved", "flatten"], body: false },
  cloneApi: { query: [], body: true },
  getApiCommentsV2: { query: [], body: false },
  addApiCommentV2: { query: [], body: true },
  updateApiCommentsV2: { query: [], body: true },
  deleteApiCommentV2: { query: [], body: false },
  updateApiCommentV2: { query: [], body: true },
  addApiCommentReplyV2: { query: [], body: true },
  deleteApiCommentReplyV2: { query: [], body: false },
  updateApiCommentReplyV2: { query: [], body: true },
  setApiCommentStatusV2: { query: [], body: false },
  forkApi: { query: [], body: true },
  getIntegrations: { query: [], body: false },
  createIntegration: { query: [], body: true },
  deleteIntegration: { query: [], body: false },
  getIntegrationById: { query: [], body: false },
  patchIntegration: { query: [], body: true },
  updateIntegration: { query: [], body: true },
  executeIntegration: { query: ["commitMessage"], body: false },
  getLifecycleSettings: { query: [], body: false },
  setLifecycleSettings: { query: ["force"], body: true },
  getPrivateSettings: { query: [], body: false },
  setPrivateSettings: { query: [], body: true },
  getStandardizationErrors: { query: [], body: false },
  getJsonDefinition: { query: ["resolved", "flatten"], body: false },
  getYamlDefinition: { query: ["resolved", "flatten"], body: false },
  getValidation: { query: [], body: false },
  searchDomains: { query: ["query", "state", "page", "limit", "sort", "order"], body: false },
  getOwnerDomains: { query: ["page", "limit", "sort", "order"], body: false },
  deleteDomain: { query: ["force"], body: false },
  getDomainVersions: { query: [], body: false },
  saveDomainDefinition: { query: ["isPrivate", "version", "force"], body: true },
  renameDomain: { query: ["newName", "force"], body: false },
  getDomainDefaultVersion: { query: [], body: false },
  setDomainDefaultVersion: { query: [], body: true },
  deleteDomainVersion: { query: ["force"], body: false },
  getDomainDefinition: { query: [], body: false },
  cloneDomain: { query: [], body: true },
  getDomainCommentsV2: { query: [], body: false },
  addDomainCommentV2: { query: [], body: true },
  updateDomainCommentsV2: { query: [], body: true },
  deleteDomainCommentV2: { query: [], body: false },
  updateDomainCommentV2: { query: [], body: true },
  addDomainCommentReplyV2: { query: [], body: true },
  deleteDomainCommentReplyV2: { query: [], body: false },
  updateDomainCommentReplyV2: { query: [], body: true },
  setDomainCommentStatusV2: { query: [], body: false },
  getDomainJsonDefinition: { query: [], body: false },
  getDomainYamlDefinition: { query: [], body: false },
  forkDomain: { query: [], body: true },
  getDomainLifecycleSettings: { query: [], body: false },
  setDomainLifecycleSettings: { query: ["force"], body: true },
  getDomainPrivateSettings: { query: [], body: false },
  setDomainPrivateSettings: { query: ["force"], body: true },
  getUserProjects: { query: ["nameOnly", "page", "limit", "sort", "order"], body: false },
  getOrgProjectsV2: { query: ["nameOnly", "page", "limit", "order"], body: false },
  createProject: { query: [], body: true },
  deleteProjectV2: { query: [], body: false },
  getProjectV2: { query: [], body: false },
  saveProjectV2: { query: [], body: true },
  getProjectMembersV2: { query: [], body: false },
  updateProjectMembersV2: { query: [], body: true },
  addSpecToProjectV2: { query: [], body: false },
  searchApisAndDomains: {
    query: ["specType", "visibility", "state", "owner", "query", "page", "limit", "sort", "order"],
    body: false,
  },
  getTemplates: { query: ["owner"], body: false },
  deleteTemplate: { query: [], body: false },
  getTemplateVersions: { query: [], body: false },
  saveTemplateDefinition: { query: ["isPrivate", "version", "force", "projectName"], body: true },
  renameTemplate: { query: ["newName"], body: false },
  deleteTemplateVersion: { query: [], body: false },
  getTemplateDefinition: { query: ["flatten"], body: false },
  getTemplateComments: { query: [], body: false },
  updateTemplateComments: { query: [], body: true },
  forkTemplate: { query: [], body: true },
  getTemplateLifecycleSettings: { query: [], body: false },
  setTemplateLifecycleSettings: { query: ["force"], body: true },
  getTemplatePrivateSettings: { query: [], body: false },
  setTemplatePrivateSettings: { query: [], body: true },
};

function pathParamsOf(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/V(\d)$/, " v$1")
    .toLowerCase();
}

function toolName(method: string, path: string): string {
  const cleaned = path.replace(/[{}]/g, "").replace(/\//g, "_").replace(/^_/, "");
  return `${method.toLowerCase()}_${cleaned}`.replace(/[.]/g, "_");
}

function buildSchema(
  pathParams: readonly string[],
  queryParams: readonly string[],
  hasBody: boolean
): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of pathParams) {
    shape[param] = str.describe(`Path parameter "${param}"`);
  }
  for (const param of queryParams) {
    shape[param] = QUERY_SCHEMAS[param] ?? optionalStr;
  }
  if (hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const pathParams = pathParamsOf(endpoint.path);
    const meta = OPERATION_META[endpoint.operationId] ?? { query: [], body: false };
    const schema = buildSchema(pathParams, meta.query, meta.body);
    const description = [
      `SwaggerHub Registry API: ${humanize(endpoint.operationId)} (${endpoint.method} ${endpoint.path}).`,
      pathParams.length > 0 ? `Path parameters: ${pathParams.join(", ")}.` : "",
      meta.query.length > 0 ? `Query parameters: ${meta.query.join(", ")}.` : "",
      meta.body ? "Accepts a JSON request body." : "",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      name: toolName(endpoint.method, endpoint.path),
      description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values: Record<string, unknown> = parsed.data;
        const pathValues: Record<string, string> = {};
        for (const param of pathParams) {
          pathValues[param] = String(values[param] ?? "");
        }
        const query: Record<string, QueryValue> = {};
        for (const param of meta.query) {
          query[param] = toQueryValue(values[param]);
        }
        try {
          return textResult(
            await client.op(endpoint.operationId, {
              path: pathValues,
              query,
              body: meta.body ? values.body : undefined,
            })
          );
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
