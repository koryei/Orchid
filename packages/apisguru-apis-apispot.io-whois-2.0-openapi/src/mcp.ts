import { z } from "zod";
import { ApiError, BulkWhoisClient, type Batch, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Bulk WHOIS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apispot.io-whois-2.0-openapi";
const SERVER_VERSION = "2.0";

/** Domain name segment shared by the domain endpoints. */
const domainSchema = z
  .string()
  .min(3)
  .max(253)
  .regex(
    /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/,
    "domain must be a valid DNS name like example.com"
  )
  .describe("Domain name, for example example.com");

/** Batch identifier path parameter. */
const idSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "id must be a plain identifier")
  .describe("Batch ID");

const formatSchema = z.enum(["raw", "formatted", "json"]).describe("Response format");

const emptySchema = z.object({}).strict();

const batchIdSchema = z.object({ id: idSchema }).strict();

const domainSchemaObject = z.object({ domain: domainSchema }).strict();

const whoisSchema = z
  .object({ domain: domainSchema, format: formatSchema.optional() })
  .strict();

const createBatchSchema = z
  .object({
    operation: z.enum(["whois", "check"]).describe("Operation applied to every domain"),
    domains: z
      .array(domainSchema)
      .min(1)
      .max(10_000)
      .describe("Domains to process in this batch"),
    options: z
      .object({ format: formatSchema.optional() })
      .strict()
      .optional()
      .describe("Options applied to every item of the batch"),
  })
  .strict();

const queryDbSchema = z
  .object({
    query: z.string().min(1).max(512).describe("Query string: contact name, DNS, domain and so on"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BulkWhoisClient): readonly McpTool[] {
  return [
    {
      name: "get_batches",
      description:
        "List the batches of the account with their status and progress from GET /batch.",
      method: "GET",
      path: "/batch",
      operationId: "getBatches",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getBatches()),
    },
    {
      name: "create_batch",
      description:
        "Create a batch that runs WHOIS or availability checks for many domains at once; the batch is processed asynchronously and can be polled with get_batch (POST /batch).",
      method: "POST",
      path: "/batch",
      operationId: "createBatch",
      inputSchema: createBatchSchema,
      handler: (input) =>
        run(createBatchSchema, input, async (parsed): Promise<Batch> =>
          client.createBatch({
            operation: parsed.operation,
            domains: parsed.domains,
            ...(parsed.options ? { options: parsed.options } : {}),
          })
        ),
    },
    {
      name: "delete_batch",
      description: "Delete a batch and its stored results by ID (DELETE /batch/{id}).",
      method: "DELETE",
      path: "/batch/{id}",
      operationId: "deleteBatch",
      inputSchema: batchIdSchema,
      handler: (input) =>
        run(batchIdSchema, input, async (parsed) => {
          await client.deleteBatch(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_batch",
      description:
        "Read one batch by ID, including its current status and the results completed so far (GET /batch/{id}).",
      method: "GET",
      path: "/batch/{id}",
      operationId: "getBatch",
      inputSchema: batchIdSchema,
      handler: (input) =>
        run(batchIdSchema, input, async (parsed): Promise<Batch> => client.getBatch(parsed.id)),
    },
    {
      name: "query_db",
      description:
        "Query the domain database by contact name, DNS record, domain or any other indexed value (GET /db).",
      method: "GET",
      path: "/db",
      operationId: "queryDb",
      inputSchema: queryDbSchema,
      handler: (input) =>
        run(queryDbSchema, input, async (parsed) => client.queryDb(parsed.query)),
    },
    {
      name: "check_domain",
      description:
        "Check whether a domain is available for registration (GET /domains/{domain}/check).",
      method: "GET",
      path: "/domains/{domain}/check",
      operationId: "checkDomain",
      inputSchema: domainSchemaObject,
      handler: (input) =>
        run(domainSchemaObject, input, async (parsed) => client.checkDomain(parsed.domain)),
    },
    {
      name: "domain_rank",
      description: "Read the authority rank of a domain (GET /domains/{domain}/rank).",
      method: "GET",
      path: "/domains/{domain}/rank",
      operationId: "domainRank",
      inputSchema: domainSchemaObject,
      handler: (input) =>
        run(domainSchemaObject, input, async (parsed) => client.domainRank(parsed.domain)),
    },
    {
      name: "whois",
      description:
        "Run a WHOIS query for a domain, optionally choosing the raw, formatted or JSON output (GET /domains/{domain}/whois).",
      method: "GET",
      path: "/domains/{domain}/whois",
      operationId: "whois",
      inputSchema: whoisSchema,
      handler: (input) =>
        run(whoisSchema, input, async (parsed) =>
          client.whois(parsed.domain, parsed.format ? { format: parsed.format } : {})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BulkWhoisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BulkWhoisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BulkWhoisClient());

export type { ClientOptions };
