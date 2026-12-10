import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CustomerSupportCustomer,
  type ListParams,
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

/** Semantic MCP server exposing every operation of the Customer Support API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-customer-support-9.5.0-openapi";
const SERVER_VERSION = "9.5.0";

const addressSchema = z
  .object({
    id: z.string().optional(),
    type: z
      .enum(["primary", "secondary", "home", "office", "shipping", "billing", "other"])
      .optional(),
    string: z.string().optional(),
    name: z.string().optional(),
    line1: z.string().optional(),
    line2: z.string().optional(),
    line3: z.string().optional(),
    line4: z.string().optional(),
    street_number: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    country: z.string().optional(),
    latitude: z.string().optional(),
    longitude: z.string().optional(),
    county: z.string().optional(),
    contact_name: z.string().optional(),
    salutation: z.string().optional(),
    phone_number: z.string().optional(),
    fax: z.string().optional(),
    email: z.string().optional(),
    website: z.string().optional(),
    row_version: z.string().optional(),
  })
  .strict();

const bankAccountSchema = z
  .object({
    account_number: z.string().optional(),
    account_name: z.string().optional(),
    account_type: z.enum(["bank_account", "credit_card", "other"]).optional(),
    iban: z.string().optional(),
    bic: z.string().optional(),
    bsb_number: z.string().optional(),
    branch_identifier: z.string().optional(),
    bank_code: z.string().optional(),
    currency: z.string().optional(),
  })
  .strict();

const emailSchema = z
  .object({
    id: z.string().optional(),
    email: z.string().min(1),
    type: z.enum(["primary", "secondary", "work", "personal", "billing", "other"]).optional(),
  })
  .strict();

const phoneNumberSchema = z
  .object({
    id: z.string().optional(),
    country_code: z.string().optional(),
    area_code: z.string().optional(),
    number: z.string().min(1),
    extension: z.string().optional(),
    type: z
      .enum([
        "primary",
        "secondary",
        "home",
        "work",
        "office",
        "mobile",
        "assistant",
        "fax",
        "direct-dial-in",
        "personal",
        "other",
      ])
      .optional(),
  })
  .strict();

const customerSchema = z
  .object({
    id: z.string().optional(),
    company_name: z.string().optional(),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    individual: z.boolean().optional(),
    addresses: z.array(addressSchema).optional(),
    bank_accounts: bankAccountSchema.optional(),
    currency: z.string().optional(),
    emails: z.array(emailSchema).optional(),
    phone_numbers: z.array(phoneNumberSchema).optional(),
    notes: z.string().optional(),
    tax_number: z.string().optional(),
    status: z.enum(["active", "archived", "gdpr-erasure-request", "unknown"]).optional(),
  })
  .strict();

const headerParams = {
  raw: z.boolean().optional().describe("Include the raw connector response for debugging"),
  serviceId: z
    .string()
    .min(1)
    .optional()
    .describe("Connector service id when a consumer has several integrations"),
};

const listSchema = z
  .object({
    ...headerParams,
    cursor: z.string().optional().describe("Cursor from meta.cursors.next of a previous page"),
    limit: z.number().int().min(1).max(200).optional().describe("Page size, 1 to 200 (default 20)"),
    fields: z
      .string()
      .optional()
      .describe("Comma separated field projection, e.g. id,updated_at,addresses.city"),
  })
  .strict();

const createSchema = z
  .object({
    ...headerParams,
    customer: customerSchema.describe("Customer to create"),
  })
  .strict();

const idSchema = z
  .object({
    ...headerParams,
    id: z.string().min(1).describe("ID of the customer record"),
    fields: z.string().optional().describe("Comma separated field projection"),
  })
  .strict();

const updateSchema = z
  .object({
    ...headerParams,
    id: z.string().min(1).describe("ID of the customer record"),
    customer: customerSchema.describe("Customer fields to update"),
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

function toListParams(parsed: z.infer<typeof listSchema>): ListParams {
  const params: { cursor?: string; limit?: number; fields?: string; raw?: boolean } = {};
  if (parsed.cursor !== undefined) params.cursor = parsed.cursor;
  if (parsed.limit !== undefined) params.limit = parsed.limit;
  if (parsed.fields !== undefined) params.fields = parsed.fields;
  if (parsed.raw !== undefined) params.raw = parsed.raw;
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "customer_support_customers_all",
      description:
        "List Customer Support customers with cursor pagination from GET /customer-support/customers.",
      method: "GET",
      path: "/customer-support/customers",
      operationId: "customersAll",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.customersAll(toListParams(parsed), {
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "customer_support_customers_add",
      description: "Create a Customer Support customer via POST /customer-support/customers.",
      method: "POST",
      path: "/customer-support/customers",
      operationId: "customersAdd",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.customersAdd(parsed.customer as CustomerSupportCustomer, {
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "customer_support_customers_delete",
      description:
        "Delete a Customer Support customer by id via DELETE /customer-support/customers/{id}.",
      method: "DELETE",
      path: "/customer-support/customers/{id}",
      operationId: "customersDelete",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed) =>
          client.customersDelete(parsed.id, { raw: parsed.raw, serviceId: parsed.serviceId })
        ),
    },
    {
      name: "customer_support_customers_one",
      description: "Fetch one Customer Support customer by id via GET /customer-support/customers/{id}.",
      method: "GET",
      path: "/customer-support/customers/{id}",
      operationId: "customersOne",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed) =>
          client.customersOne(
            parsed.id,
            parsed.fields === undefined ? {} : { fields: parsed.fields },
            { raw: parsed.raw, serviceId: parsed.serviceId }
          )
        ),
    },
    {
      name: "customer_support_customers_update",
      description:
        "Update a Customer Support customer by id via PATCH /customer-support/customers/{id}.",
      method: "PATCH",
      path: "/customer-support/customers/{id}",
      operationId: "customersUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.customersUpdate(parsed.id, parsed.customer as CustomerSupportCustomer, {
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
  ];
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
