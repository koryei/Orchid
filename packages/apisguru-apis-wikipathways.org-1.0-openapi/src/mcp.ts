import { z } from "zod";
import { ApiError, OrchidClient, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the WikiPathways API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wikipathways.org-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const formatSchema = z
  .enum(["json", "xml", "html", "dump", "jpg", "pdf"])
  .optional()
  .describe("Response serialization format (defaults to xml)");

const revisionIntSchema = z
  .number()
  .int()
  .describe("The revision number of the pathway (use 0 for most recent)");

const revisionStringSchema = z
  .string()
  .min(1)
  .describe("The revision of the pathway (use '0' for most recent)");

const pwIdSchema = z.string().min(1).describe("The pathway identifier");

const authSchema = z.string().min(1).describe("The authentication key returned by login");

const usernameSchema = z.string().min(1).describe("The WikiPathways user name");

const timestampSchema = z
  .string()
  .min(1)
  .describe("Timestamp lower bound, e.g. 2020-01-01 00:00:00");

function textResult(data: JsonValue): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<JsonValue>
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<JsonValue>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.run(client, parsed)),
  };
}

const createPathwaySchema = z
  .object({
    gpml: z.string().min(1).describe("The GPML code for the new pathway"),
    auth: authSchema,
    username: usernameSchema,
    format: formatSchema,
  })
  .strict();

const findInteractionsSchema = z
  .object({
    query: z.string().min(1).describe("The name of an entity to find interactions for, e.g. P53"),
    format: formatSchema,
  })
  .strict();

const findPathwaysByLiteratureSchema = z
  .object({
    query: z.string().min(1).describe("Pubmed id, author name or title keyword"),
    format: formatSchema,
  })
  .strict();

const findPathwaysByTextSchema = z
  .object({
    query: z.string().min(1).describe("The query, e.g. 'apoptosis'"),
    species: z.string().min(1).optional().describe("Optional species filter"),
    format: formatSchema,
  })
  .strict();

const findPathwaysByXrefSchema = z
  .object({
    ids: z.array(z.string().min(1)).min(1).describe("Cross-reference identifiers"),
    codes: z.array(z.string().min(1)).min(1).optional().describe("Database codes"),
    format: formatSchema,
  })
  .strict();

const getColoredPathwaySchema = z
  .object({
    pwId: pwIdSchema,
    revision: revisionStringSchema,
    graphId: z.array(z.string().min(1)).min(1).describe("Graph element identifiers"),
    color: z.array(z.string().min(1)).min(1).describe("Colors for each graph element"),
    fileType: z.string().min(1).describe("The image type: svg, pdf or png"),
    format: formatSchema,
  })
  .strict();

const getCurationTagHistorySchema = z
  .object({
    pwId: pwIdSchema,
    timestamp: timestampSchema.optional(),
    format: formatSchema,
  })
  .strict();

const getCurationTagsSchema = z.object({ pwId: pwIdSchema, format: formatSchema }).strict();

const getCurationTagsByNameSchema = z
  .object({ tagName: z.string().min(1).describe("The tag name"), format: formatSchema })
  .strict();

const getOntologyTermsByPathwaySchema = z
  .object({ pwId: pwIdSchema, format: formatSchema })
  .strict();

const getPathwaySchema = z
  .object({ pwId: pwIdSchema, revision: revisionIntSchema.optional(), format: formatSchema })
  .strict();

const getPathwayAsSchema = z
  .object({
    fileType: z.string().min(1).describe("The file type to convert to"),
    pwId: pwIdSchema,
    revision: revisionIntSchema.optional(),
    format: formatSchema,
  })
  .strict();

const getPathwayHistorySchema = z
  .object({ pwId: pwIdSchema, timestamp: timestampSchema, format: formatSchema })
  .strict();

const getPathwayInfoSchema = z.object({ pwId: pwIdSchema, format: formatSchema }).strict();

