import { z } from "zod";
import {
  ApiError,
  EnterobaseClient,
  type ClientOptions,
  type JsonObject,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the EnteroBase API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-warwick.ac.uk-enterobase-v2.0-openapi";
const SERVER_VERSION = "2.0";

const databaseSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "database must be a plain species database name")
  .describe("Species database name: senterica, ecoli, yersinia or mcatarrhalis");

const schemeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "scheme must be a plain scheme name")
  .describe("Genotyping scheme name, for example MLST or cgMLST");

const barcodeSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "barcode must be a plain identifier")
  .describe("EnteroBase barcode, for example SAL_AA0001AA or SAL_AA0001AA_AS");

const scalarSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
  z.array(z.number()),
]);

const querySchema = z
  .record(scalarSchema)
  .optional()
  .describe("Query-string filters of the operation (paging, ordering and field filters)");

const bodySchema = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body forwarded to the API");

const infoSchema = z
  .object({
    name: z.string().optional().describe("Species database name"),
    prefix: z.string().optional().describe("Database prefix, for example SAL"),
    description: z.string().optional().describe("Database description"),
  })
  .strict();

const loginSchema = z
  .object({
    username: z.string().min(1).optional().describe("EnteroBase username"),
    password: z.string().min(1).optional().describe("EnteroBase password"),
  })
  .strict();

const lookupSchema = z
  .object({
    barcode: z.string().min(1).optional().describe("Barcode such as SAL_AA0001AA_ST"),
  })
  .strict();

const barcodePathSchema = z.object({ barcode: barcodeSchema }).strict();

const lookupBodySchema = z
  .object({
    barcode: barcodeSchema,
    body: z.object({ barcode: z.string().optional() }).strict().optional(),
  })
  .strict();

const databaseSchemaObject = z.object({ database: databaseSchema }).strict();

const databaseQuerySchema = z.object({ database: databaseSchema, query: querySchema }).strict();

const databaseBarcodeSchema = z
  .object({ database: databaseSchema, barcode: barcodeSchema })
  .strict();

const databaseBarcodeBodySchema = z
  .object({ database: databaseSchema, barcode: barcodeSchema, body: bodySchema })
  .strict();

const databaseSchemeQuerySchema = z
  .object({ database: databaseSchema, scheme: schemeSchema, query: querySchema })
  .strict();

const databaseSchemeAllelesSchema = z
  .object({
    database: databaseSchema,
    scheme: schemeSchema,
    locus: z.string().min(1).max(128).describe("Locus name, required by the alleles endpoint"),
    query: querySchema,
  })
  .strict();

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

