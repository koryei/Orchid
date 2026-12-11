import { z } from "zod";
import { ApiError, CatalogClient, type CatalogSecretParameters, type ListParams } from "./client";
import { prepareInput, redactOutput } from "./guard";
import { truncate } from "./security";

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

/** Semantic MCP server exposing every operation of the Data Lake Analytics Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const GET = "GET";
/** Longest accepted catalog identifier. */
const MAX_NAME = 256;

/** Bounded identifier schema: no control characters, no traversal, no unbounded payloads. */
function segment(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_NAME)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .refine((value) => value !== "." && value !== "..", "Path traversal is not allowed")
    .describe(description);
}

const listQueryFields = {
  filter: z.string().max(2048).optional().describe("OData filter. Optional."),
  top: z.number().int().nonnegative().max(1_000_000).optional().describe("The number of items to return. Optional."),
  skip: z
    .number()
    .int()
    .nonnegative()
    .max(1_000_000)
    .optional()
    .describe("The number of items to skip over before returning elements. Optional."),
  expand: z
    .string()
    .max(2048)
    .optional()
    .describe("OData expansion: expand related resources in line with the retrieved resources. Optional."),
  select: z.string().max(2048).optional().describe("OData Select statement limiting the properties on each entry."),
  orderby: z.string().max(2048).optional().describe("OrderBy clause: comma-separated expressions, asc or desc."),
  count: z.boolean().optional().describe("When true, requests a count of the matching resources."),
} as const;

const secretBodySchema = z
  .object({
    password: z.string().min(1).max(4096).describe("The password for the secret to pass in."),
    uri: z.string().max(2048).optional().describe("The URI identifier for the secret in the format <hostname>:<port>."),
  })
  .strict();

/** One MCP tool row: the schema and handler are derived from it. */
interface ToolRow {
  readonly op: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
}

/** Invoke one SDK method for a row, given validated path values. */
type Call = (
  client: CatalogClient,
  values: readonly string[],
  query: ListParams,
  body: CatalogSecretParameters | undefined
) => Promise<unknown>;

function arg(values: readonly string[], index: number): string {
  const value = values[index];
  if (value === undefined) {
    throw new Error("Missing path parameter");
  }
  return value;
}

/** Path parameter names of a template, in order. */
function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** `Catalog_ListExternalDataSources` becomes `catalog_list_external_data_sources`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/^Catalog_/, "catalog_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

/** True when the path names a collection (its last segment is not a parameter). */
function isCollection(path: string): boolean {
  const parts = path.split("/").filter((part) => part !== "");
  return !(parts[parts.length - 1] ?? "").startsWith("{");
}

const D = "/catalog/usql/databases";
const DN = `${D}/{databaseName}`;
const SC = `${DN}/schemas`;
const SN = `${SC}/{schemaName}`;
const TN = `${SN}/tables/{tableName}`;
const SEC = `${DN}/secrets/{secretName}`;
const ASM = `${DN}/assemblies`;
const CRED = `${DN}/credentials`;
const EXT = `${DN}/externaldatasources`;
const PROC = `${SN}/procedures`;
const TABLES = `${SN}/tables`;
const PART = `${TN}/partitions`;
const STAT = `${TN}/statistics`;
const TTYPE = `${SN}/tabletypes`;
const TVF = `${SN}/tablevaluedfunctions`;
const VIEWS = `${SN}/views`;

