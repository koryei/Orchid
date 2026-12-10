import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  RESOURCE_PATHS,
  type ClientOptions,
  type ResourceKey,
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

/** Semantic MCP server exposing every operation of the Apideck Accounting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-accounting-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const filterValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const filterSchema = z.record(z.string(), filterValueSchema);
const bodySchema = z.record(z.string(), z.unknown());

const headerFields = {
  consumerId: z
    .string()
    .min(1)
    .optional()
    .describe("Consumer id, overrides the client default (x-apideck-consumer-id)"),
  serviceId: z
    .string()
    .min(1)
    .optional()
    .describe("Service id of the connector to call (x-apideck-service-id)"),
};

const pagingFields = {
  raw: z.boolean().optional().describe("Include the raw downstream response"),
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
  fields: z.string().min(1).optional().describe("Comma separated response field allow-list"),
  filter: filterSchema.optional().describe("Apply filters (deepObject query parameter)"),
  passThrough: filterSchema
    .optional()
    .describe("Unmapped key/values forwarded downstream as query parameters"),
};

const readFields = {
  raw: z.boolean().optional().describe("Include the raw downstream response"),
  fields: z.string().min(1).optional().describe("Comma separated response field allow-list"),
};

const writeFields = {
  raw: z.boolean().optional().describe("Include the raw downstream response"),
};

const idField = z.string().min(1).describe("ID of the record");
const bodyField = bodySchema.describe("Record payload");

const listSchema = z.object({ ...pagingFields, ...headerFields }).strict();
const sortedListSchema = z
  .object({
    ...pagingFields,
    sort: filterSchema.optional().describe("Apply sorting (deepObject query parameter)"),
    ...headerFields,
  })
  .strict();
const readSchema = z.object({ ...readFields, ...headerFields }).strict();
const itemReadSchema = z.object({ id: idField, ...readFields, ...headerFields }).strict();
const createSchema = z.object({ body: bodyField, ...writeFields, ...headerFields }).strict();
const updateSchema = z
  .object({ id: idField, body: bodyField, ...writeFields, ...headerFields })
  .strict();
const deleteSchema = z.object({ id: idField, ...writeFields, ...headerFields }).strict();
const balanceSheetSchema = z
  .object({
    startDate: z.string().min(1).optional().describe("Filter by start date (YYYY-MM-DD)"),
    endDate: z.string().min(1).optional().describe("Filter by end date (YYYY-MM-DD)"),
    passThrough: filterSchema.optional().describe("Unmapped query parameters"),
    ...readFields,
    ...headerFields,
  })
  .strict();
const profitAndLossSchema = z
  .object({
    startDate: z.string().min(1).optional().describe("Filter by start date (YYYY-MM-DD)"),
    endDate: z.string().min(1).optional().describe("Filter by end date (YYYY-MM-DD)"),
    customerId: z.string().min(1).optional().describe("Filter by customer id"),
    passThrough: filterSchema.optional().describe("Unmapped query parameters"),
    ...readFields,
    ...headerFields,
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

interface HeaderArgs {
  consumerId?: string;
  serviceId?: string;
}

function headerArgs(parsed: HeaderArgs): HeaderArgs {
  const out: HeaderArgs = {};
  if (parsed.consumerId !== undefined) {
    out.consumerId = parsed.consumerId;
  }
  if (parsed.serviceId !== undefined) {
    out.serviceId = parsed.serviceId;
  }
  return out;
}

/** Per-resource semantic naming used by the generated MCP tools. */
const RESOURCE_META: Readonly<
  Record<ResourceKey, { readonly singular: string; readonly plural: string; readonly prefix: string }>
> = {
  bills: { singular: "Bill", plural: "Bills", prefix: "bills" },
  creditNotes: { singular: "Credit Note", plural: "Credit Notes", prefix: "credit_notes" },
  customers: { singular: "Customer", plural: "Customers", prefix: "customers" },
  invoiceItems: { singular: "Invoice Item", plural: "Invoice Items", prefix: "invoice_items" },
  invoices: { singular: "Invoice", plural: "Invoices", prefix: "invoices" },
  journalEntries: { singular: "Journal Entry", plural: "Journal Entries", prefix: "journal_entries" },
  ledgerAccounts: { singular: "Ledger Account", plural: "Ledger Accounts", prefix: "ledger_accounts" },
  payments: { singular: "Payment", plural: "Payments", prefix: "payments" },
  purchaseOrders: { singular: "Purchase Order", plural: "Purchase Orders", prefix: "purchase_orders" },
  suppliers: { singular: "Supplier", plural: "Suppliers", prefix: "suppliers" },
  taxRates: { singular: "Tax Rate", plural: "Tax Rates", prefix: "tax_rates" },
};

