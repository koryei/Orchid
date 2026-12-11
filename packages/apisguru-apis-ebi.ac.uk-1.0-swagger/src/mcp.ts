import { z } from "zod";
import {
  ApiError,
  CrossbarClient,
  ENDPOINT_PARAMS,
  SDK_ENDPOINTS,
  redactSecrets,
  type ActivitiesParams,
  type AssaysParams,
  type BioassaySidsParams,
  type BioassaysParams,
  type CompoundsParams,
  type DrugsParams,
  type EfoParams,
  type HpoParams,
  type IntactParams,
  type MoleculesParams,
  type ParamKind,
  type ParamSpec,
  type ProteinsParams,
  type QueryParams,
  type QueryValue,
  type SubstancesParams,
  type TargetsParams,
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

/** Semantic MCP server exposing every operation of the CROssBAR Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebi.ac.uk-1.0-swagger";
const SERVER_VERSION = "1.0.0";
const MAX_TEXT = 512;
const MAX_ITEMS = 100;
const MAX_ERROR_TEXT = 512;

/** Human-readable tool names keyed by OpenAPI operationId. */
const TOOL_NAMES: Readonly<Record<string, string>> = {
  getActivitiesUsingGET: "get_chembl_activities",
  getAssaysUsingGET: "get_chembl_assays",
  getDrugsUsingGET: "get_drugs",
  getEFOUsingGET: "get_efo_diseases",
  getHpoUsingGET: "get_hpo_phenotypes",
  getIntactUsingGET: "get_intact_interactions",
  getMoleculesUsingGET: "get_chembl_molecules",
  getProteinsUsingGET: "get_proteins",
  getBioassaysUsingGET: "get_pubchem_bioassays",
  getBioassaysUsingGET_1: "get_pubchem_bioassay_sids",
  getCompoundsUsingGET: "get_pubchem_compounds",
  getSubstancesUsingGET: "get_pubchem_substances",
  getTargetsUsingGET: "get_chembl_targets",
};

/** Short semantic summaries keyed by OpenAPI operationId. */
const TOOL_SUMMARIES: Readonly<Record<string, string>> = {
  getActivitiesUsingGET:
    "Query ChEMBL bioactivity measurements by assay, molecule, target or minimum pChEMBL value.",
  getAssaysUsingGET: "Query ChEMBL assays by assay id, organism, type or target id.",
  getDrugsUsingGET: "Query drugs from Drugbank by name, identifier, ChEMBL id, PubChem CID or protein accession.",
  getEFOUsingGET: "Query EFO disease terms by label, synonym, DOID, MeSH, OMIM, OBO id.",
  getHpoUsingGET: "Query HPO phenotype terms by term name, synonym or associated gene symbol.",
  getIntactUsingGET: "Query molecular interactions from IntAct by accession, gene or confidence score.",
  getMoleculesUsingGET: "Query ChEMBL molecules by ChEMBL id, InChI key or canonical SMILES.",
  getProteinsUsingGET:
    "Query UniProt proteins by accession, gene, EC number, GO, InterPro, Pfam, Reactome, OMIM, Orphanet or tax id.",
  getBioassaysUsingGET: "Query PubChem bioassays by assay id, protein accession or NCBI protein id.",
  getBioassaysUsingGET_1: "Query PubChem bioassays for substance ids filtered by outcome.",
  getCompoundsUsingGET: "Query PubChem compounds by CID, InChI key or canonical SMILES.",
  getSubstancesUsingGET: "Query PubChem substances by substance id (SID) or compound id (CID).",
  getTargetsUsingGET: "Query ChEMBL targets by UniProt accession or ChEMBL target id.",
};

/**
 * Linear-time hostile-input check for a single string value.
 *
 * Uses plain scans (never backtracking patterns) so adversarial payloads
 * cannot trigger catastrophic regular expression behaviour.
 */
export function unsafeText(value: string): string | null {
  if (value.length > MAX_TEXT) return "exceeds the maximum length";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return "contains control characters";
  }
  const lower = value.toLowerCase();
  if (lower.includes("..") || lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) {
    return "contains a path traversal sequence";
  }
  if (lower.includes("/") || lower.includes("\\")) return "contains a path separator";
  return null;
}

