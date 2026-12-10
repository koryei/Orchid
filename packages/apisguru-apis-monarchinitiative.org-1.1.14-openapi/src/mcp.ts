import { z } from "zod";
import {
  ApiError,
  BioLinkClient,
  OPERATIONS,
  type ClientOptions,
  type OperationId,
  type OperationSpec,
  type PathParams,
  type QueryParams,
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

/** Semantic MCP server exposing every operation of the BioLink API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-monarchinitiative.org-1.1.14-openapi";
const SERVER_VERSION = "1.1.14";

const BOOLEAN_QUERY = new Set<string>([
  "direct",
  "direct_taxon",
  "distinct_counts",
  "entail",
  "exclude_automatic_assertions",
  "exclude_groups",
  "facet",
  "fetch_objects",
  "get_association_counts",
  "include_abbreviation",
  "include_acronym",
  "include_ancestors",
  "include_descendants",
  "include_eqs",
  "include_meta",
  "include_numbers",
  "is_feature_set",
  "is_publication",
  "longest_only",
  "minimal_tokenizer",
  "unselect_evidence",
  "use_compact_associations",
]);

const INTEGER_QUERY = new Set<string>(["depth", "limit", "page", "per_page", "rows", "start"]);

const ARRAY_QUERY = new Set<string>([
  "absent_id",
  "background",
  "boost_fx",
  "boost_q",
  "category",
  "cnode",
  "evidence",
  "exclude_category",
  "facet_fields",
  "fq",
  "id",
  "label",
  "prefix",
  "query_id",
  "ref_id",
  "relation",
  "relationship_type",
  "slim",
  "subject",
  "taxon",
]);

const ENUM_QUERY = new Map<string, readonly string[]>([
  ["association_type", ["causal", "non_causal", "both"]],
  ["direction", ["INCOMING", "OUTGOING", "BOTH"]],
  ["graph", ["data", "ontology"]],
  [
    "graph_type",
    ["neighborhood_graph", "neighborhood_limited_graph", "regulates_transitivity_graph", "topology_graph"],
  ],
  ["homology_type", ["P", "O", "LDO"]],
  ["metric", ["jaccard", "phenodigm", "resnik", "simGIC", "symmetric_resnik"]],
  ["relationship_type", ["involved_in", "involved_in_regulation_of", "acts_upstream_of_or_within"]],
]);

function queryField(name: string): z.ZodTypeAny {
  if (ARRAY_QUERY.has(name)) return z.array(z.string());
  const enumValues = ENUM_QUERY.get(name);
  if (enumValues && enumValues.length === 2) {
    return z.enum([enumValues[0] as string, enumValues[1] as string]);
  }
  if (enumValues && enumValues.length > 0) {
    return z.string().refine((value) => enumValues.includes(value), {
      message: `must be one of: ${enumValues.join(", ")}`,
    });
  }
  if (BOOLEAN_QUERY.has(name)) return z.boolean();
  if (INTEGER_QUERY.has(name)) return z.number().int();
  return z.string();
}

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

function buildInputSchema(op: OperationSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(op.path)) {
    pathShape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  if (Object.keys(pathShape).length > 0) {
    shape.path = z.object(pathShape).strict();
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const name of op.queryParams) {
    queryShape[name] = queryField(name).optional();
  }
  if (Object.keys(queryShape).length > 0) {
    shape.query = z.object(queryShape).strict().optional();
  }
  if (op.hasBody) {
    shape.body = z.unknown().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ParsedInput {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

function toTool(client: BioLinkClient, op: OperationSpec): McpTool {
  const inputSchema = buildInputSchema(op);
  return {
    name: op.operationId,
    description: `${op.method} ${op.path} on the Monarch Initiative BioLink API.`,
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
      }
      const data = parsed.data as ParsedInput;
      try {
        const result = await client.call(op.operationId as OperationId, {
          path: data.path,
          query: data.query,
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BioLinkClient): readonly McpTool[] {
  return OPERATIONS.map((op) => toTool(client, op));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BioLinkClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BioLinkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BioLinkClient());

export type { ClientOptions };
