import { z } from "zod";
import { ApiError, OrchidClient, parseTabDelimited, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the BridgeDb web services. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bridgedb.org-0.9.0-swagger";
const SERVER_VERSION = "1.0.0";

const organismSchema = z
  .string()
  .min(1)
  .describe("Organism Latin name or short name, e.g. \"Human\" or \"Homo sapiens\"");

const systemCodeSchema = z
  .string()
  .min(1)
  .describe("BridgeDb data source system code, e.g. \"En\" (Ensembl) or \"L\" (Entrez Gene)");

const identifierSchema = z.string().min(1).describe("Identifier within the data source");

const dataSourceSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Optional target data source system code used to restrict results");

const limitSchema = z.number().int().positive().optional().describe("Maximum number of results");

const baseSchema = z.object({ organism: organismSchema }).strict();

const searchSchema = baseSchema
  .extend({
    query: z.string().min(1).describe("Search text; results are not restricted to exact matches"),
    limit: limitSchema,
  })
  .strict();

const attributeSearchSchema = searchSchema
  .extend({
    attrName: z
      .string()
      .min(1)
      .optional()
      .describe("Restrict by attribute name (case sensitive); see the attributeSet tool"),
  })
  .strict();

const attributesSchema = baseSchema
  .extend({
    systemCode: systemCodeSchema,
    identifier: identifierSchema,
    attrName: z.string().min(1).optional().describe("Restrict to one attribute name"),
  })
  .strict();

const mappingSupportedSchema = baseSchema
  .extend({
    sourceSystemCode: systemCodeSchema.describe("System code of the query data source"),
    targetSystemCode: systemCodeSchema.describe("System code of the result data source"),
  })
  .strict();

const xrefExistsSchema = baseSchema
  .extend({ systemCode: systemCodeSchema, identifier: identifierSchema })
  .strict();

const xrefsSchema = xrefExistsSchema.extend({ dataSource: dataSourceSchema }).strict();

const xrefsBatchSchema = baseSchema
  .extend({
    entries: z
      .array(
        z.object({ id: identifierSchema, systemCode: systemCodeSchema }).strict()
      )
      .min(1)
      .describe("Identifiers with their data source system code"),
    dataSource: dataSourceSchema,
  })
  .strict();

const xrefsBatchBySourceSchema = baseSchema
  .extend({
    systemCode: systemCodeSchema.describe("System code shared by every identifier"),
    identifiers: z.array(identifierSchema).min(1).describe("Identifiers to map"),
    dataSource: dataSourceSchema,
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<string>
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
      name: "attribute_search",
      description:
        "Search xrefs and their attributes for an organism by text from GET /{organism}/attributeSearch/{query}.",
      method: "GET",
      path: "/{organism}/attributeSearch/{query}",
      operationId: "get_attribute_search",
      inputSchema: attributeSearchSchema,
      handler: (input) =>
        run(attributeSearchSchema, input, (p) =>
          client.attributeSearch(p.organism, p.query, { limit: p.limit, attrName: p.attrName })
        ),
    },
    {
      name: "attribute_set",
      description: "List the supported attribute names for an organism from GET /{organism}/attributeSet.",
      method: "GET",
      path: "/{organism}/attributeSet",
      operationId: "get_attribute_set",
      inputSchema: baseSchema,
      handler: (input) => run(baseSchema, input, (p) => client.attributeSet(p.organism)),
    },
    {
      name: "attributes",
      description:
        "Return the attributes of one identifier in a data source from GET /{organism}/attributes/{systemCode}/{identifier}.",
      method: "GET",
      path: "/{organism}/attributes/{systemCode}/{identifier}",
      operationId: "get_attributes",
      inputSchema: attributesSchema,
      handler: (input) =>
        run(attributesSchema, input, (p) =>
          client.attributes(p.organism, p.systemCode, p.identifier, { attrName: p.attrName })
        ),
    },
    {
      name: "is_free_search_supported",
      description:
        "Report whether free text search works for an organism from GET /{organism}/isFreeSearchSupported.",
      method: "GET",
      path: "/{organism}/isFreeSearchSupported",
      operationId: "get_is_free_search_supported",
      inputSchema: baseSchema,
      handler: (input) => run(baseSchema, input, (p) => client.isFreeSearchSupported(p.organism)),
    },
    {
      name: "is_mapping_supported",
      description:
        "Report whether mapping from one data source to another is possible for an organism from GET /{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}.",
      method: "GET",
      path: "/{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}",
      operationId: "get_is_mapping_supported",
      inputSchema: mappingSupportedSchema,
      handler: (input) =>
        run(mappingSupportedSchema, input, (p) =>
          client.isMappingSupported(p.organism, p.sourceSystemCode, p.targetSystemCode)
        ),
    },
    {
      name: "properties",
      description: "List the properties available for an organism from GET /{organism}/properties.",
      method: "GET",
      path: "/{organism}/properties",
      operationId: "get_properties",
      inputSchema: baseSchema,
      handler: (input) => run(baseSchema, input, (p) => client.properties(p.organism)),
    },
    {
      name: "search",
      description:
        "Search xref identifiers for an organism by text from GET /{organism}/search/{query}.",
      method: "GET",
      path: "/{organism}/search/{query}",
      operationId: "get_search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (p) => client.search(p.organism, p.query, { limit: p.limit })),
    },
    {
      name: "source_data_sources",
      description:
        "List the data sources usable as xref sources for an organism from GET /{organism}/sourceDataSources.",
      method: "GET",
      path: "/{organism}/sourceDataSources",
      operationId: "get_source_data_sources",
      inputSchema: baseSchema,
      handler: (input) => run(baseSchema, input, (p) => client.sourceDataSources(p.organism)),
    },
    {
      name: "target_data_sources",
      description:
        "List the data sources usable as xref targets for an organism from GET /{organism}/targetDataSources.",
      method: "GET",
      path: "/{organism}/targetDataSources",
      operationId: "get_target_data_sources",
      inputSchema: baseSchema,
      handler: (input) => run(baseSchema, input, (p) => client.targetDataSources(p.organism)),
    },
    {
      name: "xref_exists",
      description:
        "Report whether an identifier exists in a data source from GET /{organism}/xrefExists/{systemCode}/{identifier}.",
      method: "GET",
      path: "/{organism}/xrefExists/{systemCode}/{identifier}",
      operationId: "get_xref_exists",
      inputSchema: xrefExistsSchema,
      handler: (input) =>
        run(xrefExistsSchema, input, (p) => client.xrefExists(p.organism, p.systemCode, p.identifier)),
    },
    {
      name: "xrefs",
      description:
        "Map one identifier to its xrefs from GET /{organism}/xrefs/{systemCode}/{identifier}, returning parsed tab-delimited rows.",
      method: "GET",
      path: "/{organism}/xrefs/{systemCode}/{identifier}",
      operationId: "get_xrefs",
      inputSchema: xrefsSchema,
      handler: (input) =>
        run(xrefsSchema, input, async (p) =>
          JSON.stringify(
            parseTabDelimited(
              await client.xrefs(p.organism, p.systemCode, p.identifier, { dataSource: p.dataSource })
            )
          )
        ),
    },
    {
      name: "xrefs_batch",
      description:
        "Map a batch of identifiers with their system codes from POST /{organism}/xrefsBatch.",
      method: "POST",
      path: "/{organism}/xrefsBatch",
      operationId: "post_xrefs_batch",
      inputSchema: xrefsBatchSchema,
      handler: (input) =>
        run(xrefsBatchSchema, input, (p) =>
          client.xrefsBatch(p.organism, p.entries, { dataSource: p.dataSource })
        ),
    },
    {
      name: "xrefs_batch_by_source",
      description:
        "Map a batch of identifiers sharing one system code from POST /{organism}/xrefsBatch/{systemCode}.",
      method: "POST",
      path: "/{organism}/xrefsBatch/{systemCode}",
      operationId: "post_xrefs_batch_by_source",
      inputSchema: xrefsBatchBySourceSchema,
      handler: (input) =>
        run(xrefsBatchBySourceSchema, input, (p) =>
          client.xrefsBatchBySource(p.organism, p.systemCode, p.identifiers, {
            dataSource: p.dataSource,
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
