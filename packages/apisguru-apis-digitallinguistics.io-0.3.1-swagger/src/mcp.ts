import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DlxResource,
  type Language,
  type Lexeme,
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

/** Semantic MCP server exposing every operation of the DLx REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-digitallinguistics.io-0.3.1-swagger";
const SERVER_VERSION = "0.3.1";

const bodySchema = z.record(z.unknown()).describe("A DLx database resource as a JSON object");

const languageIDField = { languageID: z.string().min(1).describe("The ID of the Language to operate on") };
const lexemeIDField = { lexemeID: z.string().min(1).describe("The ID of the Lexeme to operate on") };

const listFields = {
  continuation: z.string().min(1).optional().describe("dlx-continuation token for the next page of results"),
  deleted: z.boolean().optional().describe("Set true to include resources marked for deletion"),
  ifModifiedSince: z.string().min(1).optional().describe("If-Modified-Since header value (a valid date string)"),
  maxItemCount: z.string().min(1).optional().describe("dlx-max-item-count header limiting page size"),
  public: z.union([z.string(), z.boolean()]).optional().describe("Set true to include all publicly-accessible resources"),
  languageID: z.string().min(1).optional().describe("Restrict Lexeme results to this Language ID"),
};

const getFields = {
  deleted: z.boolean().optional().describe("Set true to return a resource marked for deletion instead of a 410 error"),
  ifNoneMatch: z.string().min(1).optional().describe("If-None-Match header with the ETag of the cached copy"),
};

const ifMatchField = {
  ifMatch: z.string().min(1).optional().describe("If-Match header with the ETag of the version being changed"),
};

const listSchema = z.object(listFields).strict();
const listWithLanguageSchema = z.object({ ...listFields, ...languageIDField }).strict();
const getSchema = z.object(getFields).strict();
const getLanguageSchema = z.object({ ...getFields, ...languageIDField }).strict();
const getLexemeByLanguageSchema = z.object({ ...getFields, ...languageIDField, ...lexemeIDField }).strict();
const writeSchema = z.object({ body: bodySchema }).strict();
const writeLanguageSchema = z.object({ ...languageIDField, body: bodySchema, ...ifMatchField }).strict();
const writeLexemeByLanguageSchema = z
  .object({ ...languageIDField, ...lexemeIDField, body: bodySchema, ...ifMatchField })
  .strict();
const upsertLexemeSchema = z.object({ body: bodySchema, languageID: listFields.languageID, ...ifMatchField }).strict();

/** Schema accepting no input at all, for tools without parameters. */
export const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data) ?? "null";
  }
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

