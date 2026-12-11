import { z } from "zod";
import { ApiError, OrchidClient, type PathValue, type QueryValue } from "./client";
import { ENDPOINTS, pathParamNames } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Azure API Management service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-30";
const SERVER_VERSION = "0.0.1";

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Subscription credentials which uniquely identify the Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  serviceName: "The name of the API Management service.",
  apiId: "API revision identifier, unique within the service instance.",
  releaseId: "API release identifier, unique within the API.",
  operationId: "Operation identifier, unique within the API.",
  policyId: "The identifier of the policy.",
  tagId: "Tag identifier, unique within the service instance.",
  schemaId: "Schema identifier, unique within the API.",
  diagnosticId: "Diagnostic identifier, unique within the API.",
  issueId: "Issue identifier, unique within the API.",
  commentId: "Comment identifier, unique within the issue.",
  attachmentId: "Attachment identifier, unique within the issue.",
  tagDescriptionId: "Tag description identifier, unique within the API.",
};

const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query-string parameters such as $filter, $top, $skip and format.");

const bodySchema = z.unknown().optional().describe("JSON request body for create and update operations.");

/** Camel-cased tool name derived from an OpenAPI operationId. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

/** Zod object schema generated from the path parameters of one endpoint row. */
function buildSchema(pathTemplate: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(pathTemplate)) {
    shape[name] = z
      .string()
      .min(1)
      .max(256)
      .describe(PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}.`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return z.object(shape);
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toPathValue(value: unknown): PathValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return String(value);
}

/** Build one MCP tool for an endpoint row. */
function buildTool(
  client: OrchidClient,
  method: string,
  pathTemplate: string,
  operationId: string,
  name: string
): McpTool {
  const inputSchema = buildSchema(pathTemplate);
  const names = pathParamNames(pathTemplate);
  return {
    name,
    description: `${operationId}: ${method} ${pathTemplate}`,
    method,
    path: pathTemplate,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: parsed.error.issues.map((issue) => issue.message).join("; ") }],
          isError: true,
        };
      }
      const data = parsed.data as Record<string, unknown>;
      const path: Record<string, PathValue> = {};
      for (const paramName of names) {
        path[paramName] = toPathValue(data[paramName]);
      }
      const query = (data.query ?? {}) as Record<string, QueryValue>;
      try {
        const result = await client.call(method, pathTemplate, { path, query, body: data.body });
        return { content: [{ type: "text", text: JSON.stringify(result ?? null) }] };
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const [method, pathTemplate, operationId] of ENDPOINTS) {
    let name = toolName(operationId);
    if (used.has(name)) {
      let suffix = 2;
      while (used.has(`${name}_${suffix}`)) suffix += 1;
      name = `${name}_${suffix}`;
    }
    used.add(name);
    tools.push(buildTool(client, method, pathTemplate, operationId, name));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
