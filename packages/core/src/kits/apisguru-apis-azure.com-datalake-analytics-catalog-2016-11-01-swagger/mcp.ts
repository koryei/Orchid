/**
 * Semantic MCP server of the Azure Data Lake Analytics catalog.
 *
 * Every tool is generated from the endpoint table: the tool name comes from
 * the operationId, the input schema from the path parameters of the template
 * plus the list, preview and body switches of the row, and the handler calls
 * the SDK method installed for that row.
 */
import { z } from "zod";
import { ROWS, type Operation } from "./endpoints";
import { ApiError, CatalogTransport } from "./transport";
import { assertSafeInput, redactSecrets, MAX_INPUT_DEPTH } from "./guards";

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

/** Semantic MCP server exposing every catalog operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** The SDK surface the tools dispatch through. */
export interface CatalogInvoker {
  call(row: Operation, args: readonly unknown[]): Promise<unknown>;
}

export const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger";
export const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted by every tool payload. */
export const MCP_MAX_INPUT_DEPTH = MAX_INPUT_DEPTH;

const NAME_PATTERN = /^[0-9a-zA-Z._ -]+$/;
const PATH_SEPARATOR_PATTERN = /[/\\\u0000-\u001f\u007f]/;

const listFields = {
  filter: z.string().max(2_048).optional().describe("OData filter expression"),
  top: z.number().int().min(1).optional().describe("The number of items to return"),
  skip: z.number().int().min(0).optional().describe("The number of items to skip"),
  select: z.string().max(2_048).optional().describe("OData select statement"),
  orderby: z.string().max(2_048).optional().describe("OData orderby clause"),
  count: z.boolean().optional().describe("Request a count of matching resources alongside the results"),
};

const basicField = {
  basic: z
    .boolean()
    .optional()
    .describe("When true only database, schema, table name and version are returned for each table"),
};

const previewFields = {
  maxRows: z.number().int().min(0).optional().describe("The maximum number of preview rows"),
  maxColumns: z.number().int().min(0).optional().describe("The maximum number of preview columns"),
};

const cascadeField = {
  cascade: z.boolean().optional().describe("Cascade the credential deletion to all dependent resources"),
};

const apiVersionField = {
  apiVersion: z
    .string()
    .max(64)
    .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}[0-9a-zA-Z.-]*$/, "Must be an API version such as 2016-11-01")
    .optional()
    .describe("Client API version override (defaults to 2016-11-01)"),
};

const aclTypeSchema = z.enum(["UserObj", "GroupObj", "Other", "User", "Group"]);
const permissionSchema = z.enum(["None", "Use", "Create", "Drop", "Alter", "Write", "All"]);
const principalIdSchema = z.string().uuid().describe("The Azure AD object ID of the user or group");

const grantFields = {
  aceType: aclTypeSchema.describe("The ACL entry type"),
  principalId: principalIdSchema,
  permission: permissionSchema.describe("The permission granted by the ACL entry"),
};

const revokeFields = {
  aceType: aclTypeSchema.describe("The ACL entry type"),
  principalId: principalIdSchema,
};

const secretFields = {
  password: z.string().min(1).max(2_048).describe("The password for the secret"),
  uri: z.string().max(2_048).optional().describe("The URI identifier for the secret, in the format host:port"),
};

/** Body fields of the operations that carry a JSON payload. */
const BODY_FIELDS: Readonly<Record<string, Readonly<Record<string, z.ZodTypeAny>>>> = {
  catalogUpdateCredential: {
    newPassword: z.string().max(2_048).optional().describe("The new password for the credential"),
    password: z.string().max(2_048).optional().describe("The current password for the credential"),
    uri: z.string().max(2_048).optional().describe("The URI identifier of the data source, in the format host:port"),
    userId: z.string().max(2_048).optional().describe("The object identifier of the user associated with the credential"),
  },
  catalogDeleteCredential: {
    password: z.string().max(2_048).optional().describe("The current password, required when not the account owner"),
  },
  catalogCreateCredential: {
    password: z.string().min(1).max(2_048).describe("The password for the credential"),
    uri: z.string().min(1).max(2_048).describe("The URI identifier of the data source, in the format host:port"),
    userId: z.string().min(1).max(2_048).describe("The object identifier of the user associated with the credential"),
  },
  catalogUpdateSecret: secretFields,
  catalogCreateSecret: secretFields,
  catalogGrantAcl: grantFields,
  catalogRevokeAcl: revokeFields,
  catalogGrantAclToDatabase: grantFields,
  catalogRevokeAclFromDatabase: revokeFields,
};