function textSchema(): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_TEXT)
    .refine((value) => unsafeText(value) === null, "value contains a forbidden sequence");
}

function scalarSchema(kind: ParamKind): z.ZodTypeAny {
  if (kind === "integer") return z.number().int();
  if (kind === "number") return z.number();
  if (kind === "boolean") return z.boolean();
  if (kind === "string[]") return z.array(textSchema()).min(1).max(MAX_ITEMS);
  if (kind === "integer[]") return z.array(z.number().int()).min(1).max(MAX_ITEMS);
  return textSchema();
}

function paramSchema(spec: ParamSpec): z.ZodTypeAny {
  const schema = scalarSchema(spec.kind).describe(spec.description);
  return spec.required ? schema : schema.optional();
}

/** Strict Zod object schema for one operation's documented query parameters. */
export function paramsSchema(operationId: string): z.ZodObject<z.ZodRawShape> {
  const specs = ENDPOINT_PARAMS[operationId] ?? [];
  const shape: z.ZodRawShape = {};
  for (const spec of specs) {
    shape[spec.name] = paramSchema(spec);
  }
  return z.object(shape).strict();
}

/** One operation invocation bound to its typed SDK method. */
type OperationCall = (client: CrossbarClient, params: QueryParams) => Promise<unknown>;

function typedCall<Params extends QueryParams>(
  invoke: (client: CrossbarClient, params: Params) => Promise<unknown>
): OperationCall {
  return (client, params) => invoke(client, params as Params);
}

/** Typed dispatcher per OpenAPI operationId (compile-time checked against the SDK). */
const OPERATION_CALLS: Readonly<Record<string, OperationCall>> = {
  getActivitiesUsingGET: typedCall<ActivitiesParams>((c, p) => c.getActivities(p)),
  getAssaysUsingGET: typedCall<AssaysParams>((c, p) => c.getAssays(p)),
  getDrugsUsingGET: typedCall<DrugsParams>((c, p) => c.getDrugs(p)),
  getEFOUsingGET: typedCall<EfoParams>((c, p) => c.getEfo(p)),
  getHpoUsingGET: typedCall<HpoParams>((c, p) => c.getHpo(p)),
  getIntactUsingGET: typedCall<IntactParams>((c, p) => c.getIntact(p)),
  getMoleculesUsingGET: typedCall<MoleculesParams>((c, p) => c.getMolecules(p)),
  getProteinsUsingGET: typedCall<ProteinsParams>((c, p) => c.getProteins(p)),
  getBioassaysUsingGET: typedCall<BioassaysParams>((c, p) => c.getBioassays(p)),
  getBioassaysUsingGET_1: typedCall<BioassaySidsParams>((c, p) => c.getBioassaySids(p)),
  getCompoundsUsingGET: typedCall<CompoundsParams>((c, p) => c.getCompounds(p)),
  getSubstancesUsingGET: typedCall<SubstancesParams>((c, p) => c.getSubstances(p)),
  getTargetsUsingGET: typedCall<TargetsParams>((c, p) => c.getTargets(p)),
};

function dispatch(client: CrossbarClient, operationId: string, params: QueryParams): Promise<unknown> {
  const operationCall = OPERATION_CALLS[operationId];
  return operationCall ? operationCall(client, params) : client.call(operationId, params);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQuery(parsed: Record<string, unknown>): QueryParams {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    } else if (Array.isArray(value)) {
      const items: (string | number)[] = [];
      for (const item of value) {
        if (typeof item === "string" || typeof item === "number") items.push(item);
      }
      query[key] = items;
    }
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CrossbarClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const inputSchema = paramsSchema(endpoint.operationId);
    const name = TOOL_NAMES[endpoint.operationId] ?? endpoint.operationId;
    const summary = TOOL_SUMMARIES[endpoint.operationId] ?? endpoint.operationId;
    return {
      name,
      description: `${summary} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = inputSchema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        try {
          return textResult(await dispatch(client, endpoint.operationId, toQuery(result.data)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CrossbarClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name.slice(0, MAX_ERROR_TEXT)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CrossbarClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CrossbarClient());
