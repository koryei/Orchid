import type { EndpointRow } from "../types";

/**
 * Endpoint rows 1-14, in document order: auction packages, proposals,
 * finalized deals, clients and publisher profiles.
 *
 * Each row is `[method, path, operationId suffix, SDK method name]`. The
 * operationId suffix is appended to the shared `authorizedbuyersmarketplace.
 * buyers.` prefix, which keeps the table (and the shipped bundle) tiny.
 */
export const PART_1: readonly EndpointRow[] = [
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
];
