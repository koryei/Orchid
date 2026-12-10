import { z } from "zod";
import { ApiError, StorecoveClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Storecove API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-storecove.com-2.0.1-openapi";
const SERVER_VERSION = "0.0.1";

const signal = { signal: z.instanceof(AbortSignal).optional().describe("Abort signal for the request") };
const withSignal = z.object(signal).strict();
const guid = z.string().min(1).describe("Document GUID (UUID)");
const intId = z.number().int().describe("Storecove assigned integer id");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** A typed tool definition, generic over its Zod input schema. */
interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: StorecoveClient, input: z.infer<Schema>) => Promise<unknown>;
}

/** A tool definition with its schema erased, ready for runtime dispatch. */
interface ErasedToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: StorecoveClient, input: unknown) => Promise<McpToolResult>;
}

/** Validate, execute and wrap a typed tool definition into an erased one. */
function defineTool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): ErasedToolDef {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    invoke: async (client, input) => {
      const parsed = def.inputSchema.safeParse(input === undefined ? {} : input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await def.execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const participant = z
  .object({
    scheme: z.string().min(1).describe("Identifier scheme, e.g. NL:KVK"),
    identifier: z.string().min(1).describe("The actual identifier value"),
    metaScheme: z.string().min(3).optional().describe("Meta scheme, default iso6523-actorid-upis"),
    network: z.string().min(3).optional().describe("Network to check, currently only peppol"),
    documentTypes: z
      .array(z.enum(["invoice", "creditnote", "invoice_response", "order", "ordering", "order_response"]))
      .optional()
      .describe("Document types to discover"),
  })
  .strict();

const documentSubmission = z
  .object({
    document: z.record(z.unknown()).describe("The SendableDocument payload"),
    legalEntityId: z.number().int().optional().describe("LegalEntity to send on behalf of"),
    receiveGuid: z.string().optional().describe("GUID from a received_document webhook"),
    idempotencyGuid: z.string().length(36).optional().describe("Client generated idempotency GUID"),
    routing: z.record(z.unknown()).optional().describe("Routing overrides for the document"),
  })
  .strict();

const invoiceSubmission = z
  .object({
    invoice: z.record(z.unknown()).optional().describe("Structured invoice payload"),
    invoiceData: z.record(z.unknown()).optional().describe("Base64 encoded invoice document"),
    invoiceRecipient: z.record(z.unknown()).optional().describe("Recipient identifiers and fallback emails"),
    legalEntityId: z.number().int().optional().describe("The LegalEntity id"),
    idempotencyGuid: z.string().length(36).optional().describe("Client generated idempotency GUID"),
  })
  .strict();

const legalEntityCreate = z
  .object({
    party_name: z.string().min(2).max(64),
    line1: z.string().min(2).max(192),
    city: z.string().min(2).max(64),
    zip: z.string().min(2).max(32),
    country: z.string().length(2),
    county: z.string().max(64).optional(),
    line2: z.string().max(192).optional(),
    tenant_id: z.string().max(64).optional(),
  })
  .strict();

const legalEntityUpdate = z
  .object({
    party_name: z.string().min(2).max(64).optional(),
    line1: z.string().min(2).max(192).optional(),
    city: z.string().min(2).max(64).optional(),
    zip: z.string().min(2).max(32).optional(),
    country: z.string().length(2).optional(),
    county: z.string().max(64).optional(),
    line2: z.string().max(192).optional(),
    tenant_id: z.string().max(64).optional(),
    public: z.boolean().optional(),
  })
  .strict();

const TOOL_DEFS: readonly ErasedToolDef[] = [
  defineTool({
    name: "discovery_exists",
    description: "POST /discovery/exists — discover if a network participant exists.",
    method: "POST",
    path: "/discovery/exists",
    operationId: "discovery_exists",
    inputSchema: z.object({ participant, ...signal }).strict(),
    execute: (client, input) => client.discoveryExists(input.participant, { signal: input.signal }),
  }),
  defineTool({
    name: "discovery_identifiers",
    description: "GET /discovery/identifiers — identifiers used per country (experimental).",
    method: "GET",
    path: "/discovery/identifiers",
    operationId: "discovery_identifiers",
    inputSchema: withSignal,
    execute: (client, input) => client.discoveryIdentifiers({ signal: input.signal }),
  }),
  defineTool({
    name: "discovery_receives",
    description: "POST /discovery/receives — discover a network participant and its capabilities.",
    method: "POST",
    path: "/discovery/receives",
    operationId: "discovery_receives",
    inputSchema: z.object({ participant, ...signal }).strict(),
    execute: (client, input) => client.discoveryReceives(input.participant, { signal: input.signal }),
  }),
  defineTool({
    name: "create_document_submission",
    description: "POST /document_submissions — submit a document for delivery.",
    method: "POST",
    path: "/document_submissions",
    operationId: "create_document_submission",
    inputSchema: z.object({ submission: documentSubmission, ...signal }).strict(),
    execute: (client, input) => client.createDocumentSubmission(input.submission, { signal: input.signal }),
  }),
  defineTool({
    name: "show_document_submission_evidence",
    description: "GET /document_submissions/{guid}/evidence/{evidence_type} — get submission evidence.",
    method: "GET",
    path: "/document_submissions/{guid}/evidence/{evidence_type}",
    operationId: "show_document_submission_evidence",
    inputSchema: z
      .object({
        guid,
        evidence_type: z.enum(["sending", "clearing"]).describe("Type of evidence requested"),
        ...signal,
      })
      .strict(),
    execute: (client, input) =>
      client.showDocumentSubmissionEvidence(input.guid, input.evidence_type, { signal: input.signal }),
  }),
  defineTool({
    name: "create_invoice_submission",
    description: "POST /invoice_submissions — deprecated invoice submission endpoint.",
    method: "POST",
    path: "/invoice_submissions",
    operationId: "create_invoice_submission",
    inputSchema: z.object({ submission: invoiceSubmission, ...signal }).strict(),
    execute: (client, input) => client.createInvoiceSubmission(input.submission, { signal: input.signal }),
  }),
  defineTool({
    name: "preflight_invoice_recipient",
    description: "POST /invoice_submissions/preflight — deprecated recipient preflight check.",
    method: "POST",
    path: "/invoice_submissions/preflight",
    operationId: "preflight_invoice_recipient",
    inputSchema: z.object({ recipient: z.record(z.unknown()), ...signal }).strict(),
    execute: (client, input) => client.preflightInvoiceRecipient(input.recipient, { signal: input.signal }),
  }),
  defineTool({
    name: "show_invoice_submission_evidence",
    description: "GET /invoice_submissions/{guid}/evidence — deprecated invoice evidence.",
    method: "GET",
    path: "/invoice_submissions/{guid}/evidence",
    operationId: "show_invoice_submission_evidence",
    inputSchema: z.object({ guid, ...signal }).strict(),
    execute: (client, input) => client.showInvoiceSubmissionEvidence(input.guid, { signal: input.signal }),
  }),
  defineTool({
    name: "create_legal_entity",
    description: "POST /legal_entities — create a new LegalEntity.",
    method: "POST",
    path: "/legal_entities",
    operationId: "create_legal_entity",
    inputSchema: z.object({ legalEntity: legalEntityCreate, ...signal }).strict(),
    execute: (client, input) => client.createLegalEntity(input.legalEntity, { signal: input.signal }),
  }),
  defineTool({
    name: "delete_legal_entity",
    description: "DELETE /legal_entities/{id} — delete a specific LegalEntity.",
    method: "DELETE",
    path: "/legal_entities/{id}",
    operationId: "delete_legal_entity",
    inputSchema: z.object({ id: intId, ...signal }).strict(),
    execute: (client, input) => client.deleteLegalEntity(input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "get_legal_entity",
    description: "GET /legal_entities/{id} — get a specific LegalEntity.",
    method: "GET",
    path: "/legal_entities/{id}",
    operationId: "get_legal_entity",
    inputSchema: z.object({ id: intId, ...signal }).strict(),
    execute: (client, input) => client.getLegalEntity(input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "update_legal_entity",
    description: "PATCH /legal_entities/{id} — update a specific LegalEntity.",
    method: "PATCH",
    path: "/legal_entities/{id}",
    operationId: "update_legal_entity",
    inputSchema: z.object({ id: intId, legalEntity: legalEntityUpdate, ...signal }).strict(),
    execute: (client, input) => client.updateLegalEntity(input.id, input.legalEntity, { signal: input.signal }),
  }),
  defineTool({
    name: "create_additional_tax_identifier",
    description: "POST /legal_entities/{legal_entity_id}/additional_tax_identifiers — create a tax identifier.",
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers",
    operationId: "create_additional_tax_identifier",
    inputSchema: z
      .object({
        legal_entity_id: intId,
        country: z.string().length(2),
        identifier: z.string().min(1),
        scheme: z.string().min(2).max(64),
        superscheme: z.string().min(2).max(64),
        county: z.string().length(2).optional(),
        third_party_username: z.string().min(2).max(64).optional(),
        third_party_password: z.string().min(2).max(64).optional(),
        ...signal,
      })
      .strict(),
    execute: (client, input) => {
      const { legal_entity_id, signal: abort, ...taxIdentifier } = input;
      return client.createAdditionalTaxIdentifier(legal_entity_id, taxIdentifier, { signal: abort });
    },
  }),
  defineTool({
    name: "delete_additional_tax_identifier",
    description: "DELETE /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}.",
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "delete_additional_tax_identifier",
    inputSchema: z.object({ legal_entity_id: intId, id: intId, ...signal }).strict(),
    execute: (client, input) =>
      client.deleteAdditionalTaxIdentifier(input.legal_entity_id, input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "get_additional_tax_identifier",
    description: "GET /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}.",
    method: "GET",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "get_additional_tax_identifier",
    inputSchema: z.object({ legal_entity_id: intId, id: intId, ...signal }).strict(),
    execute: (client, input) =>
      client.getAdditionalTaxIdentifier(input.legal_entity_id, input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "update_additional_tax_identifier",
    description: "PATCH /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}.",
    method: "PATCH",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "update_additional_tax_identifier",
    inputSchema: z
      .object({
        legal_entity_id: intId,
        id: intId,
        identifier: z.string().min(1),
        third_party_username: z.string().min(2).max(64).optional(),
        third_party_password: z.string().min(2).max(64).optional(),
        ...signal,
      })
      .strict(),
    execute: (client, input) => {
      const { legal_entity_id, id, signal: abort, ...updates } = input;
      return client.updateAdditionalTaxIdentifier(legal_entity_id, id, updates, { signal: abort });
    },
  }),
  defineTool({
    name: "create_administration",
    description: "POST /legal_entities/{legal_entity_id}/administrations — create an Administration.",
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/administrations",
    operationId: "create_administration",
    inputSchema: z.object({ legal_entity_id: intId, administration: z.record(z.unknown()), ...signal }).strict(),
    execute: (client, input) =>
      client.createAdministration(input.legal_entity_id, input.administration, { signal: input.signal }),
  }),
  defineTool({
    name: "delete_administration",
    description: "DELETE /legal_entities/{legal_entity_id}/administrations/{id}.",
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "delete_administration",
    inputSchema: z.object({ legal_entity_id: intId, id: intId, ...signal }).strict(),
    execute: (client, input) => client.deleteAdministration(input.legal_entity_id, input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "get_administration",
    description: "GET /legal_entities/{legal_entity_id}/administrations/{id}.",
    method: "GET",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "get_administration",
    inputSchema: z.object({ legal_entity_id: intId, id: intId, ...signal }).strict(),
    execute: (client, input) => client.getAdministration(input.legal_entity_id, input.id, { signal: input.signal }),
  }),
  defineTool({
    name: "update_administration",
    description: "PATCH /legal_entities/{legal_entity_id}/administrations/{id}.",
    method: "PATCH",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "update_administration",
    inputSchema: z
      .object({ legal_entity_id: intId, id: intId, administration: z.record(z.unknown()), ...signal })
      .strict(),
    execute: (client, input) =>
      client.updateAdministration(input.legal_entity_id, input.id, input.administration, {
        signal: input.signal,
      }),
  }),
  defineTool({
    name: "create_peppol_identifier",
    description: "POST /legal_entities/{legal_entity_id}/peppol_identifiers — create a PeppolIdentifier.",
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/peppol_identifiers",
    operationId: "create_peppol_identifier",
    inputSchema: z
      .object({
        legal_entity_id: intId,
        identifier: z.string().min(2).max(64),
        scheme: z.string().min(2).max(64),
        superscheme: z.string().min(2).max(64),
        corppass: z.record(z.unknown()).optional(),
        ...signal,
      })
      .strict(),
    execute: (client, input) => {
      const { legal_entity_id, signal: abort, ...peppolIdentifier } = input;
      return client.createPeppolIdentifier(legal_entity_id, peppolIdentifier, { signal: abort });
    },
  }),
  defineTool({
    name: "delete_peppol_identifier",
    description: "DELETE /legal_entities/{legal_entity_id}/peppol_identifiers/{superscheme}/{scheme}/{identifier}.",
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/peppol_identifiers/{superscheme}/{scheme}/{identifier}",
    operationId: "delete_peppol_identifier",
    inputSchema: z
      .object({
        legal_entity_id: intId,
        superscheme: z.string().min(1),
        scheme: z.string().min(1),
        identifier: z.string().min(1),
        ...signal,
      })
      .strict(),
    execute: (client, input) =>
      client.deletePeppolIdentifier(input.legal_entity_id, input.superscheme, input.scheme, input.identifier, {
        signal: input.signal,
      }),
  }),
  defineTool({
    name: "receive_document",
    description: "POST /legal_entities/{legal_entity_id}/received_documents — receive a new document.",
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/received_documents",
    operationId: "receive_document",
    inputSchema: z
      .object({
        legal_entity_id: intId,
        document: z.string().min(1).describe("Base64 encoded document"),
        parseStrategy: z.enum(["rfc822"]),
        ...signal,
      })
      .strict(),
    execute: (client, input) => {
      const { legal_entity_id, signal: abort, ...receivedDocument } = input;
      return client.receiveDocument(legal_entity_id, receivedDocument, { signal: abort });
    },
  }),
  defineTool({
    name: "get_invoice_json",
    description: "GET /purchase_invoices/{guid} — get a PurchaseInvoice as JSON.",
    method: "GET",
    path: "/purchase_invoices/{guid}",
    operationId: "get_invoice_json",
    inputSchema: z
      .object({
        guid,
        pmv: z.string().optional().describe("PaymentMeans version, 1.0 (default) or 2.0"),
        ...signal,
      })
      .strict(),
    execute: (client, input) => client.getPurchaseInvoiceJson(input.guid, input.pmv, { signal: input.signal }),
  }),
  defineTool({
    name: "get_invoice_ubl",
    description: "GET /purchase_invoices/{guid}/{packaging} — get a PurchaseInvoice in a selectable format.",
    method: "GET",
    path: "/purchase_invoices/{guid}/{packaging}",
    operationId: "get_invoice_ubl",
    inputSchema: z
      .object({
        guid,
        packaging: z.enum(["json", "ubl", "original"]),
        pmv: z.string().optional().describe("PaymentMeans version, 1.0 (default) or 2.0"),
        ...signal,
      })
      .strict(),
    execute: (client, input) =>
      client.getPurchaseInvoice(input.guid, input.packaging, input.pmv, { signal: input.signal }),
  }),
  defineTool({
    name: "get_invoice_ubl_versioned",
    description: "GET /purchase_invoices/{guid}/{packaging}/{package_version} — get a Base64-encoded UBL invoice.",
    method: "GET",
    path: "/purchase_invoices/{guid}/{packaging}/{package_version}",
    operationId: "get_invoice_ubl_versioned",
    inputSchema: z
      .object({
        guid,
        packaging: z.literal("ubl").default("ubl"),
        package_version: z.enum(["si11", "si12", "si20", "aunz", "sg", "jp", "en16931", "original"]),
        ...signal,
      })
      .strict(),
    execute: (client, input) =>
      client.getPurchaseInvoiceVersioned(input.guid, input.package_version, input.packaging, {
        signal: input.signal,
      }),
  }),
  defineTool({
    name: "get_received_document",
    description: "GET /received_documents/{guid}/{format} — get a received document.",
    method: "GET",
    path: "/received_documents/{guid}/{format}",
    operationId: "get_received_document",
    inputSchema: z
      .object({
        guid,
        format: z.string().min(1).describe("Format path segment"),
        syntax: z.enum(["json", "original"]).default("json"),
        ...signal,
      })
      .strict(),
    execute: (client, input) =>
      client.getReceivedDocument(input.guid, input.format, input.syntax, { signal: input.signal }),
  }),
  defineTool({
    name: "get_webhook_instances",
    description: "GET /webhook_instances/ — pop the next WebhookInstance from the queue.",
    method: "GET",
    path: "/webhook_instances/",
    operationId: "get_webhook_instances",
    inputSchema: withSignal,
    execute: (client, input) => client.getWebhookInstances({ signal: input.signal }),
  }),
  defineTool({
    name: "delete_webhook_instance",
    description: "DELETE /webhook_instances/{guid} — acknowledge a WebhookInstance.",
    method: "DELETE",
    path: "/webhook_instances/{guid}",
    operationId: "delete_webhook_instance",
    inputSchema: z.object({ guid, ...signal }).strict(),
    execute: (client, input) => client.deleteWebhookInstance(input.guid, { signal: input.signal }),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StorecoveClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => def.invoke(client, input),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StorecoveClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StorecoveClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StorecoveClient());

export type { ClientOptions };
