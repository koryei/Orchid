import type { EndpointRow } from "../client";

/** Endpoint rows 1-14 of the Authorized Buyers Marketplace API. */
export const PART_1: readonly EndpointRow[] = [
  { method: "POST", path: "/v1/{auctionPackage}:subscribeClients", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribeClients", name: "subscribeClients" },
  { method: "POST", path: "/v1/{auctionPackage}:unsubscribeClients", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribeClients", name: "unsubscribeClients" },
  { method: "POST", path: "/v1/{buyer}/proposals:sendRfp", operationId: "authorizedbuyersmarketplace.buyers.proposals.sendRfp", name: "sendRfp" },
  { method: "POST", path: "/v1/{deal}:addCreative", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.addCreative", name: "addCreative" },
  { method: "POST", path: "/v1/{deal}:setReadyToServe", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.setReadyToServe", name: "setReadyToServe" },
  { method: "DELETE", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.clients.users.delete", name: "deleteClientUser" },
  { method: "GET", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.get", name: "getPublisherProfile" },
  { method: "PATCH", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.patch", name: "patchDeal" },
  { method: "POST", path: "/v1/{name}:accept", operationId: "authorizedbuyersmarketplace.buyers.proposals.accept", name: "acceptProposal" },
  { method: "POST", path: "/v1/{name}:activate", operationId: "authorizedbuyersmarketplace.buyers.clients.users.activate", name: "activateClientUser" },
  { method: "POST", path: "/v1/{name}:deactivate", operationId: "authorizedbuyersmarketplace.buyers.clients.users.deactivate", name: "deactivateClientUser" },
  { method: "POST", path: "/v1/{name}:pause", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.pause", name: "pauseFinalizedDeal" },
  { method: "POST", path: "/v1/{name}:resume", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.resume", name: "resumeFinalizedDeal" },
  { method: "POST", path: "/v1/{name}:subscribe", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribe", name: "subscribeAuctionPackage" },
];
