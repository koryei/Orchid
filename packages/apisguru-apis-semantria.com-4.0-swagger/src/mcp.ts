import { z } from "zod";
import { ApiError, SemantriaClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Semantria API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-semantria.com-4.0-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_DEPTH = 16;
const MAX_RECORD_BYTES = 65_536;
const MAX_ITEMS = 1_000;
const MAX_IDENTIFIER = 128;
const MAX_TEXT = 200_000;
const MAX_TAG = 50;
const MAX_ERROR_CHARS = 500;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@+-]*$/;
const UNSAFE_TEXT = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;
const CREDENTIAL_PARAM = /([?&](?:key|secret)=)[^&\s"']+/gi;

/** Iterative depth probe so hostile deep-nesting payloads cannot overflow the stack. */
function depthWithin(value: unknown, limit: number): boolean {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const current = entry.value;
    if (current !== null && typeof current === "object") {
      if (entry.depth >= limit) {
        return false;
      }
      const children: readonly unknown[] = Array.isArray(current)
        ? current
        : Object.values(current as Record<string, unknown>);
      for (const child of children) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
  return true;
}

/** Bounded serialization probe rejecting oversized payloads. */
function sizeWithin(value: unknown, limit: number): boolean {
  try {
    const serialized = JSON.stringify(value);
    return typeof serialized === "string" && serialized.length <= limit;
  } catch {
    return false;
  }
}

/** Iterative scan for prototype-polluting keys anywhere in the raw input. */
function findDangerousKey(value: unknown): string | null {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.keys(current)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return key;
      }
      stack.push((current as Record<string, unknown>)[key]);
    }
  }
  return null;
}

/** Strip credential-shaped substrings and bound the length of error text. */
function redact(message: string): string {
  const cleaned = message.replace(CREDENTIAL_PARAM, "$1[REDACTED]");
  return cleaned.length > MAX_ERROR_CHARS ? `${cleaned.slice(0, MAX_ERROR_CHARS)}[truncated]` : cleaned;
}

function safeText(min: number, max: number): z.ZodType<string> {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !UNSAFE_TEXT.test(value), { message: "Control characters are not allowed" });
}

const identifier = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(IDENTIFIER, "Identifier must be alphanumeric with . _ : @ + - only");

const contentType = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response content type path parameter, json or xml. Defaults to json.");

const configId = identifier.optional().describe("Identifier of the configuration the resource is linked to.");

const record = z
  .record(z.unknown())
  .refine((value) => depthWithin(value, MAX_DEPTH), { message: "Nesting depth limit exceeded" })
  .refine((value) => sizeWithin(value, MAX_RECORD_BYTES), { message: "Payload size limit exceeded" });

const idList = z
  .array(identifier)
  .min(1)
  .max(MAX_ITEMS)
  .describe("Identifiers of the records to remove.");

const objectList = z.array(record).min(1).max(MAX_ITEMS).describe("Records to write on the Semantria side.");

const typeOnly = z.object({ contentType }).strict();
const scoped = z.object({ configId, contentType }).strict();

const typeWithIds = z.object({ contentType, items: idList }).strict();
const typeWithObjects = z.object({ contentType, items: objectList }).strict();
const scopedWithIds = z.object({ configId, contentType, items: idList }).strict();
const scopedWithObjects = z.object({ configId, contentType, items: objectList }).strict();

const documentBody = z
  .object({
    id: identifier.describe("Unique document identifier, up to 32 symbols."),
    text: safeText(1, MAX_TEXT).describe("Document text to analyze."),
    tag: safeText(0, MAX_TAG).optional().describe("Marker of up to 50 characters."),
    job_id: identifier.optional().describe("Job marker used for later retrieval ordering."),
  })
  .strict();

const collectionBody = z
  .object({
    id: identifier.describe("Unique collection identifier, up to 32 symbols."),
    documents: z
      .array(safeText(1, MAX_TEXT))
      .min(1)
      .max(MAX_ITEMS)
      .describe("Document texts analyzed in common context."),
    tag: safeText(0, MAX_TAG).optional().describe("Marker of up to 50 characters."),
    job_id: identifier.optional().describe("Job marker used for later retrieval ordering."),
  })
  .strict();

