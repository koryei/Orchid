/** Endpoint table, part 4: public services, roles, routing, search, transfers, users, go, login, whois. */
import type { EndpointRow } from "../client";

export const PART_4: readonly EndpointRow[] = [
  ["GET", "/api/v1/public/documents/{id4n}", "listAllPublicDocuments", ["id4n"]],
  ["GET", "/api/v1/public/documents/{id4n}/{organizationId}/{fileName}", "readPublicDocument", ["id4n", "organizationId", "fileName"]],
  ["GET", "/api/v1/public/documents/{id4n}/{organizationId}/{fileName}/metadata", "getPublicDocument", ["id4n", "organizationId", "fileName"]],
  ["GET", "/api/v1/public/history/{id4n}", "listPublicHistory", ["id4n"]],
  ["GET", "/api/v1/public/image/{imageID}", "resolveImageUsingGET", ["imageID"]],
  ["GET", "/api/v1/public/organizations/{organizationId}", "readOrganizationInfo", ["organizationId"]],
  ["GET", "/api/v1/public/routes/{id4n}", "getRoutes", ["id4n"]],
  ["GET", "/api/v1/roles", "listAllRoles", []],
  ["GET", "/api/v1/routingfiles/{id4n}", "getRoutingFile", ["id4n"]],
  ["PUT", "/api/v1/routingfiles/{id4n}", "updateRoutingFile", ["id4n"]],
  ["GET", "/api/v1/routingfiles/{id4n}/route/{type}", "getRoute", ["id4n", "type"]],
  ["GET", "/api/v1/routingfiles/{id4n}/routes/{type}", "getAllRoutes", ["id4n", "type"]],
  ["GET", "/api/v1/search/guids", "searchByAlias", []],
  ["GET", "/api/v1/search/guids/aliases/types", "getGuidAliasTypes", []],
  ["PUT", "/api/v1/transfers/{id4n}/receiveInfo", "receive", ["id4n"]],
  ["GET", "/api/v1/transfers/{id4n}/sendInfo", "getSendInfo", ["id4n"]],
  ["PUT", "/api/v1/transfers/{id4n}/sendInfo", "prepare", ["id4n"]],
  ["GET", "/api/v1/user/organizations", "getOrganizationsOfUser", []],
  ["GET", "/api/v1/users", "findUsers", []],
  ["GET", "/api/v1/users/{username}", "findUserByUsername", ["username"]],
  ["GET", "/go/{guid}", "go", ["guid"]],
  ["POST", "/login", "login", []],
  ["GET", "/whois/{id4n}", "resolveWhoIsEntry", ["id4n"]],
];
