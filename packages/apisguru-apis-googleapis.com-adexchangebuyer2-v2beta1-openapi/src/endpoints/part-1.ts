/**
 * Route table, part 1 of 2: accounts, clients, creatives and proposals.
 *
 * One row per OpenAPI operation: HTTP method, path template, MCP tool name and
 * the query parameters the operation accepts beyond the path placeholders.
 * Query groups (`gq`, `page`, `proposal`) are expanded by the schema builder.
 */
import { defineRows } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/routes";

/** First half of the Ad Exchange Buyer API II route table. */
export const ROUTES_PART_1 = defineRows([
  ["GET", "/v2beta1/accounts/{accountId}/clients", "accounts_clients_list", "page,partnerClientId"],
  ["POST", "/v2beta1/accounts/{accountId}/clients", "accounts_clients_create", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", "accounts_clients_get", "gq"],
  ["PUT", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", "accounts_clients_update", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", "accounts_clients_invitations_list", "page"],
  ["POST", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", "accounts_clients_invitations_create", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations/{invitationId}", "accounts_clients_invitations_get", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users", "accounts_clients_users_list", "page"],
  ["GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", "accounts_clients_users_get", "gq"],
  ["PUT", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", "accounts_clients_users_update", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/creatives", "accounts_creatives_list", "page,query"],
  ["POST", "/v2beta1/accounts/{accountId}/creatives", "accounts_creatives_create", "gq,duplicateIdMode"],
  ["GET", "/v2beta1/accounts/{accountId}/creatives/{creativeId}", "accounts_creatives_get", "gq"],
  ["PUT", "/v2beta1/accounts/{accountId}/creatives/{creativeId}", "accounts_creatives_update", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations", "accounts_creatives_dealAssociations_list", "page,query"],
  ["POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:add", "accounts_creatives_dealAssociations_add", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:remove", "accounts_creatives_dealAssociations_remove", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}:stopWatching", "accounts_creatives_stopWatching", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}:watch", "accounts_creatives_watch", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/finalizedProposals", "accounts_finalizedProposals_list", "proposal"],
  ["POST", "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:pause", "accounts_finalizedProposals_pause", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:resume", "accounts_finalizedProposals_resume", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/products", "accounts_products_list", "page,filter"],
  ["GET", "/v2beta1/accounts/{accountId}/products/{productId}", "accounts_products_get", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/proposals", "accounts_proposals_list", "proposal"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals", "accounts_proposals_create", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/proposals/{proposalId}", "accounts_proposals_get", "gq"],
  ["PUT", "/v2beta1/accounts/{accountId}/proposals/{proposalId}", "accounts_proposals_update", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:accept", "accounts_proposals_accept", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:addNote", "accounts_proposals_addNote", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:cancelNegotiation", "accounts_proposals_cancelNegotiation", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:completeSetup", "accounts_proposals_completeSetup", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:pause", "accounts_proposals_pause", "gq"],
  ["POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:resume", "accounts_proposals_resume", "gq"],
  ["GET", "/v2beta1/accounts/{accountId}/publisherProfiles", "accounts_publisherProfiles_list", "page"],
  ["GET", "/v2beta1/accounts/{accountId}/publisherProfiles/{publisherProfileId}", "accounts_publisherProfiles_get", "gq"],
  ["GET", "/v2beta1/{filterSetName}/bidMetrics", "buyers_filterSets_bidMetrics_list", "page"],
]);
