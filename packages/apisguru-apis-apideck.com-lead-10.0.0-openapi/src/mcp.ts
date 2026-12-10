import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Lead } from "./client";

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

/** Semantic MCP server exposing every operation of the Apideck Lead API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-lead-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const sharedOptions = {
  raw: z
    .boolean()
    .optional()
    .describe("Include the raw response from the downstream connector (debugging)"),
  serviceId: z
    .string()
    .min(1)
    .optional()
    .describe("Service id of the connector to call, e.g. pipedrive"),
};

const pagingSchema = {
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Comma-separated field list, supports dot notation, e.g. name,addresses.city"),
};

const leadFilterSchema = z
  .object({
    name: z.string().optional().describe("Name of the lead to filter on"),
    first_name: z.string().optional().describe("First name of the lead to filter on"),
    last_name: z.string().optional().describe("Last name of the lead to filter on"),
    email: z.string().optional().describe("E-mail of the lead to filter on"),
  })
  .strict();

const leadSortSchema = z
  .object({
    by: z
      .enum(["created_at", "updated_at", "name", "first_name", "last_name", "email"])
      .optional()
      .describe("The field on which to sort the leads"),
    direction: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
  })
  .strict();

const websiteSchema = z
  .object({
    id: z.string().nullable().optional(),
    url: z.string().min(1),
    type: z.enum(["primary", "secondary", "work", "personal", "other"]).nullable().optional(),
  })
  .strict();

const addressSchema = z
  .object({
    id: z.string().nullable().optional(),
    type: z
      .enum(["primary", "secondary", "home", "office", "shipping", "billing", "other"])
      .nullable()
      .optional(),
    string: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    line1: z.string().nullable().optional(),
    line2: z.string().nullable().optional(),
    line3: z.string().nullable().optional(),
    line4: z.string().nullable().optional(),
    street_number: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    postal_code: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    latitude: z.string().nullable().optional(),
    longitude: z.string().nullable().optional(),
    county: z.string().nullable().optional(),
    contact_name: z.string().nullable().optional(),
    salutation: z.string().nullable().optional(),
    phone_number: z.string().nullable().optional(),
    fax: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    website: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    row_version: z.string().nullable().optional(),
  })
  .strict();

const emailSchema = z
  .object({
    id: z.string().nullable().optional(),
    email: z.string().min(1),
    type: z.enum(["primary", "secondary", "work", "personal", "billing", "other"]).nullable().optional(),
  })
  .strict();

const phoneNumberSchema = z
  .object({
    id: z.string().nullable().optional(),
    country_code: z.string().nullable().optional(),
    area_code: z.string().nullable().optional(),
    number: z.string().min(1),
    extension: z.string().nullable().optional(),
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
      .nullable()
      .optional(),
  })
  .strict();

const socialLinkSchema = z
  .object({
    id: z.string().nullable().optional(),
    url: z.string().min(1),
    type: z.string().nullable().optional(),
  })
  .strict();

const customFieldValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.record(z.string(), z.unknown()),
  z.array(z.string()),
  z.array(z.record(z.string(), z.unknown())),
  z.null(),
]);

const customFieldSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    value: customFieldValueSchema.optional(),
  })
  .strict();

const leadSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().min(1).describe("Full name of the lead"),
    company_name: z.string().nullable().describe("The name of the company the lead is associated with"),
    company_id: z.string().nullable().optional(),
    owner_id: z.string().nullable().optional(),
    lead_id: z.string().nullable().optional(),
    lead_source: z.string().nullable().optional(),
    first_name: z.string().nullable().optional(),
    last_name: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    prefix: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    language: z.string().nullable().optional(),
    status: z.string().nullable().optional(),
    monetary_amount: z.number().nullable().optional(),
    currency: z.string().nullable().optional(),
    fax: z.string().nullable().optional(),
    websites: z.array(websiteSchema).optional(),
    addresses: z.array(addressSchema).optional(),
    social_links: z.array(socialLinkSchema).optional(),
    phone_numbers: z.array(phoneNumberSchema).optional(),
    emails: z.array(emailSchema).optional(),
    custom_fields: z.array(customFieldSchema).optional(),
    tags: z.array(z.string()).nullable().optional(),
    custom_mappings: z.record(z.string(), z.unknown()).nullable().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
  })
  .strict();

const leadsAllSchema = z
  .object({
    ...pagingSchema,
    ...sharedOptions,
    filter: leadFilterSchema.optional().describe("Apply filters to the lead list"),
    sort: leadSortSchema.optional().describe("Apply sorting to the lead list"),
  })
  .strict();

const leadsAddSchema = z
  .object({
    ...sharedOptions,
    lead: leadSchema.describe("The lead to create"),
  })
  .strict();

const leadsOneSchema = z
  .object({
    ...pagingSchema,
    ...sharedOptions,
    id: z.string().min(1).describe("ID of the record you are acting upon"),
  })
  .strict();

const leadsUpdateSchema = z
  .object({
    ...sharedOptions,
    id: z.string().min(1).describe("ID of the record you are acting upon"),
    lead: leadSchema.describe("The lead fields to update"),
  })
  .strict();

const leadsDeleteSchema = z
  .object({
    ...sharedOptions,
    id: z.string().min(1).describe("ID of the record you are acting upon"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "leads_all",
      description: "List leads with optional paging, filters, sorting and field selection (GET /lead/leads).",
      method: "GET",
      path: "/lead/leads",
      operationId: "leadsAll",
      inputSchema: leadsAllSchema,
      handler: (input) =>
        run(leadsAllSchema, input, async (parsed) =>
          client.leadsAll({
            cursor: parsed.cursor,
            limit: parsed.limit,
            filter: parsed.filter,
            sort: parsed.sort,
            fields: parsed.fields,
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "leads_add",
      description: "Create a lead (POST /lead/leads).",
      method: "POST",
      path: "/lead/leads",
      operationId: "leadsAdd",
      inputSchema: leadsAddSchema,
      handler: (input) =>
        run(leadsAddSchema, input, async (parsed) =>
          client.leadsAdd({
            lead: parsed.lead as Lead,
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "leads_one",
      description: "Get a single lead by id (GET /lead/leads/{id}).",
      method: "GET",
      path: "/lead/leads/{id}",
      operationId: "leadsOne",
      inputSchema: leadsOneSchema,
      handler: (input) =>
        run(leadsOneSchema, input, async (parsed) =>
          client.leadsOne({
            id: parsed.id,
            fields: parsed.fields,
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "leads_update",
      description: "Update a lead by id (PATCH /lead/leads/{id}).",
      method: "PATCH",
      path: "/lead/leads/{id}",
      operationId: "leadsUpdate",
      inputSchema: leadsUpdateSchema,
      handler: (input) =>
        run(leadsUpdateSchema, input, async (parsed) =>
          client.leadsUpdate({
            id: parsed.id,
            lead: parsed.lead as Lead,
            raw: parsed.raw,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "leads_delete",
      description: "Delete a lead by id (DELETE /lead/leads/{id}).",
      method: "DELETE",
      path: "/lead/leads/{id}",
      operationId: "leadsDelete",
      inputSchema: leadsDeleteSchema,
      handler: (input) =>
        run(leadsDeleteSchema, input, async (parsed) =>
          client.leadsDelete({
            id: parsed.id,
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
