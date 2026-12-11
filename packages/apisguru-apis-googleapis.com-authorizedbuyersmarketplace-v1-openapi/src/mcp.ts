import { z } from "zod";
import {
  ApiError,
  AuthorizedBuyersMarketplaceClient,
  redactSecrets,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi";
const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* Input budget guards (ReDoS / oversized / deep-nesting denial of service) */
/* ------------------------------------------------------------------ */

/** Maximum serialized MCP tool input accepted before Zod runs. */
export const MAX_MCP_INPUT_BYTES = 256_000;
/** Maximum JSON nesting depth accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_DEPTH = 16;
/** Maximum number of nodes accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_NODES = 20_000;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Fail fast on hostile MCP inputs: oversized payloads, pathological nesting,
 * node-count blowups and prototype-polluting keys. Runs before Zod so the
 * schemas never see unbounded data.
 */
export function assertInputBudget(input: unknown): void {
  if (input === undefined || input === null) {
    return;
  }
  if (typeof input === "string") {
    if (new TextEncoder().encode(input).length > MAX_MCP_INPUT_BYTES) {
      throw new Error("MCP input exceeds size budget");
    }
    return;
  }
  if (typeof input !== "object") {
    return;
  }
  const serialized = JSON.stringify(input);
  if (serialized === undefined) {
    throw new Error("MCP input is not JSON serializable");
  }
  if (new TextEncoder().encode(serialized).length > MAX_MCP_INPUT_BYTES) {
    throw new Error("MCP input exceeds size budget");
  }
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_MCP_INPUT_NODES) {
      throw new Error("MCP input exceeds node budget");
    }
    if (depth > MAX_MCP_INPUT_DEPTH) {
      throw new Error("MCP input exceeds nesting budget");
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
      return;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        if (BLOCKED_KEYS.has(key)) {
          throw new Error(`Blocked prototype-polluting key: ${key}`);
        }
        walk(entry, depth + 1);
      }
    }
  };
  walk(input, 0);
}

/* ------------------------------------------------------------------ */
/* Shared schema fragments                                            */
/* ------------------------------------------------------------------ */

const MAX_NAME = 255;
const MAX_FILTER = 1_000;

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).max(4_096).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().max(128).optional().describe("JSONP callback name."),
  fields: z.string().max(1_024).optional().describe("Selector specifying which fields to include."),
  key: z.string().max(256).optional().describe("API key."),
  oauthToken: z.string().max(4_096).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller."),
  uploadProtocol: z.string().max(64).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().max(64).optional().describe("Legacy upload protocol for media requests."),
};

const pageShape = {
  pageSize: z.number().int().positive().max(1_000).optional().describe("Maximum number of results per page."),
  pageToken: z.string().min(1).max(4_096).optional().describe("Token identifying the page of results."),
};

const resourceName = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .refine((value) => !/(^|[/\\])\.\.?([/\\]|$)/.test(value), "Path traversal is not allowed")
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed");

const filterShape = z.string().max(MAX_FILTER).optional();

const moneySchema = z
  .object({
    currencyCode: z.string().max(8).optional().describe("ISO 4217 currency code."),
    units: z.string().max(32).optional().describe("Whole units of the amount."),
    nanos: z.number().int().optional().describe("Nano units of the amount."),
  })
  .strict();

const priceSchema = z
  .object({
    amount: moneySchema.optional().describe("The actual price with currency."),
    type: z.enum(["TYPE_UNSPECIFIED", "CPM", "CPD"]).optional().describe("Pricing type."),
  })
  .strict();

const criteriaTargetingSchema = z
  .object({
    excludedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to exclude."),
    targetedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to include."),
  })
  .strict();

const adSizeSchema = z
  .object({
    type: z.enum(["TYPE_UNSPECIFIED", "PIXEL", "INTERSTITIAL", "NATIVE", "FLUID"]).optional(),
    width: z.string().max(32).optional(),
    height: z.string().max(32).optional(),
  })
  .strict();

const inventorySizeTargetingSchema = z
  .object({
    excludedInventorySizes: z.array(adSizeSchema).max(200).optional(),
    targetedInventorySizes: z.array(adSizeSchema).max(200).optional(),
  })
  .strict();

const contactSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    email: z.string().max(320).optional(),
  })
  .strict();

const preferredDealTermsSchema = z
  .object({ fixedPrice: priceSchema.optional() })
  .strict();

