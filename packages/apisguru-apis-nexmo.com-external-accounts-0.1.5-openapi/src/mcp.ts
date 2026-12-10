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

/** Semantic MCP server exposing every operation of the External Accounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-external-accounts-0.1.5-openapi";
const SERVER_VERSION = "0.1.5";

const providerSchema = z.enum(["messenger", "viber_service_msg", "whatsapp"]);

const externalId = z
  .string()
  .min(1)
  .describe("External id of the account (Facebook Page ID, Viber ID or WhatsApp number)");

const listAccountsSchema = z
  .object({
    provider: providerSchema.optional().describe("Filter by provider"),
    page_number: z.number().int().min(1).optional().describe("Page number of the results"),
    page_size: z.number().int().min(1).optional().describe("Page size of the results"),
  })
  .strict();

const createMessengerSchema = z
  .object({
    external_id: z.string().min(1).describe("Facebook Page ID of the account"),
    access_token: z.string().min(1).describe("Facebook Business Page token"),
    applications: z
      .array(z.string().min(1))
      .max(1)
      .optional()
      .describe("Application IDs linked to the account (at most one)"),
    name: z.string().min(1).optional().describe("Custom account name"),
  })
  .strict();

const messengerIdSchema = z.object({ external_id: externalId }).strict();

const updateMessengerSchema = z
  .object({
    external_id: externalId,
    access_token: z.string().min(1).optional().describe("New Facebook Business Page token"),
    applications: z
      .array(z.string().min(1))
      .optional()
      .describe("New list of linked application IDs"),
    name: z.string().min(1).optional().describe("The new account name"),
  })
  .strict();

const vsmIdSchema = z.object({ external_id: externalId }).strict();

const whatsappIdSchema = z.object({ external_id: externalId }).strict();

const linkApplicationSchema = z
  .object({
    provider: providerSchema.describe("Provider of the account"),
    external_id: externalId,
    application: z.string().min(1).describe("Application ID to link (type must be messages)"),
  })
  .strict();

const unlinkApplicationSchema = z
  .object({
    provider: providerSchema.describe("Provider of the account"),
    external_id: externalId,
    application_id: z.string().min(1).describe("ID of the application to unlink"),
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
      name: "list_accounts",
      description:
        "Retrieve all external accounts you own, optionally filtered by provider and paginated (GET /).",
      method: "GET",
      path: "/",
      operationId: "GetAllAccounts",
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed) =>
          client.listAccounts({
            provider: parsed.provider,
            pageNumber: parsed.page_number,
            pageSize: parsed.page_size,
          })
        ),
    },
    {
      name: "create_messenger_account",
      description: "Create a Facebook Messenger external account (POST /messenger).",
      method: "POST",
      path: "/messenger",
      operationId: "CreateMessengerAccount",
      inputSchema: createMessengerSchema,
      handler: (input) =>
        run(createMessengerSchema, input, async (parsed) =>
          client.createMessengerAccount({
            external_id: parsed.external_id,
            access_token: parsed.access_token,
            applications: parsed.applications,
            name: parsed.name,
          })
        ),
    },
    {
      name: "get_messenger_account",
      description: "Retrieve a Facebook Messenger external account by external id (GET /messenger/{external_id}).",
      method: "GET",
      path: "/messenger/{external_id}",
      operationId: "GetMessengerAccount",
      inputSchema: messengerIdSchema,
      handler: (input) =>
        run(messengerIdSchema, input, async (parsed) =>
          client.getMessengerAccount(parsed.external_id)
        ),
    },
    {
      name: "update_messenger_account",
      description: "Update a Facebook Messenger external account (PATCH /messenger/{external_id}).",
      method: "PATCH",
      path: "/messenger/{external_id}",
      operationId: "UpdateMessengerAccount",
      inputSchema: updateMessengerSchema,
      handler: (input) =>
        run(updateMessengerSchema, input, async (parsed) =>
          client.updateMessengerAccount(parsed.external_id, {
            access_token: parsed.access_token,
            applications: parsed.applications,
            name: parsed.name,
          })
        ),
    },
    {
      name: "delete_messenger_account",
      description: "Delete a Facebook Messenger external account (DELETE /messenger/{external_id}).",
      method: "DELETE",
      path: "/messenger/{external_id}",
      operationId: "DeleteMessengerAccount",
      inputSchema: messengerIdSchema,
      handler: (input) =>
        run(messengerIdSchema, input, async (parsed) => {
          await client.deleteMessengerAccount(parsed.external_id);
          return { deleted: parsed.external_id };
        }),
    },
    {
      name: "get_viber_service_msg_account",
      description: "Retrieve a Viber Service Message account by external id (GET /viber_service_msg/{external_id}).",
      method: "GET",
      path: "/viber_service_msg/{external_id}",
      operationId: "GetVSMAccount",
      inputSchema: vsmIdSchema,
      handler: (input) =>
        run(vsmIdSchema, input, async (parsed) =>
          client.getViberServiceMsgAccount(parsed.external_id)
        ),
    },
    {
      name: "get_whatsapp_account",
      description: "Retrieve a Whatsapp account by external id (GET /whatsapp/{external_id}).",
      method: "GET",
      path: "/whatsapp/{external_id}",
      operationId: "GetWAAccount",
      inputSchema: whatsappIdSchema,
      handler: (input) =>
        run(whatsappIdSchema, input, async (parsed) => client.getWhatsappAccount(parsed.external_id)),
    },
    {
      name: "link_application",
      description: "Link an application to an external account (POST /{provider}/{external_id}/applications).",
      method: "POST",
      path: "/{provider}/{external_id}/applications",
      operationId: "LinkApplication",
      inputSchema: linkApplicationSchema,
      handler: (input) =>
        run(linkApplicationSchema, input, async (parsed) =>
          client.linkApplication(parsed.provider, parsed.external_id, parsed.application)
        ),
    },
    {
      name: "unlink_application",
      description:
        "Unlink an application from an external account (DELETE /{provider}/{external_id}/applications/{application_id}).",
      method: "DELETE",
      path: "/{provider}/{external_id}/applications/{application_id}",
      operationId: "UnliWithoutApplicationnkApplication",
      inputSchema: unlinkApplicationSchema,
      handler: (input) =>
        run(unlinkApplicationSchema, input, async (parsed) => {
          await client.unlinkApplication(parsed.provider, parsed.external_id, parsed.application_id);
          return { unlinked: parsed.application_id };
        }),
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
