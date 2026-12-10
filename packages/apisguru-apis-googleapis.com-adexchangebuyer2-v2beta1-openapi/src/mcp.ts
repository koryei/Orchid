/**
 * Semantic MCP server for the Ad Exchange Buyer API II (v2beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AdExchangeBuyerClient,
  type AcceptProposalRequest,
  type AddDealAssociationRequest,
  type AddNoteRequest,
  type CancelNegotiationRequest,
  type Client,
  type ClientUser,
  type ClientUserInvitation,
  type CompleteSetupRequest,
  type Creative,
  type CreativeDealAssociation,
  type FilterSet,
  type JsonObject,
  type Note,
  type PauseProposalDealsRequest,
  type PauseProposalRequest,
  type Proposal,
  type RemoveDealAssociationRequest,
  type ResumeProposalDealsRequest,
  type ResumeProposalRequest,
  type StopWatchingCreativeRequest,
  type WatchCreativeRequest,
} from "./client";

const googleQuerySchema = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  access_token: z.string().optional().describe("OAuth access token."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  callback: z.string().optional().describe("JSONP callback name."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
};

const pageSchema = {
  ...googleQuerySchema,
  pageSize: z.number().int().min(0).optional().describe("Requested page size."),
  pageToken: z.string().optional().describe("Token identifying the page of results to return."),
};

const filterSyntaxSchema = z
  .enum(["FILTER_SYNTAX_UNSPECIFIED", "PQL", "LIST_FILTER"])
  .optional()
  .describe("Syntax the filter is written in.");

const proposalListSchema = {
  ...pageSchema,
  filter: z.string().optional().describe("PQL filter query used to query for proposals."),
  filterSyntax: filterSyntaxSchema,
};

const creativeSchema = z
  .object({
    accountId: z.string().optional(),
    advertiserName: z.string().optional(),
    attributes: z.array(z.string()).optional(),
    clickThroughUrls: z.array(z.string()).optional(),
    creativeId: z.string().optional(),
    dealsStatus: z.string().optional(),
    openAuctionStatus: z.string().optional(),
    version: z.number().int().optional(),
  })
  .passthrough();

const clientSchema = z
  .object({
    clientAccountId: z.string().optional(),
    clientName: z.string().max(255).optional(),
    entityId: z.string().optional(),
    entityName: z.string().optional(),
    entityType: z
      .enum(["ENTITY_TYPE_UNSPECIFIED", "ADVERTISER", "BRAND", "AGENCY", "ENTITY_TYPE_UNCLASSIFIED"])
      .optional(),
    partnerClientId: z.string().optional(),
    role: z
      .enum([
        "CLIENT_ROLE_UNSPECIFIED",
        "CLIENT_DEAL_VIEWER",
        "CLIENT_DEAL_NEGOTIATOR",
        "CLIENT_DEAL_APPROVER",
      ])
      .optional(),
    status: z.enum(["CLIENT_STATUS_UNSPECIFIED", "DISABLED", "ACTIVE"]).optional(),
    visibleToSeller: z.boolean().optional(),
  })
  .passthrough();

const clientUserSchema = z
  .object({
    clientAccountId: z.string().optional(),
    email: z.string().optional(),
    status: z.enum(["USER_STATUS_UNSPECIFIED", "PENDING", "ACTIVE", "DISABLED"]).optional(),
    userId: z.string().optional(),
  })
  .passthrough();

const invitationSchema = z
  .object({
    clientAccountId: z.string().optional(),
    email: z.string().optional(),
    invitationId: z.string().optional(),
  })
  .passthrough();

const proposalSchema = z
  .object({
    buyer: z.record(z.unknown()).optional(),
    deals: z.array(z.record(z.unknown())).optional(),
    displayName: z.string().optional(),
    proposalId: z.string().optional(),
    proposalRevision: z.string().optional(),
    seller: z.record(z.unknown()).optional(),
    buyerContacts: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough();

const filterSetSchema = z
  .object({
    name: z.string().optional(),
    creativeId: z.string().optional(),
    dealId: z.string().optional(),
    environment: z.enum(["ENVIRONMENT_UNSPECIFIED", "WEB", "APP"]).optional(),
    format: z
      .enum([
        "FORMAT_UNSPECIFIED",
        "NATIVE_DISPLAY",
        "NATIVE_VIDEO",
        "NON_NATIVE_DISPLAY",
        "NON_NATIVE_VIDEO",
      ])
      .optional(),
    platforms: z.array(z.enum(["PLATFORM_UNSPECIFIED", "DESKTOP", "TABLET", "MOBILE"])).optional(),
    publisherIdentifiers: z.array(z.string()).optional(),
    sellerNetworkIds: z.array(z.number().int()).optional(),
    timeSeriesGranularity: z
      .enum(["TIME_SERIES_GRANULARITY_UNSPECIFIED", "HOURLY", "DAILY"])
      .optional(),
  })
  .passthrough();

const associationSchema = z
  .object({
    accountId: z.string().optional(),
    creativeId: z.string().optional(),
    dealsId: z.string().optional(),
  })
  .passthrough();

const noteSchema = z
  .object({
    note: z.string().max(1024).optional(),
    noteId: z.string().optional(),
    proposalRevision: z.string().optional(),
  })
  .passthrough();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AdExchangeBuyerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AdExchangeBuyerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AdExchangeBuyerClient) => Promise<unknown>;
}

let sharedClient: AdExchangeBuyerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AdExchangeBuyerClient {
  if (sharedClient === null) {
    sharedClient = new AdExchangeBuyerClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AdExchangeBuyerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "accounts_clients_list",
    description: "Lists all the clients for the current sponsor buyer.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients",
    inputSchema: z.object({
      accountId: z.string().min(1).describe("Numerical account ID of the sponsor buyer."),
      partnerClientId: z.string().optional(),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsClientsList(input),
  }),
  defineTool({
    name: "accounts_clients_create",
    description: "Creates a new client buyer under a sponsor buyer account.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/clients",
    inputSchema: z.object({
      accountId: z.string().min(1),
      body: clientSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsCreate({ accountId: input.accountId }, input.body as Client),
  }),
  defineTool({
    name: "accounts_clients_get",
    description: "Gets a client buyer with a given client account ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsGet({
        accountId: input.accountId,
        clientAccountId: input.clientAccountId,
      }),
  }),
  defineTool({
    name: "accounts_clients_update",
    description: "Updates an existing client buyer.",
    method: "PUT",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      body: clientSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsUpdate(
        { accountId: input.accountId, clientAccountId: input.clientAccountId },
        input.body as Client
      ),
  }),
  defineTool({
    name: "accounts_clients_invitations_list",
    description: "Lists all the client user invitations for a client with a given account ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsClientsInvitationsList(input),
  }),
  defineTool({
    name: "accounts_clients_invitations_create",
    description: "Creates and sends an email invitation to access a client buyer account.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      body: invitationSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsInvitationsCreate(
        { accountId: input.accountId, clientAccountId: input.clientAccountId },
        input.body as ClientUserInvitation
      ),
  }),
  defineTool({
    name: "accounts_clients_invitations_get",
    description: "Retrieves an existing client user invitation.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations/{invitationId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      invitationId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsInvitationsGet({
        accountId: input.accountId,
        clientAccountId: input.clientAccountId,
        invitationId: input.invitationId,
      }),
  }),
  defineTool({
    name: "accounts_clients_users_list",
    description: "Lists all known client users for a specified sponsor buyer account ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsClientsUsersList(input),
  }),
  defineTool({
    name: "accounts_clients_users_get",
    description: "Retrieves an existing client user.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      userId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsUsersGet({
        accountId: input.accountId,
        clientAccountId: input.clientAccountId,
        userId: input.userId,
      }),
  }),
  defineTool({
    name: "accounts_clients_users_update",
    description: "Updates an existing client user; only the user status can change.",
    method: "PUT",
    path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      clientAccountId: z.string().min(1),
      userId: z.string().min(1),
      body: clientUserSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsClientsUsersUpdate(
        {
          accountId: input.accountId,
          clientAccountId: input.clientAccountId,
          userId: input.userId,
        },
        input.body as ClientUser
      ),
  }),
  defineTool({
    name: "accounts_creatives_list",
    description: "Lists creatives belonging to an account.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/creatives",
    inputSchema: z.object({
      accountId: z.string().min(1),
      query: z.string().optional().describe("Optional PQL filter for the listed creatives."),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsCreativesList(input),
  }),
  defineTool({
    name: "accounts_creatives_create",
    description: "Creates a creative under an account.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/creatives",
    inputSchema: z.object({
      accountId: z.string().min(1),
      duplicateIdMode: z.enum(["NO_DUPLICATES", "FORCE_ENABLE_DUPLICATE_IDS"]).optional(),
      body: creativeSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesCreate({ accountId: input.accountId }, input.body as Creative),
  }),
  defineTool({
    name: "accounts_creatives_get",
    description: "Gets a creative by its buyer-defined ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesGet({ accountId: input.accountId, creativeId: input.creativeId }),
  }),
  defineTool({
    name: "accounts_creatives_update",
    description: "Updates a creative.",
    method: "PUT",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      body: creativeSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesUpdate(
        { accountId: input.accountId, creativeId: input.creativeId },
        input.body as Creative
      ),
  }),
  defineTool({
    name: "accounts_creatives_dealAssociations_list",
    description: "Lists all creative-deal associations.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      query: z.string().optional(),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsCreativesDealAssociationsList(input),
  }),
  defineTool({
    name: "accounts_creatives_dealAssociations_add",
    description: "Associates an existing deal with a creative.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:add",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      body: z.object({ association: associationSchema.optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesDealAssociationsAdd(
        { accountId: input.accountId, creativeId: input.creativeId },
        input.body as AddDealAssociationRequest
      ),
  }),
  defineTool({
    name: "accounts_creatives_dealAssociations_remove",
    description: "Removes the association between a deal and a creative.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:remove",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      body: z.object({ association: associationSchema.optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesDealAssociationsRemove(
        { accountId: input.accountId, creativeId: input.creativeId },
        input.body as RemoveDealAssociationRequest
      ),
  }),
  defineTool({
    name: "accounts_creatives_stopWatching",
    description: "Stops watching a creative so push notifications are no longer sent.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}:stopWatching",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      body: z.object({}).passthrough().optional(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesStopWatching(
        { accountId: input.accountId, creativeId: input.creativeId },
        (input.body ?? {}) as StopWatchingCreativeRequest
      ),
  }),
  defineTool({
    name: "accounts_creatives_watch",
    description: "Watches a creative so push notifications are sent when it changes status.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}:watch",
    inputSchema: z.object({
      accountId: z.string().min(1),
      creativeId: z.string().min(1),
      body: z.object({ topic: z.string().optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsCreativesWatch(
        { accountId: input.accountId, creativeId: input.creativeId },
        input.body as WatchCreativeRequest
      ),
  }),
  defineTool({
    name: "accounts_finalizedProposals_list",
    description: "Lists finalized proposals, regardless of renegotiation state.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/finalizedProposals",
    inputSchema: z.object({ accountId: z.string().min(1), ...proposalListSchema }),
    handler: (input, client) => client.accountsFinalizedProposalsList(input),
  }),
  defineTool({
    name: "accounts_finalizedProposals_pause",
    description: "Updates given finalized deals to pause serving.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:pause",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z
        .object({
          externalDealIds: z.array(z.string()).optional(),
          reason: z.string().max(1000).optional(),
        })
        .passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsFinalizedProposalsPause(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as PauseProposalDealsRequest
      ),
  }),
  defineTool({
    name: "accounts_finalizedProposals_resume",
    description: "Updates given finalized deals to resume serving.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:resume",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z
        .object({ externalDealIds: z.array(z.string()).optional() })
        .passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsFinalizedProposalsResume(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as ResumeProposalDealsRequest
      ),
  }),
  defineTool({
    name: "accounts_products_list",
    description: "Lists all products visible to the buyer, optionally filtered by PQL.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/products",
    inputSchema: z.object({
      accountId: z.string().min(1),
      filter: z.string().optional(),
      ...pageSchema,
    }),
    handler: (input, client) => client.accountsProductsList(input),
  }),
  defineTool({
    name: "accounts_products_get",
    description: "Gets the requested product by ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/products/{productId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      productId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProductsGet({ accountId: input.accountId, productId: input.productId }),
  }),
  defineTool({
    name: "accounts_proposals_list",
    description: "Lists proposals, optionally filtered with a PQL query.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/proposals",
    inputSchema: z.object({ accountId: z.string().min(1), ...proposalListSchema }),
    handler: (input, client) => client.accountsProposalsList(input),
  }),
  defineTool({
    name: "accounts_proposals_create",
    description: "Creates the given proposal; the server assigns unique IDs.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals",
    inputSchema: z.object({
      accountId: z.string().min(1),
      body: proposalSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsCreate({ accountId: input.accountId }, input.body as Proposal),
  }),
  defineTool({
    name: "accounts_proposals_get",
    description: "Gets a proposal at its head revision given its ID.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsGet({ accountId: input.accountId, proposalId: input.proposalId }),
  }),
  defineTool({
    name: "accounts_proposals_update",
    description: "Updates the given proposal at the client known revision number.",
    method: "PUT",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: proposalSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsUpdate(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as Proposal
      ),
  }),
  defineTool({
    name: "accounts_proposals_accept",
    description: "Marks the proposal as accepted at the given revision number.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:accept",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({ proposalRevision: z.string().optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsAccept(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as AcceptProposalRequest
      ),
  }),
  defineTool({
    name: "accounts_proposals_addNote",
    description: "Creates a new note and attaches it to the proposal.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:addNote",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({ note: noteSchema.optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsAddNote(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as AddNoteRequest
      ),
  }),
  defineTool({
    name: "accounts_proposals_cancelNegotiation",
    description: "Cancels an ongoing negotiation on a proposal.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:cancelNegotiation",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({}).passthrough().optional(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsCancelNegotiation(
        { accountId: input.accountId, proposalId: input.proposalId },
        (input.body ?? {}) as CancelNegotiationRequest
      ),
  }),
  defineTool({
    name: "accounts_proposals_completeSetup",
    description: "Marks the proposal's setup step as complete and notifies the seller.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:completeSetup",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({}).passthrough().optional(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsCompleteSetup(
        { accountId: input.accountId, proposalId: input.proposalId },
        (input.body ?? {}) as CompleteSetupRequest
      ),
  }),
  defineTool({
    name: "accounts_proposals_pause",
    description: "Updates the given proposal to pause serving.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:pause",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({ reason: z.string().max(1000).optional() }).passthrough(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsPause(
        { accountId: input.accountId, proposalId: input.proposalId },
        input.body as PauseProposalRequest
      ),
  }),
  defineTool({
    name: "accounts_proposals_resume",
    description: "Updates the given proposal to resume serving.",
    method: "POST",
    path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:resume",
    inputSchema: z.object({
      accountId: z.string().min(1),
      proposalId: z.string().min(1),
      body: z.object({}).passthrough().optional(),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsProposalsResume(
        { accountId: input.accountId, proposalId: input.proposalId },
        (input.body ?? {}) as ResumeProposalRequest
      ),
  }),
  defineTool({
    name: "accounts_publisherProfiles_list",
    description: "Lists all publisher profiles visible to the buyer.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/publisherProfiles",
    inputSchema: z.object({ accountId: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.accountsPublisherProfilesList(input),
  }),
  defineTool({
    name: "accounts_publisherProfiles_get",
    description: "Gets the requested publisher profile by id.",
    method: "GET",
    path: "/v2beta1/accounts/{accountId}/publisherProfiles/{publisherProfileId}",
    inputSchema: z.object({
      accountId: z.string().min(1),
      publisherProfileId: z.string().min(1),
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.accountsPublisherProfilesGet({
        accountId: input.accountId,
        publisherProfileId: input.publisherProfileId,
      }),
  }),
  defineTool({
    name: "buyers_filterSets_bidMetrics_list",
    description: "Lists all metrics that are measured in terms of number of bids.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/bidMetrics",
    inputSchema: z.object({
      filterSetName: z.string().min(1).describe("Resource name of the filter set."),
      ...pageSchema,
    }),
    handler: (input, client) => client.buyersFilterSetsBidMetricsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_bidResponseErrors_list",
    description: "Lists all errors that occurred in bid responses.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/bidResponseErrors",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsBidResponseErrorsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_bidResponsesWithoutBids_list",
    description: "Lists all reasons bid responses were considered to have no applicable bids.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/bidResponsesWithoutBids",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsBidResponsesWithoutBidsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_filteredBidRequests_list",
    description: "Lists all reasons that caused a bid request not to be sent for an impression.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/filteredBidRequests",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsFilteredBidRequestsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_filteredBids_list",
    description: "Lists all reasons for which bids were filtered.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/filteredBids",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsFilteredBidsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_filteredBids_creatives_list",
    description: "Lists all creatives associated with a specific filtered bid reason.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/creatives",
    inputSchema: z.object({
      filterSetName: z.string().min(1),
      creativeStatusId: z.number().int().describe("Creative status ID to break down by creative."),
      ...pageSchema,
    }),
    handler: (input, client) => client.buyersFilterSetsFilteredBidsCreativesList(input),
  }),
  defineTool({
    name: "buyers_filterSets_filteredBids_details_list",
    description: "Lists all details associated with a specific filtered bid reason.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/details",
    inputSchema: z.object({
      filterSetName: z.string().min(1),
      creativeStatusId: z.number().int().describe("Creative status ID to break down by detail."),
      ...pageSchema,
    }),
    handler: (input, client) => client.buyersFilterSetsFilteredBidsDetailsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_impressionMetrics_list",
    description: "Lists all metrics that are measured in terms of number of impressions.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/impressionMetrics",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsImpressionMetricsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_losingBids_list",
    description: "Lists all reasons for which bids lost in the auction.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/losingBids",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsLosingBidsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_nonBillableWinningBids_list",
    description: "Lists all reasons for which winning bids were not billable.",
    method: "GET",
    path: "/v2beta1/{filterSetName}/nonBillableWinningBids",
    inputSchema: z.object({ filterSetName: z.string().min(1), ...pageSchema }),
    handler: (input, client) => client.buyersFilterSetsNonBillableWinningBidsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_delete",
    description: "Deletes the requested filter set from the account with the given account ID.",
    method: "DELETE",
    path: "/v2beta1/{name}",
    inputSchema: z.object({
      name: z.string().min(1).describe("Full resource name of the filter set to delete."),
      ...googleQuerySchema,
    }),
    handler: (input, client) => client.buyersFilterSetsDelete({ name: input.name }),
  }),
  defineTool({
    name: "buyers_filterSets_get",
    description: "Retrieves the requested filter set for the account with the given account ID.",
    method: "GET",
    path: "/v2beta1/{name}",
    inputSchema: z.object({
      name: z.string().min(1).describe("Full resource name of the filter set to retrieve."),
      ...googleQuerySchema,
    }),
    handler: (input, client) => client.buyersFilterSetsGet({ name: input.name }),
  }),
  defineTool({
    name: "buyers_filterSets_list",
    description: "Lists all filter sets for the account with the given account ID.",
    method: "GET",
    path: "/v2beta1/{ownerName}/filterSets",
    inputSchema: z.object({
      ownerName: z.string().min(1).describe("Owner (bidder or account) of the filter sets."),
      ...pageSchema,
    }),
    handler: (input, client) => client.buyersFilterSetsList(input),
  }),
  defineTool({
    name: "buyers_filterSets_create",
    description: "Creates the specified filter set for the account with the given account ID.",
    method: "POST",
    path: "/v2beta1/{ownerName}/filterSets",
    inputSchema: z.object({
      ownerName: z.string().min(1),
      isTransient: z.boolean().optional().describe("Whether the filter set is transient."),
      body: filterSetSchema,
      ...googleQuerySchema,
    }),
    handler: (input, client) =>
      client.buyersFilterSetsCreate({ ownerName: input.ownerName }, input.body as FilterSet),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AdExchangeBuyerClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Unused type re-exports kept for schema inference parity. */
export type McpSchemaTypes = {
  association: CreativeDealAssociation;
  note: Note;
};