const documentQueued = z
  .object({
    configId,
    contentType,
    document: z
      .union([documentBody, z.array(documentBody).min(1).max(MAX_ITEMS)])
      .describe("Document or list of documents to queue."),
  })
  .strict();

const collectionQueued = z
  .object({
    configId,
    contentType,
    collection: z
      .union([collectionBody, z.array(collectionBody).min(1).max(MAX_ITEMS)])
      .describe("Collection or list of collections to queue."),
  })
  .strict();

const documentBatch = z
  .object({
    configId,
    contentType,
    documents: z.array(documentBody).min(1).max(MAX_ITEMS).describe("Batch of documents to queue."),
  })
  .strict();

const documentId = z
  .object({
    configId,
    contentType,
    documentId: identifier.describe("Unique document identifier."),
  })
  .strict();

const collectionId = z
  .object({
    configId,
    contentType,
    collectionId: identifier.describe("Unique collection identifier."),
  })
  .strict();

const statisticParams = z
  .object({
    configId,
    contentType,
    interval: z
      .enum(["hour", "day", "week", "month", "year"])
      .optional()
      .describe("Statistics timeframe interval."),
  })
  .strict();

const featureParams = z
  .object({
    contentType,
    language: z
      .string()
      .min(1)
      .max(MAX_IDENTIFIER)
      .regex(/^[A-Za-z][A-Za-z -]*$/, "Language must be a plain language name")
      .optional()
      .describe("Filter features by language."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: redact(text) }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const dangerous = findDangerousKey(input);
  if (dangerous !== null) {
    return errorResult(new Error(`Forbidden payload key: ${dangerous}`));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const detail = issue ? `${issue.path.join(".") || "input"}: ${issue.message}` : "invalid input";
    return errorResult(new Error(`Invalid input - ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SemantriaClient): readonly McpTool[] {
  return [
    makeTool(
      "delete_blacklist_items",
      "Remove blacklisted items by their values via DELETE /blacklist.{content_type}.",
      "DELETE",
      "/blacklist.{content_type}",
      "deleteBlacklistItems",
      scopedWithIds,
      async (p) => client.deleteBlacklistItems(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_blacklist",
      "Retrieve all blacklisted items via GET /blacklist.{content_type}.",
      "GET",
      "/blacklist.{content_type}",
      "getBlacklist",
      scoped,
      async (p) => client.getBlacklist({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_blacklist",
      "Add new unique blacklist items via POST /blacklist.{content_type}.",
      "POST",
      "/blacklist.{content_type}",
      "addBlacklist",
      scopedWithObjects,
      async (p) => client.addBlacklist(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_blacklist",
      "Update existing blacklist items by id via PUT /blacklist.{content_type}.",
      "PUT",
      "/blacklist.{content_type}",
      "updateBlacklist",
      scopedWithObjects,
      async (p) => client.updateBlacklist(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "delete_categories",
      "Remove user categories by id via DELETE /categories.{content_type}.",
      "DELETE",
      "/categories.{content_type}",
      "deleteCategories",
      scopedWithIds,
      async (p) => client.deleteCategories(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_categories",
      "Retrieve user categories via GET /categories.{content_type}.",
      "GET",
      "/categories.{content_type}",
      "getCategories",
      scoped,
      async (p) => client.getCategories({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_categories",
      "Add user categories via POST /categories.{content_type}.",
      "POST",
      "/categories.{content_type}",
      "addCategories",
      scopedWithObjects,
      async (p) => client.addCategories(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_categories",
      "Update user categories by id via PUT /categories.{content_type}.",
      "PUT",
      "/categories.{content_type}",
      "updateCategories",
      scopedWithObjects,
      async (p) => client.updateCategories(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "queue_collection",
      "Queue a collection of documents for context-aware analysis via POST /collection.{content_type}.",
      "POST",
      "/collection.{content_type}",
      "queueCollection",
      collectionQueued,
      async (p) => client.queueCollection(p.collection, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "retrieve_processed_collections",
      "Retrieve processed collection results via GET /collection/processed.{content_type}.",
      "GET",
      "/collection/processed.{content_type}",
      "retrieveProcessedCollections",
      scoped,
      async (p) => client.retrieveProcessedCollections({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "cancel_collection",
      "Cancel a queued collection analysis via DELETE /collection/{collection_id}.{content_type}.",
      "DELETE",
      "/collection/{collection_id}.{content_type}",
      "cancelCollection",
      collectionId,
      async (p) => client.cancelCollection(p.collectionId, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "receive_collection_analytic_data",
      "Retrieve a collection analysis or its queue status via GET /collection/{collection_id}.{content_type}.",
      "GET",
      "/collection/{collection_id}.{content_type}",
      "receiveCollectionAnalyticData",
      collectionId,
      async (p) =>
        client.receiveCollectionAnalyticData(p.collectionId, {
          configId: p.configId,
          contentType: p.contentType,
        })
    ),
    makeTool(
      "delete_configurations",
      "Remove user configurations by id via DELETE /configurations.{content_type}.",
      "DELETE",
      "/configurations.{content_type}",
      "deleteConfigurations",
      typeWithIds,
      async (p) => client.deleteConfigurations(p.items, { contentType: p.contentType })
    ),
    makeTool(
      "get_configurations",
      "Retrieve all user configurations via GET /configurations.{content_type}.",
      "GET",
      "/configurations.{content_type}",
      "getConfigurations",
      typeOnly,
      async (p) => client.getConfigurations({ contentType: p.contentType })
    ),
    makeTool(
      "add_configurations",
      "Create user configurations via POST /configurations.{content_type}.",
      "POST",
      "/configurations.{content_type}",
      "addConfigurations",
      typeWithObjects,
      async (p) => client.addConfigurations(p.items, { contentType: p.contentType })
    ),
    makeTool(
      "update_configurations",
      "Update user configurations by id via PUT /configurations.{content_type}.",
      "PUT",
      "/configurations.{content_type}",
      "updateConfigurations",
      typeWithObjects,
      async (p) => client.updateConfigurations(p.items, { contentType: p.contentType })
    ),
    makeTool(
      "queue_document",
      "Queue a document for analysis via POST /document.{content_type}.",
      "POST",
      "/document.{content_type}",
      "queueDocument",
      documentQueued,
      async (p) => client.queueDocument(p.document, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "queue_batch_of_documents",
      "Queue a batch of documents via POST /document/batch.{content_type}.",
      "POST",
      "/document/batch.{content_type}",
      "queueBatchOfDocuments",
      documentBatch,
      async (p) =>
        client.queueBatchOfDocuments(p.documents, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "retrieve_processed_documents",
      "Retrieve processed document results via GET /document/processed.{content_type}.",
      "GET",
      "/document/processed.{content_type}",
      "retrieveProcessedDocuments",
      scoped,
      async (p) => client.retrieveProcessedDocuments({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "cancel_document",
      "Cancel a queued document analysis via DELETE /document/{document_id}.{content_type}.",
      "DELETE",
      "/document/{document_id}.{content_type}",
      "cancelDocument",
      documentId,
      async (p) => client.cancelDocument(p.documentId, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "receive_document_analytic_data",
      "Retrieve a document analysis or its queue status via GET /document/{document_id}.{content_type}.",
      "GET",
      "/document/{document_id}.{content_type}",
      "receiveDocumentAnalyticData",
      documentId,
      async (p) =>
        client.receiveDocumentAnalyticData(p.documentId, {
          configId: p.configId,
          contentType: p.contentType,
        })
    ),
    makeTool(
      "delete_entities",
      "Remove user entities via DELETE /entities.{content_type}.",
      "DELETE",
      "/entities.{content_type}",
      "deleteEntities",
      typeOnly,
      async (p) => client.deleteEntities({ contentType: p.contentType })
    ),
    makeTool(
      "get_entities",
      "Retrieve user entities via GET /entities.{content_type}.",
      "GET",
      "/entities.{content_type}",
      "getEntities",
      scoped,
      async (p) => client.getEntities({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_entities",
      "Add user entities via POST /entities.{content_type}.",
      "POST",
      "/entities.{content_type}",
      "addEntities",
      scopedWithObjects,
      async (p) => client.addEntities(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_entities",
      "Update user entities by id via PUT /entities.{content_type}.",
      "PUT",
      "/entities.{content_type}",
      "updateEntities",
      scopedWithObjects,
      async (p) => client.updateEntities(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_features",
      "List supported features per language via GET /features.{content_type}.",
      "GET",
      "/features.{content_type}",
      "getFeatures",
      featureParams,
      async (p) => client.getFeatures({ language: p.language, contentType: p.contentType })
    ),
    makeTool(
      "delete_phrases",
      "Remove sentiment-bearing phrases via DELETE /phrases.{content_type}.",
      "DELETE",
      "/phrases.{content_type}",
      "deletePhrases",
      scopedWithIds,
      async (p) => client.deletePhrases(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_phrases",
      "Retrieve sentiment-bearing phrases via GET /phrases.{content_type}.",
      "GET",
      "/phrases.{content_type}",
      "getPhrases",
      scoped,
      async (p) => client.getPhrases({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_phrases",
      "Add sentiment-bearing phrases via POST /phrases.{content_type}.",
      "POST",
      "/phrases.{content_type}",
      "addPhrases",
      scopedWithObjects,
      async (p) => client.addPhrases(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_phrases",
      "Update sentiment-bearing phrases by id via PUT /phrases.{content_type}.",
      "PUT",
      "/phrases.{content_type}",
      "updatePhrases",
      scopedWithObjects,
      async (p) => client.updatePhrases(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "delete_queries",
      "Remove queries by id via DELETE /queries.{content_type}.",
      "DELETE",
      "/queries.{content_type}",
      "deleteQueries",
      scopedWithIds,
      async (p) => client.deleteQueries(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_queries",
      "Retrieve queries via GET /queries.{content_type}.",
      "GET",
      "/queries.{content_type}",
      "getQueries",
      scoped,
      async (p) => client.getQueries({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_queries",
      "Add queries via POST /queries.{content_type}.",
      "POST",
      "/queries.{content_type}",
      "addQueries",
      scopedWithObjects,
      async (p) => client.addQueries(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_queries",
      "Update queries by id via PUT /queries.{content_type}.",
      "PUT",
      "/queries.{content_type}",
      "updateQueries",
      scopedWithObjects,
      async (p) => client.updateQueries(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_statistic",
      "Retrieve usage statistics for a timeframe via GET /statistics.{content_type}.",
      "GET",
      "/statistics.{content_type}",
      "getStatistic",
      statisticParams,
      async (p) =>
        client.getStatistic({ configId: p.configId, interval: p.interval, contentType: p.contentType })
    ),
    makeTool(
      "get_status",
      "Retrieve API status information via GET /status.{content_type}.",
      "GET",
      "/status.{content_type}",
      "getStatus",
      typeOnly,
      async (p) => client.getStatus({ contentType: p.contentType })
    ),
    makeTool(
      "get_subscription",
      "Retrieve subscription details via GET /subscription.{content_type}.",
      "GET",
      "/subscription.{content_type}",
      "getSubscription",
      typeOnly,
      async (p) => client.getSubscription({ contentType: p.contentType })
    ),
    makeTool(
      "delete_taxonomy",
      "Remove taxonomy nodes by id via DELETE /taxonomy.{content_type}.",
      "DELETE",
      "/taxonomy.{content_type}",
      "deleteTaxonomy",
      scopedWithIds,
      async (p) => client.deleteTaxonomy(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "get_taxonomy",
      "Retrieve taxonomy via GET /taxonomy.{content_type}.",
      "GET",
      "/taxonomy.{content_type}",
      "getTaxonomy",
      scoped,
      async (p) => client.getTaxonomy({ configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "add_taxonomy",
      "Add taxonomy nodes via POST /taxonomy.{content_type}.",
      "POST",
      "/taxonomy.{content_type}",
      "addTaxonomy",
      scopedWithObjects,
      async (p) => client.addTaxonomy(p.items, { configId: p.configId, contentType: p.contentType })
    ),
    makeTool(
      "update_taxonomy",
      "Update taxonomy nodes via PUT /taxonomy.{content_type}.",
      "PUT",
      "/taxonomy.{content_type}",
      "updateTaxonomy",
      scopedWithObjects,
      async (p) => client.updateTaxonomy(p.items, { configId: p.configId, contentType: p.contentType })
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SemantriaClient): McpServer {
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
        return { content: [{ type: "text", text: redact(`Unknown tool: ${name}`) }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SemantriaClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SemantriaClient());
