/**
 * Endpoint rows of the Authorized Buyers Marketplace document, in document
 * order: `[method, path, operationId suffix, SDK method name]`.
 *
 * The suffix is appended to `authorizedbuyersmarketplace.buyers.` to rebuild
 * the full operationId, which keeps the table (and the shipped bundle) tiny.
 */
import type { EndpointRow } from "./types";

export const ROWS: readonly EndpointRow[] = [
  ["POST", "/v1/{auctionPackage}:subscribeClients", "auctionPackages.subscribeClients", "subscribeClients"],
  ["POST", "/v1/{auctionPackage}:unsubscribeClients", "auctionPackages.unsubscribeClients", "unsubscribeClients"],
  ["POST", "/v1/{buyer}/proposals:sendRfp", "proposals.sendRfp", "sendRfp"],
  ["POST", "/v1/{deal}:addCreative", "finalizedDeals.addCreative", "addCreative"],
  ["POST", "/v1/{deal}:setReadyToServe", "finalizedDeals.setReadyToServe", "setReadyToServe"],
  ["DELETE", "/v1/{name}", "clients.users.delete", "deleteClientUser"],
  ["GET", "/v1/{name}", "publisherProfiles.get", "getPublisherProfile"],
  ["PATCH", "/v1/{name}", "proposals.deals.patch", "patchDeal"],
  ["POST", "/v1/{name}:accept", "proposals.accept", "acceptProposal"],
  ["POST", "/v1/{name}:activate", "clients.users.activate", "activateClientUser"],
  ["POST", "/v1/{name}:deactivate", "clients.users.deactivate", "deactivateClientUser"],
  ["POST", "/v1/{name}:pause", "finalizedDeals.pause", "pauseFinalizedDeal"],
  ["POST", "/v1/{name}:resume", "finalizedDeals.resume", "resumeFinalizedDeal"],
  ["POST", "/v1/{name}:subscribe", "auctionPackages.subscribe", "subscribeAuctionPackage"],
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
