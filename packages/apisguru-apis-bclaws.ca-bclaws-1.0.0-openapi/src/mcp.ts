import { z } from "zod";
import {
  ASPECT_IDS,
  ApiError,
  BcLawsClient,
  type AspectId,
  type JsonValue,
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

/** Summary of a tool as reported by `tools/list`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the BC Laws API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const aspectSchema = z
  .enum(ASPECT_IDS)
  .describe("Aspect (content group) identifier of the BC Laws library");

const civixIndexIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Index identification code, e.g. statreg");

const civixDocumentIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Document identification code for an index or directory, e.g. 01009_01");

const searchStringSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("Text to search for within the document");

const aspectContentInputSchema = z.object({ aspectId: aspectSchema }).strict();

const aspectDocumentInputSchema = z
  .object({ aspectId: aspectSchema, civixDocumentId: civixDocumentIdSchema })
  .strict();

const documentInputSchema = z
  .object({
    aspectId: aspectSchema,
    civixIndexId: civixIndexIdSchema,
    civixDocumentId: civixDocumentIdSchema,
  })
  .strict();

const documentSearchInputSchema = z
  .object({
    aspectId: aspectSchema,
    civixIndexId: civixIndexIdSchema,
    civixDocumentId: civixDocumentIdSchema,
    searchString: searchStringSchema,
  })
  .strict();

const fullSearchInputSchema = z
  .object({
    aspectId: aspectSchema,
    q: z.string().min(1).max(500).describe("query term"),
    s: z.string().min(0).describe("first hit (start index)"),
    e: z.number().int().min(0).describe("last hit (end index)"),
    nFrag: z.number().int().min(0).max(10).describe("number of fragment snippets to return (< 10)"),
    lFrag: z.number().int().min(1).max(200).describe("length of fragment snippets (< 200)"),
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
export function createMcpTools(client: BcLawsClient): readonly McpTool[] {
  return [
    {
      name: "list_aspect_content",
      description:
        "Describe the documents and directories available within a specific aspect (content group) of the BC Laws library (GET /content/{aspectId}).",
      method: "GET",
      path: "/content/{aspectId}",
      operationId: "listAspectContent",
      inputSchema: aspectContentInputSchema,
      handler: (input) =>
        run(aspectContentInputSchema, input, async (parsed): Promise<JsonValue> =>
          client.listAspectContent(parsed.aspectId)
        ),
    },
    {
      name: "get_aspect_document",
      description:
        "List the metadata available for a specified index or directory of an aspect in the BC Laws legislative repository (GET /content/{aspectId}/{civixDocumentId}).",
      method: "GET",
      path: "/content/{aspectId}/{civixDocumentId}",
      operationId: "getAspectDocument",
      inputSchema: aspectDocumentInputSchema,
      handler: (input) =>
        run(aspectDocumentInputSchema, input, async (parsed): Promise<JsonValue> =>
          client.getAspectDocument(parsed.aspectId, parsed.civixDocumentId)
        ),
    },
    {
      name: "get_document_html",
      description:
        "Retrieve a specific document from the BC Laws legislative repository in HTML format; requires the aspect, index and document identifiers obtained from the content API (GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}).",
      method: "GET",
      path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}",
      operationId: "getDocumentHtml",
      inputSchema: documentInputSchema,
      handler: (input) =>
        run(documentInputSchema, input, async (parsed): Promise<string> =>
          client.getDocumentHtml({
            aspectId: parsed.aspectId,
            civixIndexId: parsed.civixIndexId,
            civixDocumentId: parsed.civixDocumentId,
          })
        ),
    },
    {
      name: "search_document_html",
      description:
        "Retrieve a document from the BC Laws legislative repository in HTML format with the search text highlighted (GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}).",
      method: "GET",
      path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}",
      operationId: "searchDocumentHtml",
      inputSchema: documentSearchInputSchema,
      handler: (input) =>
        run(documentSearchInputSchema, input, async (parsed): Promise<string> =>
          client.searchDocumentHtml({
            aspectId: parsed.aspectId,
            civixIndexId: parsed.civixIndexId,
            civixDocumentId: parsed.civixDocumentId,
            searchString: parsed.searchString,
          })
        ),
    },
    {
      name: "get_document_xml",
      description:
        "Retrieve a specific document from the BC Laws legislative repository in XML format (GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml).",
      method: "GET",
      path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml",
      operationId: "getDocumentXml",
      inputSchema: documentInputSchema,
      handler: (input) =>
        run(documentInputSchema, input, async (parsed): Promise<string> =>
          client.getDocumentXml({
            aspectId: parsed.aspectId,
            civixIndexId: parsed.civixIndexId,
            civixDocumentId: parsed.civixDocumentId,
          })
        ),
    },
    {
      name: "search_document_xml",
      description:
        "Retrieve a document from the BC Laws legislative repository in XML format with the search text highlighted (GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}).",
      method: "GET",
      path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}",
      operationId: "searchDocumentXml",
      inputSchema: documentSearchInputSchema,
      handler: (input) =>
        run(documentSearchInputSchema, input, async (parsed): Promise<string> =>
          client.searchDocumentXml({
            aspectId: parsed.aspectId,
            civixIndexId: parsed.civixIndexId,
            civixDocumentId: parsed.civixDocumentId,
            searchString: parsed.searchString,
          })
        ),
    },
    {
      name: "full_search",
      description:
        "List the metadata available for a search term within an aspect of the BC Laws legislative repository, with paging and fragment controls (GET /search/{aspectId}/fullsearch).",
      method: "GET",
      path: "/search/{aspectId}/fullsearch",
      operationId: "fullSearch",
      inputSchema: fullSearchInputSchema,
      handler: (input) =>
        run(fullSearchInputSchema, input, async (parsed): Promise<JsonValue> =>
          client.fullSearch(parsed.aspectId as AspectId, {
            q: parsed.q,
            s: parsed.s,
            e: parsed.e,
            nFrag: parsed.nFrag,
            lFrag: parsed.lFrag,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BcLawsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BcLawsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BcLawsClient());

export type { AspectId, JsonValue };