const programmaticGuaranteedTermsSchema = z
  .object({
    fixedPrice: priceSchema.optional(),
    guaranteedLooks: z.string().max(64).optional(),
    impressionCap: z.string().max(64).optional(),
    minimumDailyLooks: z.string().max(64).optional(),
    percentShareOfVoice: z.string().max(64).optional(),
    reservationType: z.enum(["RESERVATION_TYPE_UNSPECIFIED", "STANDARD", "SPONSORSHIP"]).optional(),
  })
  .strict();

const noteSchema = z
  .object({
    note: z.string().max(1024).optional().describe("Text of the note."),
    createTime: z.string().max(64).optional(),
    creatorRole: z.enum(["BUYER_SELLER_ROLE_UNSPECIFIED", "BUYER", "SELLER"]).optional(),
  })
  .strict();

const dealSchema = z
  .object({
    name: resourceName.optional(),
    displayName: z.string().max(MAX_NAME).optional(),
    description: z.string().max(2_000).optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    proposalRevision: z.string().max(64).optional(),
    publisherProfile: resourceName.optional(),
    estimatedGrossSpend: moneySchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
    targeting: z
      .object({
        geoTargeting: criteriaTargetingSchema.optional(),
        userListTargeting: criteriaTargetingSchema.optional(),
        inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const clientSchema = z
  .object({
    displayName: z.string().max(255).optional().describe("Display name shown to publishers."),
    partnerClientId: z.string().max(255).optional().describe("Buyer-namespaced unique identifier."),
    role: z
      .enum(["CLIENT_ROLE_UNSPECIFIED", "CLIENT_DEAL_VIEWER", "CLIENT_DEAL_NEGOTIATOR", "CLIENT_DEAL_APPROVER"])
      .optional()
      .describe("Role assigned to the client."),
    sellerVisible: z.boolean().optional().describe("Whether sellers can see the client."),
  })
  .strict();

const clientUserSchema = z
  .object({
    email: z.string().email().max(320).optional().describe("Email address unique within the client."),
  })
  .strict();

const subscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to subscribe.") })
  .strict();

const unsubscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to unsubscribe.") })
  .strict();

const sendRfpSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    publisherProfile: resourceName.optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    note: z.string().max(1024).optional(),
    client: resourceName.optional(),
    buyerContacts: z.array(contactSchema).max(100).optional(),
    estimatedGrossSpend: moneySchema.optional(),
    geoTargeting: criteriaTargetingSchema.optional(),
    inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
  })
  .strict();

const addCreativeSchema = z
  .object({ creative: z.string().min(1).max(MAX_NAME).optional().describe("Creative resource name.") })
  .strict();

const acceptProposalSchema = z
  .object({ proposalRevision: z.string().max(64).optional().describe("Last known proposal revision.") })
  .strict();

const pauseSchema = z
  .object({ reason: z.string().max(1000).optional().describe("Reason shown to the seller.") })
  .strict();

const addNoteSchema = z.object({ note: noteSchema.optional() }).strict();

const batchUpdateDealsSchema = z
  .object({
    requests: z
      .array(z.object({ deal: dealSchema.optional(), updateMask: z.string().max(1_024).optional() }).strict())
      .max(100)
      .optional()
      .describe("Deal update requests."),
  })
  .strict();

const emptyBodySchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Tool plumbing                                                      */
/* ------------------------------------------------------------------ */

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

async function runTool<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertInputBudget(input);
  } catch (error) {
    return errorResult(error);
  }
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => runTool(spec.inputSchema, input, spec.execute),
  };
}

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                     */
/* ------------------------------------------------------------------ */

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AuthorizedBuyersMarketplaceClient): readonly McpTool[] {
  return [
    defineTool({
      name: "buyers_auction_packages_subscribe_clients",
      description: "Subscribe clients of the buyer to an auction package (POST /v1/{auctionPackage}:subscribeClients).",
      method: "POST",
      path: "/v1/{auctionPackage}:subscribeClients",
      operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribeClients",
      inputSchema: z
        .object({ ...commonShape, auctionPackage: resourceName, body: subscribeClientsSchema.optional() })
        .strict(),
      execute: (parsed) => client.subscribeClients(parsed.auctionPackage, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_auction_packages_unsubscribe_clients",
      description: "Unsubscribe clients of the buyer from an auction package (POST /v1/{auctionPackage}:unsubscribeClients).",
      method: "POST",
      path: "/v1/{auctionPackage}:unsubscribeClients",
      operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribeClients",
      inputSchema: z
        .object({ ...commonShape, auctionPackage: resourceName, body: unsubscribeClientsSchema.optional() })
        .strict(),
      execute: (parsed) => client.unsubscribeClients(parsed.auctionPackage, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_auction_packages_subscribe",
      description: "Subscribe the specified buyer to an auction package (POST /v1/{name}:subscribe).",
      method: "POST",
      path: "/v1/{name}:subscribe",
      operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribe",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.subscribeAuctionPackage(parsed.name, {}, parsed),
    }),
    defineTool({
      name: "buyers_auction_packages_unsubscribe",
      description: "Unsubscribe the specified buyer from an auction package (POST /v1/{name}:unsubscribe).",
      method: "POST",
      path: "/v1/{name}:unsubscribe",
      operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribe",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.unsubscribeAuctionPackage(parsed.name, {}, parsed),
    }),
    defineTool({
      name: "buyers_auction_packages_list",
      description: "List auction packages subscribed by a buyer and its clients (GET /v1/{parent}/auctionPackages).",
      method: "GET",
      path: "/v1/{parent}/auctionPackages",
      operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName }).strict(),
      execute: (parsed) => client.listAuctionPackages(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_proposals_send_rfp",
      description: "Send a request for proposal to a publisher (POST /v1/{buyer}/proposals:sendRfp).",
      method: "POST",
      path: "/v1/{buyer}/proposals:sendRfp",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.sendRfp",
      inputSchema: z.object({ ...commonShape, buyer: resourceName, body: sendRfpSchema.optional() }).strict(),
      execute: (parsed) => client.sendRfp(parsed.buyer, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_finalized_deals_add_creative",
      description: "Add a creative to a finalized deal (POST /v1/{deal}:addCreative).",
      method: "POST",
      path: "/v1/{deal}:addCreative",
      operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.addCreative",
      inputSchema: z.object({ ...commonShape, deal: resourceName, body: addCreativeSchema.optional() }).strict(),
      execute: (parsed) => client.addCreative(parsed.deal, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_finalized_deals_set_ready_to_serve",
      description: "Mark a finalized deal as ready to serve (POST /v1/{deal}:setReadyToServe).",
      method: "POST",
      path: "/v1/{deal}:setReadyToServe",
      operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.setReadyToServe",
      inputSchema: z.object({ ...commonShape, deal: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.setReadyToServe(parsed.deal, {}, parsed),
    }),
    defineTool({
      name: "buyers_clients_users_delete",
      description: "Delete a client user (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "authorizedbuyersmarketplace.buyers.clients.users.delete",
      inputSchema: z.object({ ...commonShape, name: resourceName }).strict(),
      execute: (parsed) => client.deleteClientUser(parsed.name, parsed),
    }),
    defineTool({
      name: "buyers_publisher_profiles_get",
      description: "Get a publisher profile by name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.get",
      inputSchema: z.object({ ...commonShape, name: resourceName }).strict(),
      execute: (parsed) => client.getPublisherProfile(parsed.name, parsed),
    }),
    defineTool({
      name: "buyers_proposals_deals_patch",
      description: "Update a deal at the buyer known revision number (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.patch",
      inputSchema: z
        .object({ ...commonShape, name: resourceName, updateMask: z.string().max(1_024).optional(), body: dealSchema.optional() })
        .strict(),
      execute: (parsed) => client.patchDeal(parsed.name, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_proposals_accept",
      description: "Accept a proposal at the given revision number (POST /v1/{name}:accept).",
      method: "POST",
      path: "/v1/{name}:accept",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.accept",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: acceptProposalSchema.optional() }).strict(),
      execute: (parsed) => client.acceptProposal(parsed.name, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_clients_users_activate",
      description: "Activate an existing client user (POST /v1/{name}:activate).",
      method: "POST",
      path: "/v1/{name}:activate",
      operationId: "authorizedbuyersmarketplace.buyers.clients.users.activate",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.activateClientUser(parsed.name, {}, parsed),
    }),
    defineTool({
      name: "buyers_clients_users_deactivate",
      description: "Deactivate an existing client user (POST /v1/{name}:deactivate).",
      method: "POST",
      path: "/v1/{name}:deactivate",
      operationId: "authorizedbuyersmarketplace.buyers.clients.users.deactivate",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.deactivateClientUser(parsed.name, {}, parsed),
    }),
    defineTool({
      name: "buyers_finalized_deals_pause",
      description: "Pause serving of a finalized deal (POST /v1/{name}:pause).",
      method: "POST",
      path: "/v1/{name}:pause",
      operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.pause",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: pauseSchema.optional() }).strict(),
      execute: (parsed) => client.pauseFinalizedDeal(parsed.name, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_finalized_deals_resume",
      description: "Resume serving of a finalized deal (POST /v1/{name}:resume).",
      method: "POST",
      path: "/v1/{name}:resume",
      operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.resume",
      inputSchema: z.object({ ...commonShape, name: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.resumeFinalizedDeal(parsed.name, {}, parsed),
    }),
    defineTool({
      name: "buyers_clients_list",
      description: "List all clients of the current buyer (GET /v1/{parent}/clients).",
      method: "GET",
      path: "/v1/{parent}/clients",
      operationId: "authorizedbuyersmarketplace.buyers.clients.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName, filter: filterShape }).strict(),
      execute: (parsed) => client.listClients(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_clients_create",
      description: "Create a new client (POST /v1/{parent}/clients).",
      method: "POST",
      path: "/v1/{parent}/clients",
      operationId: "authorizedbuyersmarketplace.buyers.clients.create",
      inputSchema: z.object({ ...commonShape, parent: resourceName, body: clientSchema.optional() }).strict(),
      execute: (parsed) => client.createClient(parsed.parent, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_proposals_deals_list",
      description: "List all deals in a proposal (GET /v1/{parent}/deals).",
      method: "GET",
      path: "/v1/{parent}/deals",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName }).strict(),
      execute: (parsed) => client.listDeals(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_proposals_deals_batch_update",
      description: "Batch update multiple deals in the same proposal (POST /v1/{parent}/deals:batchUpdate).",
      method: "POST",
      path: "/v1/{parent}/deals:batchUpdate",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.batchUpdate",
      inputSchema: z
        .object({ ...commonShape, parent: resourceName, body: batchUpdateDealsSchema.optional() })
        .strict(),
      execute: (parsed) => client.batchUpdateDeals(parsed.parent, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_finalized_deals_list",
      description: "List finalized deals for a buyer or bidder (GET /v1/{parent}/finalizedDeals).",
      method: "GET",
      path: "/v1/{parent}/finalizedDeals",
      operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.list",
      inputSchema: z
        .object({
          ...commonShape,
          ...pageShape,
          parent: resourceName,
          filter: filterShape,
          orderBy: z.string().max(256).optional(),
        })
        .strict(),
      execute: (parsed) => client.listFinalizedDeals(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_proposals_list",
      description: "List proposals owned by a buyer (GET /v1/{parent}/proposals).",
      method: "GET",
      path: "/v1/{parent}/proposals",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName, filter: filterShape }).strict(),
      execute: (parsed) => client.listProposals(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_publisher_profiles_list",
      description: "List publisher profiles visible to a buyer (GET /v1/{parent}/publisherProfiles).",
      method: "GET",
      path: "/v1/{parent}/publisherProfiles",
      operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName, filter: filterShape }).strict(),
      execute: (parsed) => client.listPublisherProfiles(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_clients_users_list",
      description: "List all client users of a client (GET /v1/{parent}/users).",
      method: "GET",
      path: "/v1/{parent}/users",
      operationId: "authorizedbuyersmarketplace.buyers.clients.users.list",
      inputSchema: z.object({ ...commonShape, ...pageShape, parent: resourceName }).strict(),
      execute: (parsed) => client.listClientUsers(parsed.parent, parsed),
    }),
    defineTool({
      name: "buyers_clients_users_create",
      description: "Create a new client user in INVITED state (POST /v1/{parent}/users).",
      method: "POST",
      path: "/v1/{parent}/users",
      operationId: "authorizedbuyersmarketplace.buyers.clients.users.create",
      inputSchema: z.object({ ...commonShape, parent: resourceName, body: clientUserSchema.optional() }).strict(),
      execute: (parsed) => client.createClientUser(parsed.parent, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_proposals_add_note",
      description: "Create a note for a proposal and send it to the seller (POST /v1/{proposal}:addNote).",
      method: "POST",
      path: "/v1/{proposal}:addNote",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.addNote",
      inputSchema: z.object({ ...commonShape, proposal: resourceName, body: addNoteSchema.optional() }).strict(),
      execute: (parsed) => client.addNote(parsed.proposal, parsed.body, parsed),
    }),
    defineTool({
      name: "buyers_proposals_cancel_negotiation",
      description: "Cancel an ongoing negotiation on a proposal (POST /v1/{proposal}:cancelNegotiation).",
      method: "POST",
      path: "/v1/{proposal}:cancelNegotiation",
      operationId: "authorizedbuyersmarketplace.buyers.proposals.cancelNegotiation",
      inputSchema: z.object({ ...commonShape, proposal: resourceName, body: emptyBodySchema.optional() }).strict(),
      execute: (parsed) => client.cancelNegotiation(parsed.proposal, {}, parsed),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AuthorizedBuyersMarketplaceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AuthorizedBuyersMarketplaceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AuthorizedBuyersMarketplaceClient());

export type { ClientOptions };
