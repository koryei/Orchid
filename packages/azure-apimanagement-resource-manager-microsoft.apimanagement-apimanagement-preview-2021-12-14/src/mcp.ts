/**
 * Semantic MCP server for the Azure API Management email-template surface.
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
  "templateName",
] as const;

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

interface OperationShape {
  listQuery: boolean;
  body: boolean;
  ifMatch: "optional" | "required" | "none";
}

const OPERATION_SHAPES: Record<string, OperationShape> = {
  EmailTemplate_ListByService: { listQuery: true, body: false, ifMatch: "none" },
  EmailTemplate_GetEntityTag: { listQuery: false, body: false, ifMatch: "none" },
  EmailTemplate_Get: { listQuery: false, body: false, ifMatch: "none" },
  EmailTemplate_CreateOrUpdate: { listQuery: false, body: true, ifMatch: "optional" },
  EmailTemplate_Update: { listQuery: false, body: true, ifMatch: "required" },
  EmailTemplate_Delete: { listQuery: false, body: false, ifMatch: "required" },
};

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure API Management.`;

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const buildSchema = (template: string, shape: OperationShape): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] =
      name === "templateName"
        ? z
            .string()
            .min(1)
            .describe(
              "Email Template identifier. One of the following email template identifiers is allowed: accountClosedDeveloper, applicationApprovedNotificationMessage, confirmSignUpIdentityDefault, emailChangeIdentityDefault, inviteUserNotificationMessage, newPasswordIdentityDefault, purchaseDeveloperNotificationMessage, quotaLimitApproachingNotification, serviceNoticeNotificationMessage, tenantConfigNotificationMessage, or a custom template name."
            )
        : z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  const queryShape: z.ZodRawShape = {};
  if (shape.listQuery) {
    queryShape.filter = z
      .string()
      .optional()
      .describe("OData filter: | name | filter | ge, le, eq, ne, gt, lt | substringof, contains, startswith, endswith |");
    queryShape.top = z.number().int().min(1).optional().describe("Number of records to return.");
    queryShape.skip = z.number().int().min(0).optional().describe("Number of records to skip.");
  }
  queryShape.apiVersion = z
    .string()
    .optional()
    .describe("Version of the API to be used with the client request.");
  const headerShape: z.ZodRawShape = {};
  if (shape.ifMatch !== "none") {
    const etag = z
      .string()
      .describe("ETag of the Entity. Not required when creating an entity, required for updates.");
    headerShape["If-Match"] = shape.ifMatch === "required" ? etag : etag.optional();
  }
  const templateShape: z.ZodRawShape = {
    title: z.string().optional().describe("Title of the template."),
    description: z.string().optional().describe("Description of the template."),
    parameters: z
      .array(
        z
          .object({
            name: z.string().describe("Name of the parameter."),
            title: z.string().optional().describe("Title of the parameter."),
          })
          .strict()
      )
      .optional()
      .describe("Email template parameter values."),
  };
  const shapeOut: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
    headers: z.object(headerShape).strict().optional().describe("Optional header parameters."),
  };
  if (shape.body) {
    shapeOut.body = z.object(templateShape).strict().describe("Email template update parameters.");
  }
  return z.object(shapeOut).strict();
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

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = String(endpoint.operationId);
    const shape = OPERATION_SHAPES[operationId] ?? {
      listQuery: false,
      body: false,
      ifMatch: "none",
    };
    const schema = buildSchema(endpoint.path, shape);
    return {
      name: `apimanagement_${snake(operationId)}`,
      description: describe(operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string | number>;
          query?: Record<string, unknown>;
          headers?: Record<string, string | undefined>;
          body?: unknown;
        };
        return client.call(operationId as OperationId, {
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