/** Resources whose list endpoint documents a `sort` deepObject parameter. */
const SORTABLE: ReadonlySet<ResourceKey> = new Set<ResourceKey>(["bills", "invoices"]);

function listTool(client: OrchidClient, key: ResourceKey): McpTool {
  const meta = RESOURCE_META[key];
  const path = RESOURCE_PATHS[key];
  const resource = client.resources[key];
  const common = {
    name: `${meta.prefix}_all`,
    description: `List ${meta.plural} (GET ${path}).`,
    method: "GET",
    path,
    operationId: `${key}All`,
  };
  if (SORTABLE.has(key)) {
    return {
      ...common,
      inputSchema: sortedListSchema,
      handler: (input) =>
        run(sortedListSchema, input, async (parsed) =>
          resource.all({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
            sort: parsed.sort,
            ...headerArgs(parsed),
          })
        ),
    };
  }
  return {
    ...common,
    inputSchema: listSchema,
    handler: (input) =>
      run(listSchema, input, async (parsed) =>
        resource.all({
          raw: parsed.raw,
          cursor: parsed.cursor,
          limit: parsed.limit,
          fields: parsed.fields,
          filter: parsed.filter,
          passThrough: parsed.passThrough,
          ...headerArgs(parsed),
        })
      ),
  };
}

function resourceTools(client: OrchidClient, key: ResourceKey): McpTool[] {
  const meta = RESOURCE_META[key];
  const path = RESOURCE_PATHS[key];
  const itemPath = `${path}/{id}`;
  const resource = client.resources[key];
  return [
    listTool(client, key),
    {
      name: `${meta.prefix}_add`,
      description: `Create a ${meta.singular} (POST ${path}).`,
      method: "POST",
      path,
      operationId: `${key}Add`,
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          resource.add(parsed.body, { raw: parsed.raw, ...headerArgs(parsed) })
        ),
    },
    {
      name: `${meta.prefix}_delete`,
      description: `Delete a ${meta.singular} (DELETE ${itemPath}).`,
      method: "DELETE",
      path: itemPath,
      operationId: `${key}Delete`,
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          resource.remove(parsed.id, { raw: parsed.raw, ...headerArgs(parsed) })
        ),
    },
    {
      name: `${meta.prefix}_one`,
      description: `Get a ${meta.singular} by id (GET ${itemPath}).`,
      method: "GET",
      path: itemPath,
      operationId: `${key}One`,
      inputSchema: itemReadSchema,
      handler: (input) =>
        run(itemReadSchema, input, async (parsed) =>
          resource.one(parsed.id, { raw: parsed.raw, fields: parsed.fields, ...headerArgs(parsed) })
        ),
    },
    {
      name: `${meta.prefix}_update`,
      description: `Update a ${meta.singular} (PATCH ${itemPath}).`,
      method: "PATCH",
      path: itemPath,
      operationId: `${key}Update`,
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          resource.update(parsed.id, parsed.body, {
            raw: parsed.raw,
            ...headerArgs(parsed),
          })
        ),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "balance_sheet_one",
      description: "Get the balance sheet report (GET /accounting/balance-sheet).",
      method: "GET",
      path: "/accounting/balance-sheet",
      operationId: "balanceSheetOne",
      inputSchema: balanceSheetSchema,
      handler: (input) =>
        run(balanceSheetSchema, input, async (parsed) =>
          client.balanceSheet(
            { startDate: parsed.startDate, endDate: parsed.endDate },
            { raw: parsed.raw, passThrough: parsed.passThrough, ...headerArgs(parsed) }
          )
        ),
    },
    {
      name: "company_info_one",
      description: "Get company info for the accounting connector (GET /accounting/company-info).",
      method: "GET",
      path: "/accounting/company-info",
      operationId: "companyInfoOne",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) =>
          client.companyInfo({ raw: parsed.raw, fields: parsed.fields, ...headerArgs(parsed) })
        ),
    },
    {
      name: "profit_and_loss_one",
      description: "Get the profit and loss report (GET /accounting/profit-and-loss).",
      method: "GET",
      path: "/accounting/profit-and-loss",
      operationId: "profitAndLossOne",
      inputSchema: profitAndLossSchema,
      handler: (input) =>
        run(profitAndLossSchema, input, async (parsed) =>
          client.profitAndLoss(
            { startDate: parsed.startDate, endDate: parsed.endDate, customerId: parsed.customerId },
            {
              raw: parsed.raw,
              fields: parsed.fields,
              passThrough: parsed.passThrough,
              ...headerArgs(parsed),
            }
          )
        ),
    },
  ];

  for (const key of Object.keys(RESOURCE_PATHS) as ResourceKey[]) {
    tools.push(...resourceTools(client, key));
  }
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

export type { ClientOptions };