function asQuery(query: Record<string, unknown> | undefined): Record<string, QueryValue> {
  return (query ?? {}) as Record<string, QueryValue>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EnterobaseClient): readonly McpTool[] {
  return [
    {
      name: "get_info",
      description:
        "Top level information about the EnteroBase species databases (GET /api/v2.0).",
      method: "GET",
      path: "/api/v2.0",
      operationId: "getInfo",
      inputSchema: infoSchema,
      handler: (input) =>
        run(infoSchema, input, async (parsed) => client.getInfo({ ...parsed })),
    },
    {
      name: "login",
      description:
        "Refresh an EnteroBase API token from a username and password (GET /api/v2.0/login).",
      method: "GET",
      path: "/api/v2.0/login",
      operationId: "login",
      inputSchema: loginSchema,
      handler: (input) => run(loginSchema, input, async (parsed) => client.login({ ...parsed })),
    },
    {
      name: "lookup_barcodes",
      description:
        "Generic endpoint returning the lookup list of barcodes (GET /api/v2.0/lookup).",
      method: "GET",
      path: "/api/v2.0/lookup",
      operationId: "lookupBarcodes",
      inputSchema: lookupSchema,
      handler: (input) =>
        run(lookupSchema, input, async (parsed) => client.lookupBarcodes({ ...parsed })),
    },
    {
      name: "get_lookup",
      description:
        "Look up one barcode and return the matching records (GET /api/v2.0/lookup/{barcode}).",
      method: "GET",
      path: "/api/v2.0/lookup/{barcode}",
      operationId: "getLookup",
      inputSchema: barcodePathSchema,
      handler: (input) =>
        run(barcodePathSchema, input, async (parsed) => client.getLookup(parsed.barcode)),
    },
    {
      name: "post_lookup",
      description:
        "Look up one barcode with a JSON body carrying the barcode (POST /api/v2.0/lookup/{barcode}).",
      method: "POST",
      path: "/api/v2.0/lookup/{barcode}",
      operationId: "postLookup",
      inputSchema: lookupBodySchema,
      handler: (input) =>
        run(lookupBodySchema, input, async (parsed) =>
          client.postLookup(parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "list_assemblies",
      description:
        "List genome assemblies of a species database with paging and filters (GET /api/v2.0/{database}/assemblies).",
      method: "GET",
      path: "/api/v2.0/{database}/assemblies",
      operationId: "listAssemblies",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listAssemblies(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "get_assembly",
      description:
        "Read one assembly record by barcode (GET /api/v2.0/{database}/assemblies/{barcode}).",
      method: "GET",
      path: "/api/v2.0/{database}/assemblies/{barcode}",
      operationId: "getAssembly",
      inputSchema: databaseBarcodeSchema,
      handler: (input) =>
        run(databaseBarcodeSchema, input, async (parsed) =>
          client.getAssembly(parsed.database, parsed.barcode)
        ),
    },
    {
      name: "create_assembly",
      description:
        "Create assembly metadata for one barcode (POST /api/v2.0/{database}/assemblies/{barcode}).",
      method: "POST",
      path: "/api/v2.0/{database}/assemblies/{barcode}",
      operationId: "createAssembly",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.createAssembly(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "update_assembly",
      description:
        "Replace assembly metadata for one barcode (PUT /api/v2.0/{database}/assemblies/{barcode}).",
      method: "PUT",
      path: "/api/v2.0/{database}/assemblies/{barcode}",
      operationId: "updateAssembly",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.updateAssembly(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "list_schemes",
      description:
        "List genotyping schemes of a species database (GET /api/v2.0/{database}/schemes).",
      method: "GET",
      path: "/api/v2.0/{database}/schemes",
      operationId: "listSchemes",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listSchemes(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "get_scheme",
      description:
        "Read one scheme record by barcode (GET /api/v2.0/{database}/schemes/{barcode}).",
      method: "GET",
      path: "/api/v2.0/{database}/schemes/{barcode}",
      operationId: "getScheme",
      inputSchema: databaseBarcodeSchema,
      handler: (input) =>
        run(databaseBarcodeSchema, input, async (parsed) =>
          client.getScheme(parsed.database, parsed.barcode)
        ),
    },
    {
      name: "create_scheme",
      description:
        "Create scheme metadata for one barcode (POST /api/v2.0/{database}/schemes/{barcode}).",
      method: "POST",
      path: "/api/v2.0/{database}/schemes/{barcode}",
      operationId: "createScheme",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.createScheme(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "update_scheme",
      description:
        "Replace scheme metadata for one barcode (PUT /api/v2.0/{database}/schemes/{barcode}).",
      method: "PUT",
      path: "/api/v2.0/{database}/schemes/{barcode}",
      operationId: "updateScheme",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.updateScheme(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "list_strain_data",
      description:
        "List strain data of a species database with metadata filters (GET /api/v2.0/{database}/straindata).",
      method: "GET",
      path: "/api/v2.0/{database}/straindata",
      operationId: "listStrainData",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listStrainData(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "list_strains",
      description:
        "List strain metadata of a species database with metadata filters (GET /api/v2.0/{database}/strains).",
      method: "GET",
      path: "/api/v2.0/{database}/strains",
      operationId: "listStrains",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listStrains(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "get_strain",
      description: "Read one strain record by barcode (GET /api/v2.0/{database}/strains/{barcode}).",
      method: "GET",
      path: "/api/v2.0/{database}/strains/{barcode}",
      operationId: "getStrain",
      inputSchema: databaseBarcodeSchema,
      handler: (input) =>
        run(databaseBarcodeSchema, input, async (parsed) =>
          client.getStrain(parsed.database, parsed.barcode)
        ),
    },
    {
      name: "create_strain",
      description:
        "Create strain metadata for one barcode (POST /api/v2.0/{database}/strains/{barcode}).",
      method: "POST",
      path: "/api/v2.0/{database}/strains/{barcode}",
      operationId: "createStrain",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.createStrain(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "update_strain",
      description:
        "Replace strain metadata for one barcode (PUT /api/v2.0/{database}/strains/{barcode}).",
      method: "PUT",
      path: "/api/v2.0/{database}/strains/{barcode}",
      operationId: "updateStrain",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.updateStrain(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "list_strains_versions",
      description:
        "List previous strain metadata versions (GET /api/v2.0/{database}/strainsversion).",
      method: "GET",
      path: "/api/v2.0/{database}/strainsversion",
      operationId: "listStrainsVersions",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listStrainsVersions(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "list_traces",
      description:
        "List traces (sequence reads) metadata of a species database (GET /api/v2.0/{database}/traces).",
      method: "GET",
      path: "/api/v2.0/{database}/traces",
      operationId: "listTraces",
      inputSchema: databaseQuerySchema,
      handler: (input) =>
        run(databaseQuerySchema, input, async (parsed) =>
          client.listTraces(parsed.database, asQuery(parsed.query))
        ),
    },
    {
      name: "get_trace",
      description:
        "Read one traces record by barcode (GET /api/v2.0/{database}/traces/{barcode}).",
      method: "GET",
      path: "/api/v2.0/{database}/traces/{barcode}",
      operationId: "getTrace",
      inputSchema: databaseBarcodeSchema,
      handler: (input) =>
        run(databaseBarcodeSchema, input, async (parsed) =>
          client.getTrace(parsed.database, parsed.barcode)
        ),
    },
    {
      name: "create_trace",
      description:
        "Create traces metadata for one barcode (POST /api/v2.0/{database}/traces/{barcode}).",
      method: "POST",
      path: "/api/v2.0/{database}/traces/{barcode}",
      operationId: "createTrace",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.createTrace(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "update_trace",
      description:
        "Replace traces metadata for one barcode (PUT /api/v2.0/{database}/traces/{barcode}).",
      method: "PUT",
      path: "/api/v2.0/{database}/traces/{barcode}",
      operationId: "updateTrace",
      inputSchema: databaseBarcodeBodySchema,
      handler: (input) =>
        run(databaseBarcodeBodySchema, input, async (parsed) =>
          client.updateTrace(parsed.database, parsed.barcode, parsed.body ?? {})
        ),
    },
    {
      name: "list_alleles",
      description:
        "List allele sequences of a scheme for one locus (GET /api/v2.0/{database}/{scheme}/alleles).",
      method: "GET",
      path: "/api/v2.0/{database}/{scheme}/alleles",
      operationId: "listAlleles",
      inputSchema: databaseSchemeAllelesSchema,
      handler: (input) =>
        run(databaseSchemeAllelesSchema, input, async (parsed) =>
          client.listAlleles(parsed.database, parsed.scheme, {
            ...asQuery(parsed.query),
            locus: parsed.locus,
          })
        ),
    },
    {
      name: "list_loci",
      description: "List loci of a scheme (GET /api/v2.0/{database}/{scheme}/loci).",
      method: "GET",
      path: "/api/v2.0/{database}/{scheme}/loci",
      operationId: "listLoci",
      inputSchema: databaseSchemeQuerySchema,
      handler: (input) =>
        run(databaseSchemeQuerySchema, input, async (parsed) =>
          client.listLoci(parsed.database, parsed.scheme, asQuery(parsed.query))
        ),
    },
    {
      name: "list_sts",
      description:
        "List sequence type profiles of a scheme (GET /api/v2.0/{database}/{scheme}/sts).",
      method: "GET",
      path: "/api/v2.0/{database}/{scheme}/sts",
      operationId: "listSts",
      inputSchema: databaseSchemeQuerySchema,
      handler: (input) =>
        run(databaseSchemeQuerySchema, input, async (parsed) =>
          client.listSts(parsed.database, parsed.scheme, asQuery(parsed.query))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EnterobaseClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EnterobaseClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EnterobaseClient());

export type { ClientOptions, JsonObject };