/** Messages returned for operations whose response body is empty. */
const EMPTY_MESSAGES: Readonly<Record<string, string>> = {
  catalogDeleteAllSecrets: "All secrets deleted",
};

/** `Catalog_ListDatabases` -> `catalog_list_databases`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `Catalog_ListDatabases` -> `List databases in the Azure Data Lake Analytics catalog.` */
export function describeOperation(operationId: string): string {
  const action = operationId.split("_").slice(1).join(" ");
  const words = action.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  const sentence = `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
  return `${sentence} in the Azure Data Lake Analytics catalog.`;
}

function pathParamSchema(name: string): z.ZodTypeAny {
  const label = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return z
    .string()
    .min(1)
    .max(256)
    .regex(NAME_PATTERN, "Must contain only letters, digits, dots, underscores, spaces and dashes")
    .refine((value) => !value.includes(".."), "Must not contain path traversal sequences")
    .refine(
      (value) => !PATH_SEPARATOR_PATTERN.test(value),
      "Must not contain path separators or control characters"
    )
    .describe(`The ${label} path parameter`);
}

/** Strict input schema of one operation row. */
export function buildInputSchema(row: Operation): z.ZodTypeAny {
  const shape = row[4];
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const name of row[1].match(/\{([^}]+)\}/g) ?? []) {
    const key = name.slice(1, -1);
    fields[key] = pathParamSchema(key);
  }
  const hasList = shape === "L" || shape.endsWith("L");
  if (hasList) {
    Object.assign(fields, listFields);
  }
  if (shape === "TL") {
    Object.assign(fields, basicField);
  }
  if (shape === "PV") {
    Object.assign(fields, previewFields);
  }
  if (shape.includes("B")) {
    Object.assign(fields, BODY_FIELDS[row[3]] ?? {});
  }
  if (shape === "PBC") {
    Object.assign(fields, cascadeField);
  }
  Object.assign(fields, apiVersionField);
  return z.object(fields).strict();
}

function pick(values: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (values[key] !== undefined) {
      out[key] = values[key];
    }
  }
  return out;
}

const LIST_KEYS = [...Object.keys(listFields), ...Object.keys(basicField), ...Object.keys(previewFields)];

function bodyOf(methodName: string, values: Record<string, unknown>): unknown {
  const fields = BODY_FIELDS[methodName];
  if (fields === undefined) {
    return undefined;
  }
  const body = pick(values, Object.keys(fields));
  return Object.keys(body).length === 0 ? undefined : body;
}

function argsOf(row: Operation, values: Record<string, unknown>): unknown[] {
  const shape = row[4];
  const args: unknown[] = [];
  for (const slot of row[1].match(/\{([^}]+)\}/g) ?? []) {
    args.push(values[slot.slice(1, -1)]);
  }
  if (shape === "L" || shape.endsWith("L") || shape === "PV") {
    args.push(pick(values, LIST_KEYS));
  }
  if (shape.includes("B")) {
    args.push(bodyOf(row[3], values));
    if (shape === "PBC") {
      args.push(values.cascade ?? false);
    }
  }
  args.push({ apiVersion: typeof values.apiVersion === "string" ? values.apiVersion : undefined });
  return args;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function emptyText(row: Operation): string {
  return EMPTY_MESSAGES[row[3]] ?? `${row[0]} ${row[1]} succeeded`;
}

/** Build one MCP tool from one endpoint row. */
export function buildTool(row: Operation, client: CatalogInvoker): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: toolName(row[2]),
    description: describeOperation(row[2]),
    method: row[0],
    path: row[1],
    operationId: row[2],
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let values: Record<string, unknown>;
      try {
        assertSafeInput(input);
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        values = parsed.data as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      try {
        const result = await client.call(row, argsOf(row, values));
        return result === undefined ? textResult(emptyText(row)) : textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CatalogInvoker): readonly McpTool[] {
  return ROWS.map((row) => buildTool(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CatalogInvoker): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

const defaultInvoker: CatalogInvoker = new CatalogTransport();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(defaultInvoker);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultInvoker);
