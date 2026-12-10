import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Apideck Connector API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-connector-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const filterSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

const pagingSchema = {
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
};

const idSchema = z.object({
  id: z.string().min(1).describe("ID of the record you are acting upon"),
});

const idResourceSchema = z.object({
  id: z.string().min(1).describe("ID of the record you are acting upon"),
  resourceId: z.string().min(1).describe("ID of the resource you are acting upon"),
});

const apisAllSchema = z
  .object({
    ...pagingSchema,
    filter: filterSchema.optional().describe("Apply filters, e.g. { status: 'beta' }"),
  })
  .strict();

const connectorsAllSchema = z
  .object({
    ...pagingSchema,
    filter: filterSchema.optional().describe("Apply filters, e.g. { unified_api: 'crm' }"),
  })
  .strict();

const apisOneSchema = idSchema.strict();
const apiResourcesOneSchema = idResourceSchema.strict();
const apiResourceCoverageOneSchema = idResourceSchema.strict();

const connectorsOneSchema = idSchema.strict();

const connectorDocsOneSchema = z
  .object({
    id: z.string().min(1).describe("ID of the connector"),
    docId: z
      .string()
      .min(1)
      .describe("ID of the doc, e.g. application_owner+oauth_credentials"),
  })
  .strict();

const connectorResourcesOneSchema = z
  .object({
    id: z.string().min(1).describe("ID of the connector"),
    resourceId: z.string().min(1).describe("ID of the connector resource"),
    unifiedApi: z
      .string()
      .min(1)
      .optional()
      .describe("Unified API to scope the resource lookup to"),
  })
  .strict();

const connectorResourceApiSchema = z
  .object({
    id: z.string().min(1).describe("ID of the connector"),
    resourceId: z.string().min(1).describe("ID of the connector resource"),
    apiId: z.string().min(1).describe("ID of the Unified API"),
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "apis_all",
      description: "List the Apideck APIs available to your application (GET /connector/apis).",
      method: "GET",
      path: "/connector/apis",
      operationId: "apisAll",
      inputSchema: apisAllSchema,
      handler: (input) =>
        run(apisAllSchema, input, async (parsed) =>
          client.apisAll({ cursor: parsed.cursor, limit: parsed.limit, filter: parsed.filter })
        ),
    },
    {
      name: "apis_one",
      description: "Get a single Apideck API by id (GET /connector/apis/{id}).",
      method: "GET",
      path: "/connector/apis/{id}",
      operationId: "apisOne",
      inputSchema: apisOneSchema,
      handler: (input) => run(apisOneSchema, input, async (parsed) => client.apisOne({ id: parsed.id })),
    },
    {
      name: "api_resources_one",
      description:
        "Get one resource exposed by an Apideck API (GET /connector/apis/{id}/resources/{resource_id}).",
      method: "GET",
      path: "/connector/apis/{id}/resources/{resource_id}",
      operationId: "apiResourcesOne",
      inputSchema: apiResourcesOneSchema,
      handler: (input) =>
        run(apiResourcesOneSchema, input, async (parsed) =>
          client.apiResourcesOne({ id: parsed.id, resourceId: parsed.resourceId })
        ),
    },
    {
      name: "api_resource_coverage_one",
      description:
        "Get the mapping coverage of an API resource (GET /connector/apis/{id}/resources/{resource_id}/coverage).",
      method: "GET",
      path: "/connector/apis/{id}/resources/{resource_id}/coverage",
      operationId: "apiResourceCoverageOne",
      inputSchema: apiResourceCoverageOneSchema,
      handler: (input) =>
        run(apiResourceCoverageOneSchema, input, async (parsed) =>
          client.apiResourceCoverageOne({ id: parsed.id, resourceId: parsed.resourceId })
        ),
    },
    {
      name: "connectors_all",
      description: "List the connectors available to your application (GET /connector/connectors).",
      method: "GET",
      path: "/connector/connectors",
      operationId: "connectorsAll",
      inputSchema: connectorsAllSchema,
      handler: (input) =>
        run(connectorsAllSchema, input, async (parsed) =>
          client.connectorsAll({ cursor: parsed.cursor, limit: parsed.limit, filter: parsed.filter })
        ),
    },
    {
      name: "connectors_one",
      description: "Get a single connector by id (GET /connector/connectors/{id}).",
      method: "GET",
      path: "/connector/connectors/{id}",
      operationId: "connectorsOne",
      inputSchema: connectorsOneSchema,
      handler: (input) =>
        run(connectorsOneSchema, input, async (parsed) => client.connectorsOne({ id: parsed.id })),
    },
    {
      name: "connector_docs_one",
      description:
        "Fetch the markdown documentation of a connector (GET /connector/connectors/{id}/docs/{doc_id}).",
      method: "GET",
      path: "/connector/connectors/{id}/docs/{doc_id}",
      operationId: "connectorDocsOne",
      inputSchema: connectorDocsOneSchema,
      handler: (input) =>
        run(connectorDocsOneSchema, input, async (parsed) =>
          client.connectorDocsOne({ id: parsed.id, docId: parsed.docId })
        ),
    },
    {
      name: "connector_resources_one",
      description:
        "Get one resource of a connector (GET /connector/connectors/{id}/resources/{resource_id}).",
      method: "GET",
      path: "/connector/connectors/{id}/resources/{resource_id}",
      operationId: "connectorResourcesOne",
      inputSchema: connectorResourcesOneSchema,
      handler: (input) =>
        run(connectorResourcesOneSchema, input, async (parsed) =>
          client.connectorResourcesOne({
            id: parsed.id,
            resourceId: parsed.resourceId,
            unifiedApi: parsed.unifiedApi,
          })
        ),
    },
    {
      name: "connector_resources_example",
      description:
        "Get an example response for a connector resource (GET /connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/example).",
      method: "GET",
      path: "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/example",
      operationId: "connectorResourcesExample",
      inputSchema: connectorResourceApiSchema,
      handler: (input) =>
        run(connectorResourceApiSchema, input, async (parsed) =>
          client.connectorResourcesExample({
            id: parsed.id,
            resourceId: parsed.resourceId,
            apiId: parsed.apiId,
          })
        ),
    },
    {
      name: "connector_resources_schema",
      description:
        "Get the JSON schema of a connector resource (GET /connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/schema).",
      method: "GET",
      path: "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/schema",
      operationId: "connectorResourcesSchema",
      inputSchema: connectorResourceApiSchema,
      handler: (input) =>
        run(connectorResourceApiSchema, input, async (parsed) =>
          client.connectorResourcesSchema({
            id: parsed.id,
            resourceId: parsed.resourceId,
            apiId: parsed.apiId,
          })
        ),
    },
  ];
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
