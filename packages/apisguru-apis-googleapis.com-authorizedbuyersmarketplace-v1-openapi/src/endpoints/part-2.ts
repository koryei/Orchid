import type { EndpointRow } from "../client";

/** Endpoint rows 15-27 of the Authorized Buyers Marketplace API. */
export const PART_2: readonly EndpointRow[] = [
  { method: "POST", path: "/v1/{name}:unsubscribe", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribe", name: "unsubscribeAuctionPackage" },
  { method: "GET", path: "/v1/{parent}/auctionPackages", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.list", name: "listAuctionPackages" },
  { method: "GET", path: "/v1/{parent}/clients", operationId: "authorizedbuyersmarketplace.buyers.clients.list", name: "listClients" },
  { method: "POST", path: "/v1/{parent}/clients", operationId: "authorizedbuyersmarketplace.buyers.clients.create", name: "createClient" },
  { method: "GET", path: "/v1/{parent}/deals", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.list", name: "listDeals" },
  { method: "POST", path: "/v1/{parent}/deals:batchUpdate", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.batchUpdate", name: "batchUpdateDeals" },
  { method: "GET", path: "/v1/{parent}/finalizedDeals", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.list", name: "listFinalizedDeals" },
  { method: "GET", path: "/v1/{parent}/proposals", operationId: "authorizedbuyersmarketplace.buyers.proposals.list", name: "listProposals" },
  { method: "GET", path: "/v1/{parent}/publisherProfiles", operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.list", name: "listPublisherProfiles" },
  { method: "GET", path: "/v1/{parent}/users", operationId: "authorizedbuyersmarketplace.buyers.clients.users.list", name: "listClientUsers" },
  { method: "POST", path: "/v1/{parent}/users", operationId: "authorizedbuyersmarketplace.buyers.clients.users.create", name: "createClientUser" },
  { method: "POST", path: "/v1/{proposal}:addNote", operationId: "authorizedbuyersmarketplace.buyers.proposals.addNote", name: "addNote" },
  { method: "POST", path: "/v1/{proposal}:cancelNegotiation", operationId: "authorizedbuyersmarketplace.buyers.proposals.cancelNegotiation", name: "cancelNegotiation" },
];
