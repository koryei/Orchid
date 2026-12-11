import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResponse,
  type ClientOptions,
  type CrmParams,
  type JsonObject,
  type RecordParams,
  type UnifiedId,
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

/** Semantic MCP server exposing every operation of the Apideck CRM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-crm-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const deepValue = z.union([z.string(), z.number(), z.boolean()]);
const deepObject = z.record(z.string(), deepValue);
const jsonObject = z.record(z.string(), z.unknown());

const commonSchema = {
  raw: z.boolean().optional().describe("Include the raw downstream response for debugging"),
  consumerId: z.string().min(1).optional().describe("Apideck consumer id override"),
  serviceId: z.string().min(1).optional().describe("Connector service id override, e.g. pipedrive"),
};

const listSchema = z
  .object({
    ...commonSchema,
    cursor: z.string().min(1).optional().describe("Cursor from meta.cursors.next"),
    limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
    fields: z.string().min(1).optional().describe("Comma separated field projection, e.g. id,updated_at"),
    filter: deepObject.optional().describe("Deep-object filter[...] parameters"),
    sort: deepObject.optional().describe("Deep-object sort[...] parameters"),
    passThrough: deepObject.optional().describe("Deep-object pass_through[...] parameters"),
  })
  .strict();

const oneSchema = z
  .object({
    ...commonSchema,
    id: z.string().min(1).describe("ID of the record"),
    fields: z.string().min(1).optional().describe("Comma separated field projection"),
  })
  .strict();

const addSchema = z
  .object({
    ...commonSchema,
    body: jsonObject.describe("Resource payload matching the OpenAPI request body schema"),
  })
  .strict();

const updateSchema = z
  .object({
    ...commonSchema,
    id: z.string().min(1).describe("ID of the record"),
    body: jsonObject.describe("Partial resource payload to patch"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...commonSchema,
    id: z.string().min(1).describe("ID of the record"),
  })
  .strict();

/** The five REST shapes every Apideck CRM resource implements. */
type OperationKind = "list" | "add" | "one" | "update" | "delete";

/** Bound SDK surface of a single CRM resource. */
interface ResourceApi {
  readonly list: (params: CrmParams) => Promise<ApiResponse<JsonObject[]>>;
  readonly add: (body: JsonObject, params: RecordParams) => Promise<ApiResponse<UnifiedId>>;
  readonly one: (id: string, params: RecordParams) => Promise<ApiResponse<JsonObject>>;
  readonly update: (id: string, body: JsonObject, params: RecordParams) => Promise<ApiResponse<UnifiedId>>;
  readonly remove: (id: string, params: RecordParams) => Promise<ApiResponse<UnifiedId>>;
}

