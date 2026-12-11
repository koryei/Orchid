import type { EndpointRow } from "../types";

/**
 * Endpoint rows 15-27, in document order: collection list/create and the
 * proposal and auction-package actions.
 *
 * Each row is `[method, path, operationId suffix, SDK method name]`.
 */
export const PART_2: readonly EndpointRow[] = [
  ["POST", "/v1/{name}:unsubscribe", "auctionPackages.unsubscribe", "unsubscribeAuctionPackage"],
  ["GET", "/v1/{parent}/auctionPackages", "auctionPackages.list", "listAuctionPackages"],
  ["GET", "/v1/{parent}/clients", "clients.list", "listClients"],
  ["POST", "/v1/{parent}/clients", "clients.create", "createClient"],
  ["GET", "/v1/{parent}/deals", "proposals.deals.list", "listDeals"],
  ["POST", "/v1/{parent}/deals:batchUpdate", "proposals.deals.batchUpdate", "batchUpdateDeals"],
  ["GET", "/v1/{parent}/finalizedDeals", "finalizedDeals.list", "listFinalizedDeals"],
  ["GET", "/v1/{parent}/proposals", "proposals.list", "listProposals"],
  ["GET", "/v1/{parent}/publisherProfiles", "publisherProfiles.list", "listPublisherProfiles"],
  ["GET", "/v1/{parent}/users", "clients.users.list", "listClientUsers"],
  ["POST", "/v1/{parent}/users", "clients.users.create", "createClientUser"],
  ["POST", "/v1/{proposal}:addNote", "proposals.addNote", "addNote"],
  ["POST", "/v1/{proposal}:cancelNegotiation", "proposals.cancelNegotiation", "cancelNegotiation"],
];