const getPathwaysByOntologyTermSchema = z
  .object({ term: z.string().min(1).describe("The ontology term"), format: formatSchema })
  .strict();

const getPathwaysByParentOntologyTermSchema = z
  .object({ term: z.string().min(1).describe("The ontology term"), format: formatSchema })
  .strict();

const getRecentChangesSchema = z
  .object({ timestamp: timestampSchema, format: formatSchema })
  .strict();

const getUserByOrcidSchema = z
  .object({ orcid: z.string().min(1).describe("The ORCID identifier"), format: formatSchema })
  .strict();

const getXrefListSchema = z
  .object({
    pwId: pwIdSchema,
    code: z.string().min(1).describe("The database code to translate to, e.g. 'S' for UniProt"),
    format: formatSchema,
  })
  .strict();

const listOrganismsSchema = z.object({ format: formatSchema }).strict();

const listPathwaysSchema = z
  .object({
    organism: z.string().min(1).optional().describe("The organism to filter by"),
    format: formatSchema,
  })
  .strict();

const loginSchema = z
  .object({
    name: z.string().min(1).describe("The WikiPathways user name"),
    pass: z.string().min(1).describe("The password"),
    format: formatSchema,
  })
  .strict();

const removeCurationTagSchema = z
  .object({
    pwId: pwIdSchema,
    tagName: z.string().min(1).describe("The name of the tag to remove"),
    auth: authSchema,
    username: usernameSchema,
    format: formatSchema,
  })
  .strict();

const removeOntologyTagSchema = z
  .object({
    pwId: pwIdSchema,
    termId: z.string().min(1).describe("The ontology term identifier"),
    auth: authSchema,
    user: z.string().min(1).describe("The user name"),
    format: formatSchema,
  })
  .strict();

const saveCurationTagSchema = z
  .object({
    pwId: pwIdSchema,
    tagName: z.string().min(1).describe("The name of the tag to apply"),
    text: z.string().min(1).describe("The tag text"),
    revision: revisionIntSchema.describe("The revision this tag applies to"),
    auth: authSchema,
    username: usernameSchema,
    format: formatSchema,
  })
  .strict();

const saveOntologyTagSchema = z
  .object({
    pwId: pwIdSchema,
    term: z.string().min(1).describe("The ontology term to apply"),
    termId: z.string().min(1).describe("The identifier of the term in the ontology"),
    auth: authSchema,
    user: z.string().min(1).describe("The user name"),
    format: formatSchema,
  })
  .strict();

