/**
 * MCP server for the Azure API Management API entity service.
 *
 * Every tool is generated from the endpoint table in `./endpoints`: the path
 * parameters of a row become the tool's Zod fields, and the row's shape letter
 * decides which extra fields (entity tag, policy, paging, export format) it
 * accepts and how the validated input is forwarded to the SDK.
 */

import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ROWS, argsFor, camel, pathParamsOf, snake, type Row, type Shape } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the API entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapis-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Subscription credentials which uniquely identify a Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  serviceName: "The name of the API Management service",
  apiId: "API identifier or revision identifier (`;rev=n`). Unique in the service instance",
  operationId: "Operation identifier within an API. Unique in the service instance",
  diagnosticId: "Diagnostic identifier. Unique in the service instance",
  loggerid: "Logger identifier. Unique in the service instance",
  issueId: "Issue identifier. Unique in the service instance",
  attachmentId: "Attachment identifier within an Issue",
  commentId: "Comment identifier within an Issue",
  releaseId: "Release identifier within an API",
  schemaId: "Schema identifier within an API",
  policyId: "The identifier of the Policy",
};

const PATTERNS: Readonly<Record<string, RegExp>> = {
  subscriptionId: /^[0-9a-zA-Z._-]+$/,
  resourceGroupName: /^[0-9a-zA-Z._()-]+$/,
  serviceName: /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/,
};

function pathField(name: string): z.ZodString {
  const base = z.string().min(1).max(256).describe(DESCRIPTIONS[name] ?? name);
  const pattern = PATTERNS[name];
  return pattern ? base.regex(pattern) : base;
}

const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity; it must match the current state or be * for an unconditional operation");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");
const filter = z.string().optional().describe("OData filter expression");
const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");
const policy = z
  .union([
    z.string().min(1),
    z.object({ properties: z.object({ policyContent: z.string() }).strict().optional() }).strict(),
  ])
  .describe("The policy document: raw XML text or a Policy Contract with `properties.policyContent`");
const accept = z
  .enum([
    "application/vnd.swagger.link+json",
    "application/vnd.sun.wadl.link+json",
    "application/vnd.ms.wsdl.link+xml",
  ])
  .describe("Format in which to export the API definition");

const JSON_BODY = z.record(z.string(), z.unknown()).describe("The JSON request body of the operation");

/** Extra schema fields selected by the shape letter of a row. */
function shapeFields(shape: Shape): z.ZodRawShape {
  switch (shape) {
    case "l":
      return { filter, top, skip };
    case "d":
      return { ifMatch };
    case "p":
      return { ifMatch, body: JSON_BODY };
    case "q":
      return { ifMatch, policy };
    case "v":
      return { body: JSON_BODY };
    case "w":
      return { ifMatch: ifMatch.optional(), body: JSON_BODY };
    case "e":
      return { accept };
    default:
      return {};
  }
}

function schemaFor(row: Row): z.ZodType<Record<string, unknown>> {
  const fields: z.ZodRawShape = { apiVersion };
  for (const name of pathParamsOf(row[1])) {
    fields[name] = pathField(name);
  }
  Object.assign(fields, shapeFields(row[3]));
  return z.object(fields).strict();
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

const VERBS: Readonly<Record<Shape, string>> = {
  r: "Reads",
  l: "Lists",
  h: "Reads the entity tag of",
  t: "Reads the text body of",
  d: "Deletes",
  z: "Deletes",
  p: "Updates",
  q: "Writes the policy of",
  v: "Writes",
  w: "Writes",
  y: "Writes",
  e: "Exports",
};

function describe(row: Row): string {
  const [method, path, operationId, shape] = row;
  return `${VERBS[shape]} ${operationId} (${method} ${path}).`;
}

function makeTool(client: OrchidClient, row: Row): McpTool {
  const [method, path, operationId, shape] = row;
  const inputSchema = schemaFor(row);
  return {
    name: snake(operationId),
    description: describe(row),
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const operation = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[
        camel(operationId)
      ];
      if (!operation) {
        return errorResult(new Error(`No SDK operation for ${operationId}`));
      }
      try {
        return textResult(await operation.apply(client, argsFor(shape, parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((row) => makeTool(client, row));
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

const defaultClient = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(defaultClient);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);
