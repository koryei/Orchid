import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetCollection,
  type ApiVersionSetContract,
  type ClientOptions,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API Version Set service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimversionsets-2018-01-01-swagger";
const SERVER_VERSION = "2018-01-01";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets";
const ITEM_PATH = `${COLLECTION_PATH}/{versionSetId}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group that owns the API Management service");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("API Management service name");
const versionSetId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:^\w+$)|(?:^\w[\w-]+\w$)/)
  .describe("API Version Set identifier, unique inside the service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version query value, defaults to 2018-01-01");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional request");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
  apiVersion,
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter expression over the version set fields"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const itemSchema = z
  .object({
    ...scopeShape,
    versionSetId,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    versionSetId,
    ifMatch,
  })
  .strict();

const versioningScheme = z.enum(["Segment", "Query", "Header"]);

const updateBody = z
  .object({
    properties: z
      .object({
        description: z.string().optional(),
        versionHeaderName: z.string().min(1).max(100).optional(),
        versionQueryName: z.string().min(1).max(100).optional(),
        displayName: z.string().min(1).max(100).optional(),
        versioningScheme: versioningScheme.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createBody = z
  .object({
    properties: z
      .object({
        description: z.string().optional(),
        versionHeaderName: z.string().min(1).max(100).optional(),
        versionQueryName: z.string().min(1).max(100).optional(),
        displayName: z.string().min(1).max(100),
        versioningScheme: versioningScheme,
      })
      .strict()
      .optional(),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    versionSetId,
    ifMatch,
    body: updateBody,
  })
  .strict();

const createSchema = z
  .object({
    ...scopeShape,
    versionSetId,
    ifMatch: ifMatch.optional(),
    body: createBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

function tool<Schema extends z.ZodTypeAny>(spec: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  run: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
      }
      try {
        return textResult(await spec.run(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "list_api_version_sets",
      description:
        "List the API Version Sets of an API Management service instance, optionally filtered and paged (GET /api-version-sets).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      run: (input): Promise<ApiVersionSetCollection> => client.listByService(input),
    }),
    tool({
      name: "delete_api_version_set",
      description:
        "Delete a specific API Version Set, guarded by an If-Match ETag header (DELETE /api-version-sets/{versionSetId}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: deleteSchema,
      run: async (input): Promise<unknown> => {
        await client.delete(input);
        return { deleted: true };
      },
    }),
    tool({
      name: "get_api_version_set",
      description: "Get the details of an API Version Set by identifier (GET /api-version-sets/{versionSetId}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: itemSchema,
      run: (input): Promise<ApiVersionSetContract> => client.get(input),
    }),
    tool({
      name: "get_api_version_set_entity_tag",
      description:
        "Get the entity state (ETag) of an API Version Set without its body (HEAD /api-version-sets/{versionSetId}).",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: itemSchema,
      run: (input): Promise<unknown> => client.getEntityTag(input),
    }),
    tool({
      name: "update_api_version_set",
      description:
        "Update the details of an API Version Set, guarded by an If-Match ETag header (PATCH /api-version-sets/{versionSetId}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      run: async (input): Promise<unknown> => {
        await client.update(input);
        return { updated: true };
      },
    }),
    tool({
      name: "create_or_update_api_version_set",
      description:
        "Create a new API Version Set or replace an existing one, optionally conditional on an ETag (PUT /api-version-sets/{versionSetId}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createSchema,
      run: (input): Promise<ApiVersionSetContract> => client.createOrUpdate(input),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const match = tools.find((entry) => entry.name === name);
      if (!match) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return match.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
