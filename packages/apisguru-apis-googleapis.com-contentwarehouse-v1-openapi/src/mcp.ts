import { z } from "zod";
import { ApiError, ContentWarehouseClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Document AI Warehouse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-contentwarehouse-v1-openapi";
const SERVER_VERSION = "v1";

/** Google resource name such as `projects/123/locations/us/documents/doc-1`. */
const resourceName = z
  .string()
  .min(1)
  .max(4096)
  .regex(
    /^[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*$/,
    "resource name must be slash-separated segments like projects/123/locations/us"
  )
  .describe("Google resource name, for example projects/123/locations/us");

/** Standard Google API system query parameters, bound to all operations. */
const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector of the fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key of the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z.string().min(1).max(40).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, for example raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, for example media"),
};

/** Pagination query parameters used by list operations. */
const pageShape = {
  pageSize: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .optional()
    .describe("Maximum number of resources to return (at most 1000)"),
  pageToken: z.string().min(1).optional().describe("Token of the page to retrieve"),
};

/** Optional JSON request body of an operation. */
const bodyField = {
  body: z
    .record(z.string(), z.unknown())
    .optional()
    .describe("JSON request body matching the OpenAPI request schema of the operation"),
};

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

const locationOnly = z.object({ location: resourceName, ...commonShape }).strict();
const nameOnly = z.object({ name: resourceName, ...commonShape }).strict();
const nameWithBody = z.object({ name: resourceName, ...bodyField, ...commonShape }).strict();
const parentOnly = z.object({ parent: resourceName, ...commonShape }).strict();
const parentPaged = z.object({ parent: resourceName, ...pageShape, ...commonShape }).strict();
const parentWithBody = z.object({ parent: resourceName, ...bodyField, ...commonShape }).strict();
const resourceWithBody = z.object({ resource: resourceName, ...bodyField, ...commonShape }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContentWarehouseClient): readonly McpTool[] {
  return [
    {
      name: "get_project_status",
      description:
        "Read the status of a Document AI Warehouse project location, for example whether it is initialized (GET /v1/{location}:getStatus).",
      method: "GET",
      path: "/v1/{location}:getStatus",
      operationId: "contentwarehouse.projects.locations.getStatus",
      inputSchema: locationOnly,
      handler: (input) => run(locationOnly, input, (parsed) => client.getProjectStatus(parsed.location, parsed)),
    },
    {
      name: "initialize_project",
      description:
        "Provision the warehouse resources of a tenant project at a location; the call returns a long running operation that can be polled (POST /v1/{location}:initialize).",
      method: "POST",
      path: "/v1/{location}:initialize",
      operationId: "contentwarehouse.projects.locations.initialize",
      inputSchema: z.object({ location: resourceName, ...bodyField, ...commonShape }).strict(),
      handler: (input) =>
        run(
          z.object({ location: resourceName, ...bodyField, ...commonShape }).strict(),
          input,
          (parsed) => client.initializeProject(parsed.location, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "delete_synonym_set",
      description:
        "Delete the synonym set stored for one context; fails with NOT_FOUND when the set does not exist (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "contentwarehouse.projects.locations.synonymSets.delete",
      inputSchema: nameOnly,
      handler: (input) => run(nameOnly, input, (parsed) => client.deleteSynonymSet(parsed.name, parsed)),
    },
    {
      name: "get_synonym_set",
      description:
        "Read the synonym set stored for one context, for example projects/123/locations/us/synonymSets/42 (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "contentwarehouse.projects.locations.synonymSets.get",
      inputSchema: nameOnly,
      handler: (input) => run(nameOnly, input, (parsed) => client.getSynonymSet(parsed.name, parsed)),
    },
    {
      name: "update_synonym_set",
      description:
        "Replace the synonym set of a context with new synonyms; fails with NOT_FOUND when the set does not exist (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "contentwarehouse.projects.locations.synonymSets.patch",
      inputSchema: nameWithBody,
      handler: (input) =>
        run(nameWithBody, input, (parsed) => client.updateSynonymSet(parsed.name, parsed.body ?? {}, parsed)),
    },
    {
      name: "delete_document_by_reference_id",
      description:
        "Delete a document addressed through its reference id; fails with NOT_FOUND when it does not exist (POST /v1/{name}:delete).",
      method: "POST",
      path: "/v1/{name}:delete",
      operationId: "contentwarehouse.projects.locations.documents.referenceId.delete",
      inputSchema: nameWithBody,
      handler: (input) =>
        run(nameWithBody, input, (parsed) =>
          client.deleteDocumentByReferenceId(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "get_document_by_reference_id",
      description:
        "Read a document addressed through its reference id; fails with NOT_FOUND when it does not exist (POST /v1/{name}:get).",
      method: "POST",
      path: "/v1/{name}:get",
      operationId: "contentwarehouse.projects.locations.documents.referenceId.get",
      inputSchema: nameWithBody,
      handler: (input) =>
        run(nameWithBody, input, (parsed) =>
          client.getDocumentByReferenceId(parsed.name, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "lock_document",
      description:
        "Lock a document so other users cannot update it while the lock is held (POST /v1/{name}:lock).",
      method: "POST",
      path: "/v1/{name}:lock",
      operationId: "contentwarehouse.projects.locations.documents.lock",
      inputSchema: nameWithBody,
      handler: (input) =>
        run(nameWithBody, input, (parsed) => client.lockDocument(parsed.name, parsed.body ?? {}, parsed)),
    },
    {
      name: "run_pipeline",
      description:
        "Run a predefined Document AI Warehouse pipeline on a location; the call returns a long running operation (POST /v1/{name}:runPipeline).",
      method: "POST",
      path: "/v1/{name}:runPipeline",
      operationId: "contentwarehouse.projects.locations.runPipeline",
      inputSchema: nameWithBody,
      handler: (input) =>
        run(nameWithBody, input, (parsed) => client.runPipeline(parsed.name, parsed.body ?? {}, parsed)),
    },
    {
      name: "create_document_link",
      description:
        "Create a link between a source document and a target document (POST /v1/{parent}/documentLinks).",
      method: "POST",
      path: "/v1/{parent}/documentLinks",
      operationId: "contentwarehouse.projects.locations.documents.documentLinks.create",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) =>
          client.createDocumentLink(parsed.parent, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "list_document_schemas",
      description:
        "List the document schemas defined in a location, page by page (GET /v1/{parent}/documentSchemas).",
      method: "GET",
      path: "/v1/{parent}/documentSchemas",
      operationId: "contentwarehouse.projects.locations.documentSchemas.list",
      inputSchema: parentPaged,
      handler: (input) => run(parentPaged, input, (parsed) => client.listDocumentSchemas(parsed.parent, parsed)),
    },
    {
      name: "create_document_schema",
      description:
        "Create a document schema that describes the properties of documents in a location (POST /v1/{parent}/documentSchemas).",
      method: "POST",
      path: "/v1/{parent}/documentSchemas",
      operationId: "contentwarehouse.projects.locations.documentSchemas.create",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) =>
          client.createDocumentSchema(parsed.parent, parsed.body ?? {}, parsed)
        ),
    },
    {
      name: "create_document",
      description:
        "Create a document in a location, optionally running the ingestion pipeline (POST /v1/{parent}/documents).",
      method: "POST",
      path: "/v1/{parent}/documents",
      operationId: "contentwarehouse.projects.locations.documents.create",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.createDocument(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "search_documents",
      description:
        "Search documents of a location with a SearchDocumentsRequest, returning only the documents the caller may read (POST /v1/{parent}/documents:search).",
      method: "POST",
      path: "/v1/{parent}/documents:search",
      operationId: "contentwarehouse.projects.locations.documents.search",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.searchDocuments(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "list_linked_sources",
      description:
        "List all source document links pointing at a document (POST /v1/{parent}/linkedSources).",
      method: "POST",
      path: "/v1/{parent}/linkedSources",
      operationId: "contentwarehouse.projects.locations.documents.linkedSources",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.listLinkedSources(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "list_linked_targets",
      description:
        "List all target document links starting from a document (POST /v1/{parent}/linkedTargets).",
      method: "POST",
      path: "/v1/{parent}/linkedTargets",
      operationId: "contentwarehouse.projects.locations.documents.linkedTargets",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.listLinkedTargets(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "list_rule_sets",
      description: "List the rule sets of a location, page by page (GET /v1/{parent}/ruleSets).",
      method: "GET",
      path: "/v1/{parent}/ruleSets",
      operationId: "contentwarehouse.projects.locations.ruleSets.list",
      inputSchema: parentPaged,
      handler: (input) => run(parentPaged, input, (parsed) => client.listRuleSets(parsed.parent, parsed)),
    },
    {
      name: "create_rule_set",
      description:
        "Create a rule set that drives document actions such as auto-ingestion (POST /v1/{parent}/ruleSets).",
      method: "POST",
      path: "/v1/{parent}/ruleSets",
      operationId: "contentwarehouse.projects.locations.ruleSets.create",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.createRuleSet(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "list_synonym_sets",
      description:
        "List every synonym set of a location, across all contexts, page by page (GET /v1/{parent}/synonymSets).",
      method: "GET",
      path: "/v1/{parent}/synonymSets",
      operationId: "contentwarehouse.projects.locations.synonymSets.list",
      inputSchema: parentPaged,
      handler: (input) => run(parentPaged, input, (parsed) => client.listSynonymSets(parsed.parent, parsed)),
    },
    {
      name: "create_synonym_set",
      description:
        "Create a synonym set for a single context; fails with ALREADY_EXISTS when the context already has one (POST /v1/{parent}/synonymSets).",
      method: "POST",
      path: "/v1/{parent}/synonymSets",
      operationId: "contentwarehouse.projects.locations.synonymSets.create",
      inputSchema: parentWithBody,
      handler: (input) =>
        run(parentWithBody, input, (parsed) => client.createSynonymSet(parsed.parent, parsed.body ?? {}, parsed)),
    },
    {
      name: "fetch_acl",
      description:
        "Read the access control policy of a document, collection or project resource (POST /v1/{resource}:fetchAcl).",
      method: "POST",
      path: "/v1/{resource}:fetchAcl",
      operationId: "contentwarehouse.projects.locations.documents.fetchAcl",
      inputSchema: resourceWithBody,
      handler: (input) =>
        run(resourceWithBody, input, (parsed) => client.fetchAcl(parsed.resource, parsed.body ?? {}, parsed)),
    },
    {
      name: "set_acl",
      description:
        "Replace the access control policy of a document, collection or project resource (POST /v1/{resource}:setAcl).",
      method: "POST",
      path: "/v1/{resource}:setAcl",
      operationId: "contentwarehouse.projects.locations.documents.setAcl",
      inputSchema: resourceWithBody,
      handler: (input) =>
        run(resourceWithBody, input, (parsed) => client.setAcl(parsed.resource, parsed.body ?? {}, parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContentWarehouseClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContentWarehouseClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContentWarehouseClient());
