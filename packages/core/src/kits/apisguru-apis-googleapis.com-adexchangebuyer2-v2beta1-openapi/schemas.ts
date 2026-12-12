/**
 * Zod input schemas of the Ad Exchange Buyer API II MCP server.
 *
 * Every schema is a real, strict description of an operation input: the
 * Google query parameters, the pagination fields, the filter syntax enum and
 * the JSON body shapes of the write operations.
 */
import { z } from "zod";

/** Query parameters accepted by every Google API endpoint. */
export const googleQuerySchema = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  fields: z
    .string()
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  prettyPrint: z
    .boolean()
    .optional()
    .describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  access_token: z.string().optional().describe("OAuth access token."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  callback: z.string().optional().describe("JSONP callback name."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
};

/** Pagination fields shared by every list operation. */
export const pageSchema = {
  ...googleQuerySchema,
  pageSize: z.number().int().min(0).optional().describe("Requested page size."),
  pageToken: z.string().optional().describe("Token identifying the page of results to return."),
};

/** PQL filter syntax of the proposal list operations. */
export const filterSyntaxSchema = z
  .enum(["FILTER_SYNTAX_UNSPECIFIED", "PQL", "LIST_FILTER"])
  .optional()
  .describe("Syntax the filter is written in.");

/** Proposal list fields: pagination plus the PQL filter. */
export const proposalListSchema = {
  ...pageSchema,
  filter: z.string().optional().describe("PQL filter query used to query for proposals."),
  filterSyntax: filterSyntaxSchema,
};

/** Body of `accounts.creatives.create` and `accounts.creatives.update`. */
export const creativeSchema = z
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

/** Body of the client buyer create and update operations. */
export const clientSchema = z
  .object({
    clientAccountId: z.string().optional(),
    clientName: z.string().max(255).optional(),
    entityId: z.string().optional(),
    entityName: z.string().optional(),
    entityType: z
      .enum([
        "ENTITY_TYPE_UNSPECIFIED",
        "ADVERTISER",
        "BRAND",
        "AGENCY",
        "ENTITY_TYPE_UNCLASSIFIED",
      ])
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

/** Body of the client user update operation. */
export const clientUserSchema = z
  .object({
    clientAccountId: z.string().optional(),
    email: z.string().optional(),
    status: z.enum(["USER_STATUS_UNSPECIFIED", "PENDING", "ACTIVE", "DISABLED"]).optional(),
    userId: z.string().optional(),
  })
  .passthrough();

/** Body of the client user invitation create operation. */
export const invitationSchema = z
  .object({
    clientAccountId: z.string().optional(),
    email: z.string().optional(),
    invitationId: z.string().optional(),
  })
  .passthrough();

/** Body of the proposal create and update operations. */
export const proposalSchema = z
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

/** Body of `buyers.filterSets.create`. */
export const filterSetSchema = z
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

/** Creative-deal association used by the add and remove operations. */
export const associationSchema = z
  .object({
    accountId: z.string().optional(),
    creativeId: z.string().optional(),
    dealsId: z.string().optional(),
  })
  .passthrough();

/** Note attached to a proposal by `proposals.addNote`. */
export const noteSchema = z
  .object({
    note: z.string().max(1024).optional(),
    noteId: z.string().optional(),
    proposalRevision: z.string().optional(),
  })
  .passthrough();