/** One row of the operation catalogue. */
interface OperationDef {
  readonly resource: string;
  readonly collection: string;
  readonly kind: OperationKind;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

const RESOURCES: readonly { readonly key: string; readonly route: string; readonly label: string }[] = [
  { key: "activities", route: "/crm/activities", label: "activity" },
  { key: "companies", route: "/crm/companies", label: "company" },
  { key: "contacts", route: "/crm/contacts", label: "contact" },
  { key: "leads", route: "/crm/leads", label: "lead" },
  { key: "notes", route: "/crm/notes", label: "note" },
  { key: "opportunities", route: "/crm/opportunities", label: "opportunity" },
  { key: "pipelines", route: "/crm/pipelines", label: "pipeline" },
  { key: "users", route: "/crm/users", label: "user" },
];

const KINDS: readonly { readonly kind: OperationKind; readonly suffix: string; readonly method: string; readonly verb: string }[] = [
  { kind: "list", suffix: "All", method: "GET", verb: "List" },
  { kind: "add", suffix: "Add", method: "POST", verb: "Create" },
  { kind: "one", suffix: "One", method: "GET", verb: "Get" },
  { kind: "update", suffix: "Update", method: "PATCH", verb: "Update" },
  { kind: "delete", suffix: "Delete", method: "DELETE", verb: "Delete" },
];

const OPERATIONS: readonly OperationDef[] = RESOURCES.flatMap((resource) =>
  KINDS.map((entry) => ({
    resource: resource.key,
    collection: resource.route,
    kind: entry.kind,
    method: entry.method,
    path: entry.kind === "list" || entry.kind === "add" ? resource.route : `${resource.route}/{id}`,
    operationId: `${resource.key}${entry.suffix}`,
    summary: `${entry.verb} ${resource.label}`,
  }))
);

function bindResource(client: OrchidClient, key: string): ResourceApi {
  const table: Record<string, ResourceApi> = {
    activities: {
      list: (params) => client.activitiesAll(params),
      add: (body, params) => client.activitiesAdd(body, params),
      one: (id, params) => client.activitiesOne(id, params),
      update: (id, body, params) => client.activitiesUpdate(id, body, params),
      remove: (id, params) => client.activitiesDelete(id, params),
    },
    companies: {
      list: (params) => client.companiesAll(params),
      add: (body, params) => client.companiesAdd(body, params),
      one: (id, params) => client.companiesOne(id, params),
      update: (id, body, params) => client.companiesUpdate(id, body, params),
      remove: (id, params) => client.companiesDelete(id, params),
    },
    contacts: {
      list: (params) => client.contactsAll(params),
      add: (body, params) => client.contactsAdd(body, params),
      one: (id, params) => client.contactsOne(id, params),
      update: (id, body, params) => client.contactsUpdate(id, body, params),
      remove: (id, params) => client.contactsDelete(id, params),
    },
    leads: {
      list: (params) => client.leadsAll(params),
      add: (body, params) => client.leadsAdd(body, params),
      one: (id, params) => client.leadsOne(id, params),
      update: (id, body, params) => client.leadsUpdate(id, body, params),
      remove: (id, params) => client.leadsDelete(id, params),
    },
    notes: {
      list: (params) => client.notesAll(params),
      add: (body, params) => client.notesAdd(body, params),
      one: (id, params) => client.notesOne(id, params),
      update: (id, body, params) => client.notesUpdate(id, body, params),
      remove: (id, params) => client.notesDelete(id, params),
    },
    opportunities: {
      list: (params) => client.opportunitiesAll(params),
      add: (body, params) => client.opportunitiesAdd(body, params),
      one: (id, params) => client.opportunitiesOne(id, params),
      update: (id, body, params) => client.opportunitiesUpdate(id, body, params),
      remove: (id, params) => client.opportunitiesDelete(id, params),
    },
    pipelines: {
      list: (params) => client.pipelinesAll(params),
      add: (body, params) => client.pipelinesAdd(body, params),
      one: (id, params) => client.pipelinesOne(id, params),
      update: (id, body, params) => client.pipelinesUpdate(id, body, params),
      remove: (id, params) => client.pipelinesDelete(id, params),
    },
    users: {
      list: (params) => client.usersAll(params),
      add: (body, params) => client.usersAdd(body, params),
      one: (id, params) => client.usersOne(id, params),
      update: (id, body, params) => client.usersUpdate(id, body, params),
      remove: (id, params) => client.usersDelete(id, params),
    },
  };
  const api = table[key];
  if (!api) {
    throw new Error(`Unknown CRM resource: ${key}`);
  }
  return api;
}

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

function runWith<Schema extends z.ZodType<unknown>, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(parsed.error));
  }
  return execute(parsed.data).then(textResult, errorResult);
}

function schemaFor(kind: OperationKind): z.ZodTypeAny {
  switch (kind) {
    case "list":
      return listSchema;
    case "add":
      return addSchema;
    case "one":
      return oneSchema;
    case "update":
      return updateSchema;
    default:
      return deleteSchema;
  }
}

function handlerFor(api: ResourceApi, kind: OperationKind): (input: unknown) => Promise<McpToolResult> {
  switch (kind) {
    case "list":
      return (input) => runWith(listSchema, input, (parsed) => api.list(parsed));
    case "add":
      return (input) => runWith(addSchema, input, (parsed) => api.add(parsed.body, parsed));
    case "one":
      return (input) => runWith(oneSchema, input, (parsed) => api.one(parsed.id, parsed));
    case "update":
      return (input) => runWith(updateSchema, input, (parsed) => api.update(parsed.id, parsed.body, parsed));
    default:
      return (input) => runWith(deleteSchema, input, (parsed) => api.remove(parsed.id, parsed));
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((op) => {
    const api = bindResource(client, op.resource);
    return {
      name: `${op.resource}_${op.kind}`,
      description: `${op.summary} (${op.method} ${op.path}) from the Apideck CRM API.`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schemaFor(op.kind),
      handler: handlerFor(api, op.kind),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