function defineTool<Schema extends z.ZodTypeAny, Out>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<Out>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "get_languages",
      description: "Retrieve all Languages the authenticated user or client has permission to access.",
      method: "GET",
      path: "/languages",
      operationId: "getLanguages",
      inputSchema: listSchema,
      execute: (p): Promise<Language[]> => client.getLanguages(p),
    }),
    defineTool({
      name: "add_language",
      description: "Add a new Language resource.",
      method: "POST",
      path: "/languages",
      operationId: "addLanguage",
      inputSchema: writeSchema,
      execute: (p): Promise<Language> => client.addLanguage(p.body as DlxResource),
    }),
    defineTool({
      name: "upsert_language",
      description: "Create a Language if it has no id yet, otherwise replace the entire existing Language.",
      method: "PUT",
      path: "/languages",
      operationId: "upsertLanguage",
      inputSchema: z.object({ body: bodySchema, ...ifMatchField }).strict(),
      execute: (p): Promise<Language> => client.upsertLanguage(p.body as DlxResource, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "get_language",
      description: "Retrieve a single Language by its ID.",
      method: "GET",
      path: "/languages/{languageID}",
      operationId: "getLanguage",
      inputSchema: getLanguageSchema,
      execute: (p): Promise<Language> => client.getLanguage(p.languageID, p),
    }),
    defineTool({
      name: "update_language",
      description: "Perform a partial update on the Language whose ID is given.",
      method: "PATCH",
      path: "/languages/{languageID}",
      operationId: "updateLanguage",
      inputSchema: writeLanguageSchema,
      execute: (p): Promise<Language> => client.updateLanguage(p.languageID, p.body as DlxResource, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "delete_language",
      description: "Delete a Language by ID.",
      method: "DELETE",
      path: "/languages/{languageID}",
      operationId: "deleteLanguage",
      inputSchema: z.object({ ...languageIDField, ...ifMatchField }).strict(),
      execute: (p): Promise<void> => client.deleteLanguage(p.languageID, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "get_lexemes_by_language",
      description: "Retrieve all Lexemes belonging to a Language.",
      method: "GET",
      path: "/languages/{languageID}/lexemes",
      operationId: "getLexemesByLanguage",
      inputSchema: listWithLanguageSchema,
      execute: (p): Promise<Lexeme[]> => client.getLexemesByLanguage(p.languageID, p),
    }),
    defineTool({
      name: "add_lexeme_by_language",
      description: "Add a new Lexeme to the given Language.",
      method: "POST",
      path: "/languages/{languageID}/lexemes",
      operationId: "addLexemeByLanguage",
      inputSchema: z.object({ ...languageIDField, body: bodySchema }).strict(),
      execute: (p): Promise<Lexeme> => client.addLexemeByLanguage(p.languageID, p.body as DlxResource),
    }),
    defineTool({
      name: "upsert_lexeme_by_language",
      description: "Upsert (add or replace) a Lexeme within the given Language.",
      method: "PUT",
      path: "/languages/{languageID}/lexemes",
      operationId: "upsertLexemeByLanguage",
      inputSchema: z.object({ ...languageIDField, body: bodySchema, ...ifMatchField }).strict(),
      execute: (p): Promise<Lexeme> =>
        client.upsertLexemeByLanguage(p.languageID, p.body as DlxResource, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "get_lexeme_by_language",
      description: "Retrieve a single Lexeme of a Language by ID.",
      method: "GET",
      path: "/languages/{languageID}/lexemes/{lexemeID}",
      operationId: "getLexemeByLanguage",
      inputSchema: getLexemeByLanguageSchema,
      execute: (p): Promise<Lexeme> => client.getLexemeByLanguage(p.languageID, p.lexemeID, p),
    }),
    defineTool({
      name: "update_lexeme_by_language",
      description: "Perform a partial update on a Lexeme of a Language.",
      method: "PATCH",
      path: "/languages/{languageID}/lexemes/{lexemeID}",
      operationId: "updateLexemeByLanguage",
      inputSchema: writeLexemeByLanguageSchema,
      execute: (p): Promise<Lexeme> =>
        client.updateLexemeByLanguage(p.languageID, p.lexemeID, p.body as DlxResource, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "delete_lexeme_by_language",
      description: "Delete a Lexeme of a Language by ID.",
      method: "DELETE",
      path: "/languages/{languageID}/lexemes/{lexemeID}",
      operationId: "deleteLexemeByLanguage",
      inputSchema: z.object({ ...languageIDField, ...lexemeIDField, ...ifMatchField }).strict(),
      execute: (p): Promise<void> =>
        client.deleteLexemeByLanguage(p.languageID, p.lexemeID, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "get_lexemes",
      description: "Retrieve all Lexemes the authenticated user has permission to access.",
      method: "GET",
      path: "/lexemes",
      operationId: "getLexemes",
      inputSchema: listSchema,
      execute: (p): Promise<Lexeme[]> => client.getLexemes(p),
    }),
    defineTool({
      name: "add_lexeme",
      description: "Add a new Lexeme; the languageID may be given as a query parameter or on the body.",
      method: "POST",
      path: "/lexemes",
      operationId: "addLexeme",
      inputSchema: z.object({ body: bodySchema, languageID: listFields.languageID }).strict(),
      execute: (p): Promise<Lexeme> => client.addLexeme(p.body as DlxResource, { languageID: p.languageID }),
    }),
    defineTool({
      name: "upsert_lexeme",
      description: "Upsert (add or replace) a Lexeme, optionally scoped to a Language.",
      method: "PUT",
      path: "/lexemes",
      operationId: "upsertLexeme",
      inputSchema: upsertLexemeSchema,
      execute: (p): Promise<Lexeme> =>
        client.upsertLexeme(p.body as DlxResource, { languageID: p.languageID, ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "get_lexeme",
      description: "Retrieve a single Lexeme by ID.",
      method: "GET",
      path: "/lexemes/{lexemeID}",
      operationId: "getLexeme",
      inputSchema: z.object({ ...getFields, ...lexemeIDField }).strict(),
      execute: (p): Promise<Lexeme> => client.getLexeme(p.lexemeID, p),
    }),
    defineTool({
      name: "update_lexeme",
      description: "Perform a partial update on a Lexeme.",
      method: "PATCH",
      path: "/lexemes/{lexemeID}",
      operationId: "updateLexeme",
      inputSchema: z.object({ ...lexemeIDField, body: bodySchema, ...ifMatchField }).strict(),
      execute: (p): Promise<Lexeme> => client.updateLexeme(p.lexemeID, p.body as DlxResource, { ifMatch: p.ifMatch }),
    }),
    defineTool({
      name: "delete_lexeme",
      description: "Delete a Lexeme by ID.",
      method: "DELETE",
      path: "/lexemes/{lexemeID}",
      operationId: "deleteLexeme",
      inputSchema: z.object({ ...lexemeIDField, ...ifMatchField }).strict(),
      execute: (p): Promise<void> => client.deleteLexeme(p.lexemeID, { ifMatch: p.ifMatch }),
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

export type { ClientOptions };