const ROWS: readonly ToolRow[] = [
  { op: "Catalog_ListDatabases", method: GET, path: D, description: "Retrieves the list of databases from the Data Lake Analytics catalog." },
  { op: "Catalog_GetDatabase", method: GET, path: DN, description: "Retrieves the specified database from the Data Lake Analytics catalog." },
  { op: "Catalog_ListAssemblies", method: GET, path: ASM, description: "Retrieves the list of assemblies from the Data Lake Analytics catalog." },
  { op: "Catalog_GetAssembly", method: GET, path: `${ASM}/{assemblyName}`, description: "Retrieves the specified assembly from the Data Lake Analytics catalog." },
  { op: "Catalog_ListCredentials", method: GET, path: CRED, description: "Retrieves the list of credentials from the Data Lake Analytics catalog." },
  { op: "Catalog_GetCredential", method: GET, path: `${CRED}/{credentialName}`, description: "Retrieves the specified credential from the Data Lake Analytics catalog." },
  { op: "Catalog_ListExternalDataSources", method: GET, path: EXT, description: "Retrieves the list of external data sources from the Data Lake Analytics catalog." },
  { op: "Catalog_GetExternalDataSource", method: GET, path: `${EXT}/{externalDataSourceName}`, description: "Retrieves the specified external data source from the catalog." },
  { op: "Catalog_ListSchemas", method: GET, path: SC, description: "Retrieves the list of schemas from the Data Lake Analytics catalog." },
  { op: "Catalog_GetSchema", method: GET, path: SN, description: "Retrieves the specified schema from the Data Lake Analytics catalog." },
  { op: "Catalog_ListProcedures", method: GET, path: PROC, description: "Retrieves the list of procedures from the Data Lake Analytics catalog." },
  { op: "Catalog_GetProcedure", method: GET, path: `${PROC}/{procedureName}`, description: "Retrieves the specified procedure from the Data Lake Analytics catalog." },
  { op: "Catalog_ListTables", method: GET, path: TABLES, description: "Retrieves the list of tables from the Data Lake Analytics catalog." },
  { op: "Catalog_GetTable", method: GET, path: TN, description: "Retrieves the specified table from the Data Lake Analytics catalog." },
  { op: "Catalog_ListTablePartitions", method: GET, path: PART, description: "Retrieves the list of table partitions from the Data Lake Analytics catalog." },
  { op: "Catalog_GetTablePartition", method: GET, path: `${PART}/{partitionName}`, description: "Retrieves the specified table partition from the catalog." },
  { op: "Catalog_ListTableStatistics", method: GET, path: STAT, description: "Retrieves the list of table statistics from the Data Lake Analytics catalog." },
  { op: "Catalog_GetTableStatistic", method: GET, path: `${STAT}/{statisticsName}`, description: "Retrieves the specified table statistics from the catalog." },
  { op: "Catalog_ListTableTypes", method: GET, path: TTYPE, description: "Retrieves the list of table types from the Data Lake Analytics catalog." },
  { op: "Catalog_GetTableType", method: GET, path: `${TTYPE}/{tableTypeName}`, description: "Retrieves the specified table type from the Data Lake Analytics catalog." },
  { op: "Catalog_ListTableValuedFunctions", method: GET, path: TVF, description: "Retrieves the list of table valued functions from the catalog." },
  { op: "Catalog_GetTableValuedFunction", method: GET, path: `${TVF}/{tableValuedFunctionName}`, description: "Retrieves the specified table valued function from the catalog." },
  { op: "Catalog_ListTypes", method: GET, path: `${SN}/types`, description: "Retrieves the list of types within the specified database and schema." },
  { op: "Catalog_ListViews", method: GET, path: VIEWS, description: "Retrieves the list of views from the Data Lake Analytics catalog." },
  { op: "Catalog_GetView", method: GET, path: `${VIEWS}/{viewName}`, description: "Retrieves the specified view from the Data Lake Analytics catalog." },
  { op: "Catalog_DeleteAllSecrets", method: "DELETE", path: `${DN}/secrets`, description: "Deletes all secrets in the specified database." },
  { op: "Catalog_DeleteSecret", method: "DELETE", path: SEC, description: "Deletes the specified secret in the specified database." },
  { op: "Catalog_GetSecret", method: GET, path: SEC, description: "Gets the specified secret in the specified database." },
  { op: "Catalog_UpdateSecret", method: "PATCH", path: SEC, description: "Modifies the specified secret for use with external data sources." },
  { op: "Catalog_CreateSecret", method: "PUT", path: SEC, description: "Creates the specified secret for use with external data sources." },
];