const updatePathwaySchema = z
  .object({
    pwId: pwIdSchema,
    description: z.string().min(1).describe("A description of the modifications"),
    gpml: z.string().min(1).describe("The updated GPML code"),
    revision: revisionIntSchema.describe("The revision the GPML code is based on"),
    auth: authSchema,
    username: usernameSchema,
    format: formatSchema,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "create_pathway",
      description: "Create a new pathway on the wiki from GPML code (requires write access).",
      method: "POST",
      path: "/createPathway",
      operationId: "createPathway",
      inputSchema: createPathwaySchema,
      run: (c, p) => c.createPathway(p),
    }),
    defineTool(client, {
      name: "find_interactions",
      description: "Find interactions defined in WikiPathways pathways for an entity.",
      method: "GET",
      path: "/findInteractions",
      operationId: "findInteractions",
      inputSchema: findInteractionsSchema,
      run: (c, p) => c.findInteractions(p),
    }),
    defineTool(client, {
      name: "find_pathways_by_literature",
      description: "Find pathways by literature: pubmed id, author name or title keyword.",
      method: "GET",
      path: "/findPathwaysByLiterature",
      operationId: "findPathwaysByLiterature",
      inputSchema: findPathwaysByLiteratureSchema,
      run: (c, p) => c.findPathwaysByLiterature(p),
    }),
    defineTool(client, {
      name: "find_pathways_by_text",
      description: "Find pathways by free text, optionally limited to a species.",
      method: "GET",
      path: "/findPathwaysByText",
      operationId: "findPathwaysByText",
      inputSchema: findPathwaysByTextSchema,
      run: (c, p) => c.findPathwaysByText(p),
    }),
    defineTool(client, {
      name: "find_pathways_by_xref",
      description: "Find pathways by cross-reference identifiers and database codes.",
      method: "GET",
      path: "/findPathwaysByXref",
      operationId: "findPathwaysByXref",
      inputSchema: findPathwaysByXrefSchema,
      run: (c, p) => c.findPathwaysByXref(p),
    }),
    defineTool(client, {
      name: "get_colored_pathway",
      description: "Get a colored image version of a pathway as svg, pdf or png.",
      method: "GET",
      path: "/getColoredPathway",
      operationId: "getColoredPathway",
      inputSchema: getColoredPathwaySchema,
      run: (c, p) => c.getColoredPathway(p),
    }),
    defineTool(client, {
      name: "get_curation_tag_history",
      description: "Get the curation tag history of a pathway, optionally since a timestamp.",
      method: "GET",
      path: "/getCurationTagHistory",
      operationId: "getCurationTagHistory",
      inputSchema: getCurationTagHistorySchema,
      run: (c, p) => c.getCurationTagHistory(p),
    }),
    defineTool(client, {
      name: "get_curation_tags",
      description: "Get all curation tags of a pathway.",
      method: "GET",
      path: "/getCurationTags",
      operationId: "getCurationTags",
      inputSchema: getCurationTagsSchema,
      run: (c, p) => c.getCurationTags(p),
    }),
    defineTool(client, {
      name: "get_curation_tags_by_name",
      description: "Get all pathways tagged with a specific curation tag name.",
      method: "GET",
      path: "/getCurationTagsByName",
      operationId: "getCurationTagsByName",
      inputSchema: getCurationTagsByNameSchema,
      run: (c, p) => c.getCurationTagsByName(p),
    }),
    defineTool(client, {
      name: "get_ontology_terms_by_pathway",
      description: "Get the ontology terms annotated on a pathway.",
      method: "GET",
      path: "/getOntologyTermsByPathway",
      operationId: "getOntologyTermsByPathway",
      inputSchema: getOntologyTermsByPathwaySchema,
      run: (c, p) => c.getOntologyTermsByPathway(p),
    }),
    defineTool(client, {
      name: "get_pathway",
      description: "Get the GPML of a pathway, at a given revision or the most recent one.",
      method: "GET",
      path: "/getPathway",
      operationId: "getPathway",
      inputSchema: getPathwaySchema,
      run: (c, p) => c.getPathway(p),
    }),
    defineTool(client, {
      name: "get_pathway_as",
      description: "Download a pathway converted to a given file type.",
      method: "GET",
      path: "/getPathwayAs",
      operationId: "getPathwayAs",
      inputSchema: getPathwayAsSchema,
      run: (c, p) => c.getPathwayAs(p),
    }),
    defineTool(client, {
      name: "get_pathway_history",
      description: "Get the revision history of a pathway after a timestamp.",
      method: "GET",
      path: "/getPathwayHistory",
      operationId: "getPathwayHistory",
      inputSchema: getPathwayHistorySchema,
      run: (c, p) => c.getPathwayHistory(p),
    }),
    defineTool(client, {
      name: "get_pathway_info",
      description: "Get general pathway info such as name and species without downloading GPML.",
      method: "GET",
      path: "/getPathwayInfo",
      operationId: "getPathwayInfo",
      inputSchema: getPathwayInfoSchema,
      run: (c, p) => c.getPathwayInfo(p),
    }),
    defineTool(client, {
      name: "get_pathways_by_ontology_term",
      description: "Get pathways annotated with an exact ontology term.",
      method: "GET",
      path: "/getPathwaysByOntologyTerm",
      operationId: "getPathwaysByOntologyTerm",
      inputSchema: getPathwaysByOntologyTermSchema,
      run: (c, p) => c.getPathwaysByOntologyTerm(p),
    }),
    defineTool(client, {
      name: "get_pathways_by_parent_ontology_term",
      description: "Get pathways annotated with an ontology term or any of its child terms.",
      method: "GET",
      path: "/getPathwaysByParentOntologyTerm",
      operationId: "getPathwaysByParentOntologyTerm",
      inputSchema: getPathwaysByParentOntologyTermSchema,
      run: (c, p) => c.getPathwaysByParentOntologyTerm(p),
    }),
    defineTool(client, {
      name: "get_recent_changes",
      description: "Get pathways changed after a timestamp (changes kept for about 2 months).",
      method: "GET",
      path: "/getRecentChanges",
      operationId: "getRecentChanges",
      inputSchema: getRecentChangesSchema,
      run: (c, p) => c.getRecentChanges(p),
    }),
    defineTool(client, {
      name: "get_user_by_orcid",
      description: "Look up a WikiPathways user by ORCID identifier.",
      method: "GET",
      path: "/getUserByOrcid",
      operationId: "getUserByOrcid",
      inputSchema: getUserByOrcidSchema,
      run: (c, p) => c.getUserByOrcid(p),
    }),
    defineTool(client, {
      name: "get_xref_list",
      description: "Get the cross-reference identifiers of a pathway for a database code.",
      method: "GET",
      path: "/getXrefList",
      operationId: "getXrefList",
      inputSchema: getXrefListSchema,
      run: (c, p) => c.getXrefList(p),
    }),
    defineTool(client, {
      name: "list_organisms",
      description: "List the organisms covered by WikiPathways.",
      method: "GET",
      path: "/listOrganisms",
      operationId: "listOrganisms",
      inputSchema: listOrganismsSchema,
      run: (c, p) => c.listOrganisms(p),
    }),
    defineTool(client, {
      name: "list_pathways",
      description: "List pathways, optionally filtered by organism.",
      method: "GET",
      path: "/listPathways",
      operationId: "listPathways",
      inputSchema: listPathwaysSchema,
      run: (c, p) => c.listPathways(p),
    }),
    defineTool(client, {
      name: "login",
      description: "Start a logged in session and obtain an authentication code for write methods.",
      method: "GET",
      path: "/login",
      operationId: "login",
      inputSchema: loginSchema,
      run: (c, p) => c.login(p),
    }),
    defineTool(client, {
      name: "remove_curation_tag",
      description: "Remove a curation tag from a pathway.",
      method: "GET",
      path: "/removeCurationTag",
      operationId: "removeCurationTag",
      inputSchema: removeCurationTagSchema,
      run: (c, p) => c.removeCurationTag(p),
    }),
    defineTool(client, {
      name: "remove_ontology_tag",
      description: "Remove an ontology tag from a pathway.",
      method: "GET",
      path: "/removeOntologyTag",
      operationId: "removeOntologyTag",
      inputSchema: removeOntologyTagSchema,
      run: (c, p) => c.removeOntologyTag(p),
    }),
    defineTool(client, {
      name: "save_curation_tag",
      description: "Apply a curation tag with text to a pathway revision.",
      method: "GET",
      path: "/saveCurationTag",
      operationId: "saveCurationTag",
      inputSchema: saveCurationTagSchema,
      run: (c, p) => c.saveCurationTag(p),
    }),
    defineTool(client, {
      name: "save_ontology_tag",
      description: "Apply an ontology tag to a pathway.",
      method: "GET",
      path: "/saveOntologyTag",
      operationId: "saveOntologyTag",
      inputSchema: saveOntologyTagSchema,
      run: (c, p) => c.saveOntologyTag(p),
    }),
    defineTool(client, {
      name: "update_pathway",
      description: "Update a pathway on the wiki with new GPML code (requires write access).",
      method: "GET",
      path: "/updatePathway",
      operationId: "updatePathway",
      inputSchema: updatePathwaySchema,
      run: (c, p) => c.updatePathway(p),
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
