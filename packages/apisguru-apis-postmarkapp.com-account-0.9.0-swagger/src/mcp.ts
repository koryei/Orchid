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

/** Semantic MCP server exposing every operation of the Postmark Account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-postmarkapp.com-account-0.9.0-swagger";
const SERVER_VERSION = "0.9.0";

const idSchema = z.number().int().nonnegative().describe("Numeric resource identifier");

const pagingShape = {
  count: z.number().int().min(1).max(500).describe("Number of records to return per request (max 500)"),
  offset: z.number().int().min(0).describe("Number of records to skip"),
};

const listDomainsSchema = z.object(pagingShape).strict();
const listSendersSchema = z.object(pagingShape).strict();
const listServersSchema = z
  .object({
    count: z.number().int().describe("Number of servers to return per request"),
    offset: z.number().int().describe("Number of servers to skip"),
    name: z.string().optional().describe("Filter by a specific server name"),
  })
  .strict();

const trackLinksSchema = z.enum(["None", "HtmlAndTextTracking", "HtmlOnlyTracking", "TextOnlyTracking"]);

const serverPayloadShape = {
  BounceHookUrl: z.string().optional(),
  ClickHookUrl: z.string().optional(),
  Color: z.string().optional(),
  DeliveryHookUrl: z.string().optional(),
  InboundDomain: z.string().optional(),
  InboundHookUrl: z.string().optional(),
  InboundSpamThreshold: z.number().int().optional(),
  Name: z.string().optional(),
  OpenHookUrl: z.string().optional(),
  PostFirstOpenOnly: z.boolean().optional(),
  RawEmailEnabled: z.boolean().optional(),
  SmtpApiActivated: z.boolean().optional(),
  TrackLinks: trackLinksSchema.optional(),
  TrackOpens: z.boolean().optional(),
};

const createServerSchema = z.object(serverPayloadShape).strict();

const domainCreationSchema = z
  .object({
    Name: z.string().optional(),
    ReturnPathDomain: z.string().optional(),
  })
  .strict();

const domainIdSchema = z.object({ domainid: idSchema }).strict();
const domainEditSchema = domainIdSchema.extend({ ReturnPathDomain: z.string().optional() }).strict();

const signatureIdSchema = z.object({ signatureid: idSchema }).strict();
const senderCreationSchema = z
  .object({
    FromEmail: z.string().optional(),
    Name: z.string().optional(),
    ReplyToEmail: z.string().optional(),
    ReturnPathDomain: z.string().optional(),
  })
  .strict();
const senderEditSchema = signatureIdSchema
  .extend({
    Name: z.string().optional(),
    ReplyToEmail: z.string().optional(),
    ReturnPathDomain: z.string().optional(),
  })
  .strict();

const serverIdSchema = z.object({ serverid: idSchema }).strict();
const serverEditSchema = serverIdSchema.merge(z.object(serverPayloadShape).strict());

const templatesPushSchema = z
  .object({
    DestinationServerId: z.number().int().optional(),
    PerformChanges: z.boolean().optional(),
    SourceServerId: z.number().int().optional(),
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
      name: "list_domains",
      description: "List the domains of the account with paging from GET /domains.",
      method: "GET",
      path: "/domains",
      operationId: "listDomains",
      inputSchema: listDomainsSchema,
      handler: (input) =>
        run(listDomainsSchema, input, (parsed) => client.listDomains({ count: parsed.count, offset: parsed.offset })),
    },
    {
      name: "create_domain",
      description: "Create a new sending domain from POST /domains.",
      method: "POST",
      path: "/domains",
      operationId: "createDomain",
      inputSchema: domainCreationSchema,
      handler: (input) => run(domainCreationSchema, input, (parsed) => client.createDomain(parsed)),
    },
    {
      name: "delete_domain",
      description: "Delete a domain by id from DELETE /domains/{domainid}.",
      method: "DELETE",
      path: "/domains/{domainid}",
      operationId: "deleteDomain",
      inputSchema: domainIdSchema,
      handler: (input) => run(domainIdSchema, input, (parsed) => client.deleteDomain(parsed.domainid)),
    },
    {
      name: "get_domain",
      description: "Get a single domain by id from GET /domains/{domainid}.",
      method: "GET",
      path: "/domains/{domainid}",
      operationId: "getDomain",
      inputSchema: domainIdSchema,
      handler: (input) => run(domainIdSchema, input, (parsed) => client.getDomain(parsed.domainid)),
    },
    {
      name: "edit_domain",
      description: "Update a domain by id from PUT /domains/{domainid}.",
      method: "PUT",
      path: "/domains/{domainid}",
      operationId: "editDomain",
      inputSchema: domainEditSchema,
      handler: (input) =>
        run(domainEditSchema, input, (parsed) =>
          client.editDomain(parsed.domainid, { ReturnPathDomain: parsed.ReturnPathDomain })
        ),
    },
    {
      name: "rotate_dkim_key_for_domain",
      description: "Create a new DKIM key for a domain from POST /domains/{domainid}/rotatedkim.",
      method: "POST",
      path: "/domains/{domainid}/rotatedkim",
      operationId: "rotateDKIMKeyForDomain",
      inputSchema: domainIdSchema,
      handler: (input) => run(domainIdSchema, input, (parsed) => client.rotateDKIMKeyForDomain(parsed.domainid)),
    },
    {
      name: "request_dkim_verification_for_domain",
      description: "Verify DKIM DNS records for a domain from PUT /domains/{domainid}/verifydkim.",
      method: "PUT",
      path: "/domains/{domainid}/verifydkim",
      operationId: "requestDkimVerificationForDomain",
      inputSchema: domainIdSchema,
      handler: (input) =>
        run(domainIdSchema, input, (parsed) => client.requestDkimVerificationForDomain(parsed.domainid)),
    },
    {
      name: "request_return_path_verification_for_domain",
      description: "Verify Return-Path DNS records for a domain from PUT /domains/{domainid}/verifyreturnpath.",
      method: "PUT",
      path: "/domains/{domainid}/verifyreturnpath",
      operationId: "requestReturnPathVerificationForDomain",
      inputSchema: domainIdSchema,
      handler: (input) =>
        run(domainIdSchema, input, (parsed) => client.requestReturnPathVerificationForDomain(parsed.domainid)),
    },
    {
      name: "request_spf_verification_for_domain",
      description: "Verify SPF DNS records for a domain from POST /domains/{domainid}/verifyspf.",
      method: "POST",
      path: "/domains/{domainid}/verifyspf",
      operationId: "requestSPFVerificationForDomain",
      inputSchema: domainIdSchema,
      handler: (input) =>
        run(domainIdSchema, input, (parsed) => client.requestSPFVerificationForDomain(parsed.domainid)),
    },
    {
      name: "list_sender_signatures",
      description: "List the sender signatures of the account from GET /senders.",
      method: "GET",
      path: "/senders",
      operationId: "listSenderSignatures",
      inputSchema: listSendersSchema,
      handler: (input) =>
        run(listSendersSchema, input, (parsed) =>
          client.listSenderSignatures({ count: parsed.count, offset: parsed.offset })
        ),
    },
    {
      name: "create_sender_signature",
      description: "Create a sender signature from POST /senders.",
      method: "POST",
      path: "/senders",
      operationId: "createSenderSignature",
      inputSchema: senderCreationSchema,
      handler: (input) => run(senderCreationSchema, input, (parsed) => client.createSenderSignature(parsed)),
    },
    {
      name: "delete_sender_signature",
      description: "Delete a sender signature by id from DELETE /senders/{signatureid}.",
      method: "DELETE",
      path: "/senders/{signatureid}",
      operationId: "deleteSenderSignature",
      inputSchema: signatureIdSchema,
      handler: (input) => run(signatureIdSchema, input, (parsed) => client.deleteSenderSignature(parsed.signatureid)),
    },
    {
      name: "get_sender_signature",
      description: "Get a sender signature by id from GET /senders/{signatureid}.",
      method: "GET",
      path: "/senders/{signatureid}",
      operationId: "getSenderSignature",
      inputSchema: signatureIdSchema,
      handler: (input) => run(signatureIdSchema, input, (parsed) => client.getSenderSignature(parsed.signatureid)),
    },
    {
      name: "edit_sender_signature",
      description: "Update a sender signature by id from PUT /senders/{signatureid}.",
      method: "PUT",
      path: "/senders/{signatureid}",
      operationId: "editSenderSignature",
      inputSchema: senderEditSchema,
      handler: (input) =>
        run(senderEditSchema, input, (parsed) =>
          client.editSenderSignature(parsed.signatureid, {
            Name: parsed.Name,
            ReplyToEmail: parsed.ReplyToEmail,
            ReturnPathDomain: parsed.ReturnPathDomain,
          })
        ),
    },
    {
      name: "request_new_dkim_key_for_sender_signature",
      description: "Request a new DKIM key for a sender signature from POST /senders/{signatureid}/requestnewdkim.",
      method: "POST",
      path: "/senders/{signatureid}/requestnewdkim",
      operationId: "requestNewDKIMKeyForSenderSignature",
      inputSchema: signatureIdSchema,
      handler: (input) =>
        run(signatureIdSchema, input, (parsed) => client.requestNewDKIMKeyForSenderSignature(parsed.signatureid)),
    },
    {
      name: "resend_sender_signature_confirmation_email",
      description: "Resend the confirmation email of a sender signature from POST /senders/{signatureid}/resend.",
      method: "POST",
      path: "/senders/{signatureid}/resend",
      operationId: "resendSenderSignatureConfirmationEmail",
      inputSchema: signatureIdSchema,
      handler: (input) =>
        run(signatureIdSchema, input, (parsed) => client.resendSenderSignatureConfirmationEmail(parsed.signatureid)),
    },
    {
      name: "request_spf_verification_for_sender_signature",
      description: "Verify SPF DNS records for a sender signature from POST /senders/{signatureid}/verifyspf.",
      method: "POST",
      path: "/senders/{signatureid}/verifyspf",
      operationId: "requestSPFVerificationForSenderSignature",
      inputSchema: signatureIdSchema,
      handler: (input) =>
        run(signatureIdSchema, input, (parsed) => client.requestSPFVerificationForSenderSignature(parsed.signatureid)),
    },
    {
      name: "list_servers",
      description: "List the servers of the account with paging and an optional name filter from GET /servers.",
      method: "GET",
      path: "/servers",
      operationId: "listServers",
      inputSchema: listServersSchema,
      handler: (input) =>
        run(listServersSchema, input, (parsed) =>
          client.listServers({ count: parsed.count, offset: parsed.offset, name: parsed.name })
        ),
    },
    {
      name: "create_server",
      description: "Create a server from POST /servers.",
      method: "POST",
      path: "/servers",
      operationId: "createServer",
      inputSchema: createServerSchema,
      handler: (input) => run(createServerSchema, input, (parsed) => client.createServer(parsed)),
    },
    {
      name: "delete_server",
      description: "Delete a server by id from DELETE /servers/{serverid}.",
      method: "DELETE",
      path: "/servers/{serverid}",
      operationId: "deleteServer",
      inputSchema: serverIdSchema,
      handler: (input) => run(serverIdSchema, input, (parsed) => client.deleteServer(parsed.serverid)),
    },
    {
      name: "get_server_information",
      description: "Get a server by id from GET /servers/{serverid}.",
      method: "GET",
      path: "/servers/{serverid}",
      operationId: "getServerInformation",
      inputSchema: serverIdSchema,
      handler: (input) => run(serverIdSchema, input, (parsed) => client.getServerInformation(parsed.serverid)),
    },
    {
      name: "edit_server_information",
      description: "Edit a server by id from PUT /servers/{serverid}.",
      method: "PUT",
      path: "/servers/{serverid}",
      operationId: "editServerInformation",
      inputSchema: serverEditSchema,
      handler: (input) =>
        run(serverEditSchema, input, (parsed) => {
          const { serverid, ...payload } = parsed;
          return client.editServerInformation(serverid, payload);
        }),
    },
    {
      name: "push_templates",
      description: "Push templates from one server to another from PUT /templates/push.",
      method: "PUT",
      path: "/templates/push",
      operationId: "pushTemplates",
      inputSchema: templatesPushSchema,
      handler: (input) => run(templatesPushSchema, input, (parsed) => client.pushTemplates(parsed)),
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
