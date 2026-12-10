import { z } from "zod";
import { ApiError, OrchidClient, type JsonObject, type ResourceApi } from "./client";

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

/** Semantic MCP server exposing every operation of the Apideck POS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-pos-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const bodySchema = z.record(z.string(), z.unknown()).describe("Resource payload");

const listSchema = z
  .object({
    cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
    limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
    raw: z.boolean().optional().describe("Include the raw upstream response"),
    fields: z.string().min(1).optional().describe("Comma-separated field projection"),
    locationId: z.string().min(1).optional().describe("Filter orders by location id"),
  })
  .strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("ID of the record you are acting upon"),
    raw: z.boolean().optional().describe("Include the raw upstream response"),
    fields: z.string().min(1).optional().describe("Comma-separated field projection"),
    modifierGroupId: z
      .string()
      .min(1)
      .optional()
      .describe("Filter modifiers by modifier group id"),
  })
  .strict();

const addSchema = z
  .object({
    body: bodySchema,
    raw: z.boolean().optional().describe("Include the raw upstream response"),
  })
  .strict();

const updateSchema = z
  .object({
    id: z.string().min(1).describe("ID of the record you are acting upon"),
    body: bodySchema,
    raw: z.boolean().optional().describe("Include the raw upstream response"),
  })
  .strict();

const paySchema = z
  .object({
    id: z.string().min(1).describe("ID of the order to pay"),
    body: bodySchema,
    raw: z.boolean().optional().describe("Include the raw upstream response"),
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ResourceDef {
  readonly key: keyof OrchidClient;
  readonly slug: string;
  readonly label: string;
  readonly base: string;
  readonly plural: string;
}

const RESOURCES: readonly ResourceDef[] = [
  { key: "items", slug: "items", label: "Item", base: "/pos/items", plural: "items" },
  { key: "locations", slug: "locations", label: "Location", base: "/pos/locations", plural: "locations" },
  { key: "merchants", slug: "merchants", label: "Merchant", base: "/pos/merchants", plural: "merchants" },
  {
    key: "modifierGroups",
    slug: "modifier_groups",
    label: "Modifier Group",
    base: "/pos/modifier-groups",
    plural: "modifier groups",
  },
  { key: "modifiers", slug: "modifiers", label: "Modifier", base: "/pos/modifiers", plural: "modifiers" },
  {
    key: "orderTypes",
    slug: "order_types",
    label: "Order Type",
    base: "/pos/order-types",
    plural: "order types",
  },
  { key: "orders", slug: "orders", label: "Order", base: "/pos/orders", plural: "orders" },
  { key: "payments", slug: "payments", label: "Payment", base: "/pos/payments", plural: "payments" },
  { key: "tenders", slug: "tenders", label: "Tender", base: "/pos/tenders", plural: "tenders" },
];

function resourceApi(client: OrchidClient, key: keyof OrchidClient): ResourceApi {
  return client[key] as ResourceApi;
}

function resourceTools(client: OrchidClient, def: ResourceDef): McpTool[] {
  const api = resourceApi(client, def.key);
  return [
    {
      name: `${def.slug}_all`,
      description: `List ${def.plural} (GET ${def.base}).`,
      method: "GET",
      path: def.base,
      operationId: `${def.key}All`,
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => api.all(parsed)),
    },
    {
      name: `${def.slug}_add`,
      description: `Create a ${def.label} (POST ${def.base}).`,
      method: "POST",
      path: def.base,
      operationId: `${def.key}Add`,
      inputSchema: addSchema,
      handler: (input) => run(addSchema, input, async (parsed) => api.add(parsed)),
    },
    {
      name: `${def.slug}_one`,
      description: `Get a ${def.label} by id (GET ${def.base}/{id}).`,
      method: "GET",
      path: `${def.base}/{id}`,
      operationId: `${def.key}One`,
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => api.one(parsed)),
    },
    {
      name: `${def.slug}_update`,
      description: `Update a ${def.label} (PATCH ${def.base}/{id}).`,
      method: "PATCH",
      path: `${def.base}/{id}`,
      operationId: `${def.key}Update`,
      inputSchema: updateSchema,
      handler: (input) => run(updateSchema, input, async (parsed) => api.update(parsed)),
    },
    {
      name: `${def.slug}_delete`,
      description: `Delete a ${def.label} (DELETE ${def.base}/{id}).`,
      method: "DELETE",
      path: `${def.base}/{id}`,
      operationId: `${def.key}Delete`,
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => api.delete(parsed)),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const def of RESOURCES) {
    tools.push(...resourceTools(client, def));
  }
  tools.push({
    name: "orders_pay",
    description: "Pay an order (POST /pos/orders/{id}/pay).",
    method: "POST",
    path: "/pos/orders/{id}/pay",
    operationId: "ordersPay",
    inputSchema: paySchema,
    handler: (input) =>
      run(paySchema, input, async (parsed) =>
        client.payOrder({ id: parsed.id, body: parsed.body as JsonObject, raw: parsed.raw })
      ),
  });
  return tools;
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
