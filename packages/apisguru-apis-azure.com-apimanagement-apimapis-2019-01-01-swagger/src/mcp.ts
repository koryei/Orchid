import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  type OperationId,
  type PathParamNames,
  type PathOf,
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

/** Catalogue entry returned by `listTools()`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the API Management "Apis" API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapis-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("API revision identifier, unique in the service instance (non-current revisions use ;rev=n)");

const diagnosticIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Diagnostic identifier, unique in the service instance");

const issueIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Issue identifier, unique in the service instance");

const attachmentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Attachment identifier, unique inside the issue");

const commentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Comment identifier, unique inside the issue");

const operationIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Operation identifier, unique inside the API");

const policyIdSchema = z.literal("policy").describe("The identifier of the Policy");

const tagIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier, unique in the service instance");

const releaseIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Release identifier, unique inside the API");

const schemaIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Schema identifier, unique inside the API");

const filterSchema = z.string().optional().describe("OData $filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");
const tagsSchema = z.string().optional().describe("Include tags in the response");
const expandApiVersionSetSchema = z.boolean().optional().describe("Include full ApiVersionSet resource in response");
const expandCommentsAttachmentsSchema = z.boolean().optional().describe("Expand the comment attachments");
const deleteRevisionsSchema = z.boolean().optional().describe("Delete all revisions of the API");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-01-01)");
const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, or * for an unconditional update");
const bodySchema = z.record(z.string(), z.unknown()).optional().describe("JSON request body");

/** Every input field an operation may accept, keyed by parameter name. */
const FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiId: apiIdSchema,
  diagnosticId: diagnosticIdSchema,
  issueId: issueIdSchema,
  attachmentId: attachmentIdSchema,
  commentId: commentIdSchema,
  operationId: operationIdSchema,
  policyId: policyIdSchema,
  tagId: tagIdSchema,
  releaseId: releaseIdSchema,
  schemaId: schemaIdSchema,
  filter: filterSchema,
  top: topSchema,
  skip: skipSchema,
  tags: tagsSchema,
  expandApiVersionSet: expandApiVersionSetSchema,
  expandCommentsAttachments: expandCommentsAttachmentsSchema,
  deleteRevisions: deleteRevisionsSchema,
  apiVersion: apiVersionSchema,
  ifMatch: ifMatchSchema,
  body: bodySchema,
};

/** Last segment of a path template, without the braces of a placeholder. */
function lastSegment(path: string): string {
  const segment = path.slice(path.lastIndexOf("/") + 1);
  return segment.replace(/[{}]/g, "");
}

/**
 * Field names accepted by one operation, derived from its path template:
 * every `{placeholder}` plus the query, header and body extras documented by the API.
 */
function schemaKeysFor(path: string): string[] {
  const keys: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      keys.push(name);
    }
  }
  const tail = lastSegment(path);
  const isEntity = path.endsWith(`/{${tail}}`) && !["subscriptionId", "resourceGroupName", "serviceName"].includes(tail);
  if (!isEntity) {
    keys.push("filter", "top", "skip");
    if (path.endsWith("/apis") || path.endsWith("/operationsByTags")) {
      keys.push("tags");
    }
    if (path.endsWith("/apis")) {
      keys.push("expandApiVersionSet");
    }
    if (path.endsWith("/issues")) {
      keys.push("expandCommentsAttachments");
    }
  } else {
    keys.push("ifMatch", "body");
    if (path.endsWith("/apis/{apiId}")) {
      keys.push("deleteRevisions", "expandApiVersionSet");
    }
  }
  keys.push("apiVersion");
  return keys;
}

function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of schemaKeysFor(path)) {
    const schema = FIELDS[key];
    if (schema !== undefined && shape[key] === undefined) {
      shape[key] = schema;
    }
  }
  return z.object(shape).strict();
}

/** Zod input schemas for every operation, keyed by `operationId`. */
export const MCP_INPUT_SCHEMAS: Readonly<Record<OperationId, z.ZodTypeAny>> = Object.fromEntries(
  (Object.keys(OPERATIONS) as OperationId[]).map((id) => [id, buildInputSchema(OPERATIONS[id].path)])
) as Readonly<Record<OperationId, z.ZodTypeAny>>;

/** Input field names of one operation. */
export type InputFieldsFor<Id extends OperationId> = PathParamNames<PathOf<Id>> | "apiVersion";

/** Zod input schema of one operation. */
export type InputSchemaFor<Id extends OperationId> = z.ZodObject<{ [K in InputFieldsFor<Id>]: z.ZodTypeAny }, "strict">;

/** Human readable summary of an `operationId` such as `Api_Get` → `Api Get`. */
function describeOperation(operationId: string, method: string, path: string): string {
  const readable = operationId.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return `${readable} (${method} ${path}).`;
}

/** MCP tool name of an operation, e.g. `Api_Get` → `api_get`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool bound to an operation of the SDK client. */
function createTool(client: OrchidClient, id: OperationId): McpTool {
  const operation = OPERATIONS[id];
  const inputSchema = MCP_INPUT_SCHEMAS[id];
  return {
    name: toolName(id),
    description: describeOperation(id, operation.method, operation.path),
    method: operation.method,
    path: operation.path,
    operationId: id,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const match of operation.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1];
        const value = name === undefined ? undefined : values[name];
        if (typeof value === "string") {
          pathParams[name as string] = value;
        }
      }
      const query: Record<string, string> = {};
      if (typeof values["filter"] === "string") {
        query["$filter"] = values["filter"];
      }
      if (typeof values["top"] === "number") {
        query["$top"] = String(values["top"]);
      }
      if (typeof values["skip"] === "number") {
        query["$skip"] = String(values["skip"]);
      }
      if (typeof values["tags"] === "string") {
        query["tags"] = values["tags"];
      }
      if (typeof values["expandApiVersionSet"] === "boolean") {
        query["expandApiVersionSet"] = String(values["expandApiVersionSet"]);
      }
      if (typeof values["expandCommentsAttachments"] === "boolean") {
        query["expandCommentsAttachments"] = String(values["expandCommentsAttachments"]);
      }
      if (typeof values["deleteRevisions"] === "boolean") {
        query["deleteRevisions"] = String(values["deleteRevisions"]);
      }
      const headers: Record<string, string> = {};
      if (typeof values["ifMatch"] === "string") {
        headers["If-Match"] = values["ifMatch"];
      }
      try {
        const data = await client.invoke(id, { ...pathParams, ...query } as never, {
          apiVersion: typeof values["apiVersion"] === "string" ? values["apiVersion"] : undefined,
          body: values["body"],
          headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return (Object.keys(OPERATIONS) as OperationId[]).map((id) => createTool(client, id));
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
      if (tool === undefined) {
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