const CALLS: Readonly<Record<string, Call>> = {
  Catalog_ListDatabases: (c, _v, q) => c.listDatabases(q),
  Catalog_GetDatabase: (c, v) => c.getDatabase(arg(v, 0)),
  Catalog_ListAssemblies: (c, v, q) => c.listAssemblies(arg(v, 0), q),
  Catalog_GetAssembly: (c, v) => c.getAssembly(arg(v, 0), arg(v, 1)),
  Catalog_ListCredentials: (c, v, q) => c.listCredentials(arg(v, 0), q),
  Catalog_GetCredential: (c, v) => c.getCredential(arg(v, 0), arg(v, 1)),
  Catalog_ListExternalDataSources: (c, v, q) => c.listExternalDataSources(arg(v, 0), q),
  Catalog_GetExternalDataSource: (c, v) => c.getExternalDataSource(arg(v, 0), arg(v, 1)),
  Catalog_ListSchemas: (c, v, q) => c.listSchemas(arg(v, 0), q),
  Catalog_GetSchema: (c, v) => c.getSchema(arg(v, 0), arg(v, 1)),
  Catalog_ListProcedures: (c, v, q) => c.listProcedures(arg(v, 0), arg(v, 1), q),
  Catalog_GetProcedure: (c, v) => c.getProcedure(arg(v, 0), arg(v, 1), arg(v, 2)),
  Catalog_ListTables: (c, v, q) => c.listTables(arg(v, 0), arg(v, 1), q),
  Catalog_GetTable: (c, v) => c.getTable(arg(v, 0), arg(v, 1), arg(v, 2)),
  Catalog_ListTablePartitions: (c, v, q) => c.listTablePartitions(arg(v, 0), arg(v, 1), arg(v, 2), q),
  Catalog_GetTablePartition: (c, v) => c.getTablePartition(arg(v, 0), arg(v, 1), arg(v, 2), arg(v, 3)),
  Catalog_ListTableStatistics: (c, v, q) => c.listTableStatistics(arg(v, 0), arg(v, 1), arg(v, 2), q),
  Catalog_GetTableStatistic: (c, v) => c.getTableStatistic(arg(v, 0), arg(v, 1), arg(v, 2), arg(v, 3)),
  Catalog_ListTableTypes: (c, v, q) => c.listTableTypes(arg(v, 0), arg(v, 1), q),
  Catalog_GetTableType: (c, v) => c.getTableType(arg(v, 0), arg(v, 1), arg(v, 2)),
  Catalog_ListTableValuedFunctions: (c, v, q) => c.listTableValuedFunctions(arg(v, 0), arg(v, 1), q),
  Catalog_GetTableValuedFunction: (c, v) => c.getTableValuedFunction(arg(v, 0), arg(v, 1), arg(v, 2)),
  Catalog_ListTypes: (c, v, q) => c.listTypes(arg(v, 0), arg(v, 1), q),
  Catalog_ListViews: (c, v, q) => c.listViews(arg(v, 0), arg(v, 1), q),
  Catalog_GetView: (c, v) => c.getView(arg(v, 0), arg(v, 1), arg(v, 2)),
  Catalog_DeleteAllSecrets: (c, v) => c.deleteAllSecrets(arg(v, 0)),
  Catalog_DeleteSecret: (c, v) => c.deleteSecret(arg(v, 0), arg(v, 1)),
  Catalog_GetSecret: (c, v) => c.getSecret(arg(v, 0), arg(v, 1)),
  Catalog_UpdateSecret: (c, v, _q, b) => c.updateSecret(arg(v, 0), arg(v, 1), requireBody(b)),
  Catalog_CreateSecret: (c, v, _q, b) => c.createSecret(arg(v, 0), arg(v, 1), requireBody(b)),
};

function requireBody(body: CatalogSecretParameters | undefined): CatalogSecretParameters {
  if (body === undefined) {
    throw new Error("Missing secret body");
  }
  return body;
}

/** Project the validated tool input onto the SDK list parameters. */
function toListParams(parsed: Record<string, unknown>): ListParams {
  const filter = typeof parsed.filter === "string" ? parsed.filter : undefined;
  const expand = typeof parsed.expand === "string" ? parsed.expand : undefined;
  const select = typeof parsed.select === "string" ? parsed.select : undefined;
  const orderby = typeof parsed.orderby === "string" ? parsed.orderby : undefined;
  const top = typeof parsed.top === "number" ? parsed.top : undefined;
  const skip = typeof parsed.skip === "number" ? parsed.skip : undefined;
  const count = typeof parsed.count === "boolean" ? parsed.count : undefined;
  return { filter, expand, select, orderby, top, skip, count };
}

function textResult(data: unknown): McpToolResult {
  const safe = redactOutput(data);
  const text = typeof safe === "string" ? safe : JSON.stringify(safe);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

/** Build a tool error that never echoes a credential or an unbounded message. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = truncate(raw.replace(/(Bearer\s+)\S+/gi, "$1[REDACTED]"), 300);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Schema for one row, generated from its path parameters and method. */
function schemaFor(row: ToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = segment(`The ${name} path parameter.`);
  }
  if (row.method === "PUT" || row.method === "PATCH") {
    shape.body = secretBodySchema.describe("The parameters required to create or modify the secret.");
  } else if (row.method === GET && isCollection(row.path)) {
    Object.assign(shape, listQueryFields);
  }
  return z.object(shape).strict();
}

function isSecretBody(value: unknown): value is CatalogSecretParameters {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.password === "string" && (record.uri === undefined || typeof record.uri === "string");
}

async function execute(
  client: CatalogClient,
  row: ToolRow,
  schema: z.ZodTypeAny,
  input: unknown
): Promise<McpToolResult> {
  const prepared = prepareInput(input);
  if (!prepared.ok) {
    return errorResult(new Error(prepared.error ?? "Invalid input"));
  }
  const parsed = schema.safeParse(prepared.value);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const data = parsed.data as Record<string, unknown>;
  const values = pathParams(row.path).map((name) => {
    const value = data[name];
    return typeof value === "string" ? value : "";
  });
  const body = isSecretBody(data.body) ? data.body : undefined;
  const call = CALLS[row.op];
  if (call === undefined) {
    return errorResult(new Error("Unknown operation"));
  }
  try {
    return textResult(await call(client, values, toListParams(data), body));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CatalogClient): readonly McpTool[] {
  return ROWS.map((row) => {
    const schema = schemaFor(row);
    return {
      name: toolName(row.op),
      description: row.description,
      method: row.method,
      path: row.path,
      operationId: row.op,
      inputSchema: schema,
      handler: (input: unknown) => execute(client, row, schema, input),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CatalogClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${truncate(name, 64)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CatalogClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CatalogClient());
