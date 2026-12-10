/**
 * Semantic MCP server for the Amazon CloudSearch configuration service
 * (2011-02-01).
 *
 * Every OpenAPI operation (each action over both GET and POST) is exposed as
 * one MCP tool with a strict Zod input schema and an executable handler wired
 * to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudSearchClient,
  type JsonObject,
  type QueryParams,
  type QueryMethod,
} from "./client";

const domainNameSchema = z
  .string()
  .min(3)
  .max(28)
  .regex(/^[a-z][a-z0-9-]+$/, "Domain names must match [a-z][a-z0-9-]+")
  .describe("Name of the search domain, for example movies.");

const fieldNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9_]*$/, "Field names must match [a-z][a-z0-9_]*")
  .describe("Name of an index field or rank expression.");

const policySchema = z
  .string()
  .min(1)
  .describe("IAM access policy document (JSON string); maximum size 100 KB.");

const stemsSchema = z
  .string()
  .min(1)
  .describe('Stemming document, for example {"stems":{"people":"person"}}; maximum 500 KB.');

const stopwordsSchema = z
  .string()
  .min(1)
  .describe('Stopwords document, for example {"stopwords":["a","the"]}; maximum 10 KB.');

const synonymsSchema = z
  .string()
  .min(1)
  .describe('Synonyms document, for example {"synonyms":{"cat":["feline"]}}; maximum 100 KB.');

const indexFieldSchema = z
  .record(z.unknown())
  .describe(
    "Index field definition: IndexFieldName, IndexFieldType (uint | literal | text) and the matching options."
  );

const rankExpressionSchema = z
  .record(z.unknown())
  .describe("Named rank expression: RankName plus the RankExpression to evaluate.");

const domainNamesSchema = z
  .array(domainNameSchema)
  .optional()
  .describe("Limits the response to the specified search domains.");

const fieldNamesSchema = z
  .array(fieldNameSchema)
  .optional()
  .describe("Limits the response to the specified fields.");

const rankNamesSchema = z
  .array(fieldNameSchema)
  .optional()
  .describe("Limits the response to the specified rank expressions.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudSearchClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudSearchClient) => Promise<unknown>;
}

let sharedClient: CloudSearchClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudSearchClient {
  if (sharedClient === null) {
    sharedClient = new CloudSearchClient();
  }
  return sharedClient;
}

interface ActionDefinition {
  readonly action: string;
  readonly summary: string;
  readonly schema: z.ZodTypeAny;
}

const ACTION_DEFINITIONS: readonly ActionDefinition[] = [
  {
    action: "CreateDomain",
    summary: "Creates a new search domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DefineIndexField",
    summary: "Configures an index field for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, IndexField: indexFieldSchema }),
  },
  {
    action: "DefineRankExpression",
    summary: "Configures a rank expression for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, RankExpression: rankExpressionSchema }),
  },
  {
    action: "DeleteDomain",
    summary: "Permanently deletes a search domain and all of its data.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DeleteIndexField",
    summary: "Removes an index field from the search domain.",
    schema: z.object({ DomainName: domainNameSchema, IndexFieldName: fieldNameSchema }),
  },
  {
    action: "DeleteRankExpression",
    summary: "Removes a rank expression from the search domain.",
    schema: z.object({ DomainName: domainNameSchema, RankName: fieldNameSchema }),
  },
  {
    action: "DescribeAvailabilityOptions",
    summary: "Gets the availability options configured for a domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DescribeDefaultSearchField",
    summary: "Gets the default search field configured for the search domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DescribeDomains",
    summary: "Gets information about the search domains owned by this account.",
    schema: z.object({ DomainNames: domainNamesSchema }),
  },
  {
    action: "DescribeIndexFields",
    summary: "Gets information about the index fields configured for the domain.",
    schema: z.object({ DomainName: domainNameSchema, FieldNames: fieldNamesSchema }),
  },
  {
    action: "DescribeRankExpressions",
    summary: "Gets the rank expressions configured for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, RankNames: rankNamesSchema }),
  },
  {
    action: "DescribeServiceAccessPolicies",
    summary: "Gets the access policies that control access to the domain's services.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DescribeStemmingOptions",
    summary: "Gets the stemming dictionary configured for the search domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DescribeStopwordOptions",
    summary: "Gets the stopwords configured for the search domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "DescribeSynonymOptions",
    summary: "Gets the synonym dictionary configured for the search domain.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "IndexDocuments",
    summary: "Starts indexing documents with the latest text-processing options.",
    schema: z.object({ DomainName: domainNameSchema }),
  },
  {
    action: "UpdateAvailabilityOptions",
    summary: "Configures the Multi-AZ availability option for a domain.",
    schema: z.object({
      DomainName: domainNameSchema,
      MultiAZ: z.boolean().describe("True enables Multi-AZ, false disables it."),
    }),
  },
  {
    action: "UpdateDefaultSearchField",
    summary: "Configures the default search field for the search domain.",
    schema: z.object({
      DomainName: domainNameSchema,
      DefaultSearchField: z
        .string()
        .describe("Text field searched when a request does not name fields; empty searches all."),
    }),
  },
  {
    action: "UpdateServiceAccessPolicies",
    summary: "Configures the policies that control access to the domain's services.",
    schema: z.object({ DomainName: domainNameSchema, AccessPolicies: policySchema }),
  },
  {
    action: "UpdateStemmingOptions",
    summary: "Configures a stemming dictionary for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, Stems: stemsSchema }),
  },
  {
    action: "UpdateStopwordOptions",
    summary: "Configures stopwords for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, Stopwords: stopwordsSchema }),
  },
  {
    action: "UpdateSynonymOptions",
    summary: "Configures a synonym dictionary for the search domain.",
    schema: z.object({ DomainName: domainNameSchema, Synonyms: synonymsSchema }),
  },
];

const METHODS: readonly QueryMethod[] = ["GET", "POST"];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ACTION_DEFINITIONS.flatMap((definition) =>
  METHODS.map((method) => ({
    name: `${method}_${definition.action}`,
    description: `${definition.summary} Sent as an HTTP ${method} AWS Query request.`,
    method,
    path: `/#Action=${definition.action}`,
    inputSchema: definition.schema,
    handler: async (input: unknown, client?: CloudSearchClient): Promise<unknown> => {
      const parsed = definition.schema.parse(input) as QueryParams;
      const active = client ?? getSharedClient();
      return active.dispatch(method, definition.action, parsed);
    },
  }))
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudSearchClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
