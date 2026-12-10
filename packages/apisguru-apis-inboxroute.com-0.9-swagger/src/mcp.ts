import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Mailsquad API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-inboxroute.com-0.9-swagger";
const SERVER_VERSION = "0.9.0";

const customFieldsSchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

const customFieldSchema = z
  .object({
    key: z.string().min(1).describe("Equivalent to the html form input name attribute"),
    label: z.string().min(1).describe("User friendly label describing the field"),
    required: z.boolean().optional().describe("Is the field required"),
    type: z
      .number()
      .int()
      .describe("1 = string/text, 2 = numeric, 3 = ISO 8601 date"),
  })
  .strict();

const eventCustomizationSchema = z
  .object({
    redirecturl: z.string().describe("Full url of the destination landing page"),
    type: z
      .number()
      .int()
      .describe("1 = subscribe confirmation, 2 = subscribe opt-in, 3 = unsubscribe confirmation"),
  })
  .strict();

const pageSchema = {
  offset: z.number().int().nonnegative().optional().describe("Skip that many records"),
  limit: z.number().int().positive().optional().describe("Maximum number of items in page"),
  sort: z.string().min(1).optional().describe("Property to sort by. Append '-' for descending order."),
};

const listidPathSchema = z
  .object({
    listid: z.string().min(1).describe("Unique 16 characters ID of the contact list"),
  })
  .strict();

const contactidPathSchema = z
  .object({
    contactid: z.string().min(1).describe("Unique 16 characters ID of the contact"),
  })
  .strict();

const contactsQuerySchema = z
  .object({
    listid: z
      .string()
      .min(1)
      .optional()
      .describe("Unique 16 characters ID of the contact list to get contacts of"),
    ...pageSchema,
  })
  .strict();

const contactListsQuerySchema = z.object({ ...pageSchema }).strict();

const contactListUpdateSchema = z
  .object({
    name: z.string().min(1).optional().describe("Name of the contact list"),
    customfields: z.array(customFieldSchema).optional().describe("Array of custom field definitions"),
    eventcustomizations: z
      .array(eventCustomizationSchema)
      .optional()
      .describe("Array of event landing page customisations"),
  })
  .strict();

const createContactListSchema = z
  .object({ body: contactListUpdateSchema.describe("Contact list initial properties") })
  .strict();

const updateContactListSchema = z
  .object({
    listid: z.string().min(1).describe("Unique 16 characters ID of the contact list"),
    body: contactListUpdateSchema.describe("Contact list properties to update"),
  })
  .strict();

const contactUpdateSchema = z
  .object({
    email: z.string().min(1).optional().describe("Email address"),
    confirmed: z.string().min(1).optional().describe("Date+time the subscriber confirmed the opt-in"),
    customfields: customFieldsSchema.optional().describe("Dictionary of field key to value"),
    ip: z.string().min(1).optional().describe("Subscriber IP address at confirmation time"),
    status: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe("1 = active, 2 = unconfirmed, 3 = unsubscribed, 4 = deleted, 5 = cleaned"),
  })
  .strict();

const updateContactSchema = z
  .object({
    contactid: z.string().min(1).describe("Unique 16 characters ID of the contact"),
    body: contactUpdateSchema,
  })
  .strict();

const subscriptionRequestSchema = z
  .object({
    email: z.string().min(1).describe("Email address of the subscriber"),
    fullname: z.string().min(1).optional().describe("Full name (Last name, First name)"),
    lang: z.string().min(2).optional().describe("ISO 639-1 language code of the subscriber"),
    singleoptin: z
      .boolean()
      .optional()
      .describe("If true no confirmation email is sent; ip and confirmed are then required"),
    ip: z.string().min(1).optional().describe("Origin IP of the subscriber; required with singleoptin"),
    confirmed: z
      .string()
      .min(1)
      .optional()
      .describe("Date-time of the opt-in; required with singleoptin"),
  })
  .strict();

const subscribeSchema = z
  .object({
    listid: z.string().min(1).describe("Unique 16 characters ID of the contact list"),
    body: subscriptionRequestSchema.describe("Subscription request"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_contacts",
      description:
        "Get a paged result of contacts, optionally restricted to one contact list (GET /contacts).",
      method: "GET",
      path: "/contacts",
      operationId: "getContacts",
      inputSchema: contactsQuerySchema,
      handler: (input) =>
        run(contactsQuerySchema, input, async (parsed) =>
          client.listContacts({
            listid: parsed.listid,
            offset: parsed.offset,
            limit: parsed.limit,
            sort: parsed.sort,
          })
        ),
    },
    {
      name: "list_contact_lists",
      description: "Get a paged result of contact lists (GET /contacts/lists).",
      method: "GET",
      path: "/contacts/lists",
      operationId: "getContactLists",
      inputSchema: contactListsQuerySchema,
      handler: (input) =>
        run(contactListsQuerySchema, input, async (parsed) =>
          client.listContactLists({ offset: parsed.offset, limit: parsed.limit, sort: parsed.sort })
        ),
    },
    {
      name: "create_contact_list",
      description: "Add a new contact list (POST /contacts/lists).",
      method: "POST",
      path: "/contacts/lists",
      operationId: "addContactList",
      inputSchema: createContactListSchema,
      handler: (input) =>
        run(createContactListSchema, input, async (parsed) => client.createContactList(parsed.body)),
    },
    {
      name: "delete_contact_list",
      description: "Delete an existing contact list (DELETE /contacts/lists/{listid}).",
      method: "DELETE",
      path: "/contacts/lists/{listid}",
      operationId: "deleteContactList",
      inputSchema: listidPathSchema,
      handler: (input) =>
        run(listidPathSchema, input, async (parsed) => client.deleteContactList(parsed.listid)),
    },
    {
      name: "update_contact_list",
      description: "Update an existing contact list (PUT /contacts/lists/{listid}).",
      method: "PUT",
      path: "/contacts/lists/{listid}",
      operationId: "updateContactList",
      inputSchema: updateContactListSchema,
      handler: (input) =>
        run(updateContactListSchema, input, async (parsed) =>
          client.updateContactList(parsed.listid, parsed.body)
        ),
    },
    {
      name: "delete_contact",
      description: "Delete an existing contact (DELETE /contacts/{contactid}).",
      method: "DELETE",
      path: "/contacts/{contactid}",
      operationId: "deleteContact",
      inputSchema: contactidPathSchema,
      handler: (input) =>
        run(contactidPathSchema, input, async (parsed) => client.deleteContact(parsed.contactid)),
    },
    {
      name: "update_contact",
      description: "Update an existing contact (PUT /contacts/{contactid}).",
      method: "PUT",
      path: "/contacts/{contactid}",
      operationId: "updateContact",
      inputSchema: updateContactSchema,
      handler: (input) =>
        run(updateContactSchema, input, async (parsed) =>
          client.updateContact(parsed.contactid, parsed.body)
        ),
    },
    {
      name: "subscribe",
      description:
        "Subscribe an email address to a list with the same behaviour as the subscribe form (POST /subscription/{listid}).",
      method: "POST",
      path: "/subscription/{listid}",
      operationId: "subscribe",
      inputSchema: subscribeSchema,
      handler: (input) =>
        run(subscribeSchema, input, async (parsed) => client.subscribe(parsed.listid, parsed.body)),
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
