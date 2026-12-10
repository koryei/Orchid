import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Google My Business API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-my-business-v4-openapi";
const SERVER_VERSION = "0.0.1";

const nameParam = z
  .string()
  .min(1)
  .describe("Resource name, e.g. accounts/123/locations/456 or chains/789");
const parentParam = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. accounts/123 or accounts/123/locations/456");
const pageSize = z.number().int().positive().optional().describe("Maximum number of results per page");
const pageToken = z.string().min(1).optional().describe("Token for the next page of results");
const updateMask = z.string().min(1).optional().describe("Field mask of the fields to update");
const jsonBody = z.unknown().optional().describe("JSON request body matching the OpenAPI schema of the operation");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function defineTool<S extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  execute: (input: z.infer<S>) => Promise<unknown>;
}): McpTool<S> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "mybusiness_accounts_list",
      description: "Lists all accounts for the authenticated user (GET /v4/accounts).",
      method: "GET",
      path: "/v4/accounts",
      operationId: "mybusiness.accounts.list",
      inputSchema: z
        .object({
          filter: z.string().optional().describe("Filter constraining the accounts returned"),
          name: z.string().optional().describe("Account resource name whose accessible accounts are listed"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsList({
          filter: input.filter,
          name: input.name,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_accounts_create",
      description: "Creates an account under the given parent (POST /v4/accounts).",
      method: "POST",
      path: "/v4/accounts",
      operationId: "mybusiness.accounts.create",
      inputSchema: z
        .object({
          primaryOwner: z.string().optional().describe("Resource name of the primary owner account"),
          body: jsonBody,
        })
        .strict(),
      execute: (input) => client.mybusinessAccountsCreate({ primaryOwner: input.primaryOwner }, input.body),
    }),
    defineTool({
      name: "mybusiness_attributes_list",
      description: "Lists available attributes for a category and country (GET /v4/attributes).",
      method: "GET",
      path: "/v4/attributes",
      operationId: "mybusiness.attributes.list",
      inputSchema: z
        .object({
          categoryId: z.string().optional().describe("Primary category stable ID"),
          country: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
          languageCode: z.string().optional().describe("BCP 47 language code"),
          name: z.string().optional().describe("Resource name of the location to look up"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAttributesList({
          categoryId: input.categoryId,
          country: input.country,
          languageCode: input.languageCode,
          name: input.name,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_categories_list",
      description: "Returns a list of business categories (GET /v4/categories).",
      method: "GET",
      path: "/v4/categories",
      operationId: "mybusiness.categories.list",
      inputSchema: z
        .object({
          languageCode: z.string().optional().describe("BCP 47 language code"),
          pageSize: pageSize,
          pageToken: pageToken,
          regionCode: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
          searchTerm: z.string().optional().describe("Optional filter string from the user"),
          view: z.enum(["CATEGORY_VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional().describe("Category view"),
        })
        .strict(),
      execute: (input) =>
        client.mybusinessCategoriesList({
          languageCode: input.languageCode,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
          regionCode: input.regionCode,
          searchTerm: input.searchTerm,
          view: input.view,
        }),
    }),
    defineTool({
      name: "mybusiness_categories_batch_get",
      description: "Returns business categories for GConcept ids (GET /v4/categories:batchGet).",
      method: "GET",
      path: "/v4/categories:batchGet",
      operationId: "mybusiness.categories.batchGet",
      inputSchema: z
        .object({
          categoryIds: z.array(z.string().min(1)).min(1).describe("GConcept ids to localize"),
          languageCode: z.string().min(1).describe("BCP 47 language code"),
          regionCode: z.string().optional().describe("ISO 3166-1 alpha-2 country code"),
          view: z.enum(["CATEGORY_VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional().describe("Category view"),
        })
        .strict(),
      execute: (input) =>
        client.mybusinessCategoriesBatchGet({
          categoryIds: input.categoryIds,
          languageCode: input.languageCode,
          regionCode: input.regionCode,
          view: input.view,
        }),
    }),
    defineTool({
      name: "mybusiness_chains_search",
      description: "Searches chains by chain name (GET /v4/chains:search).",
      method: "GET",
      path: "/v4/chains:search",
      operationId: "mybusiness.chains.search",
      inputSchema: z
        .object({
          chainDisplayName: z.string().optional().describe("Chain name to search for"),
          resultCount: z.number().int().positive().optional().describe("Maximum number of matched chains"),
        })
        .strict(),
      execute: (input) =>
        client.mybusinessChainsSearch({
          chainDisplayName: input.chainDisplayName,
          resultCount: input.resultCount,
        }),
    }),
    defineTool({
      name: "mybusiness_google_locations_search",
      description: "Searches all possible locations matching the request (POST /v4/googleLocations:search).",
      method: "POST",
      path: "/v4/googleLocations:search",
      operationId: "mybusiness.googleLocations.search",
      inputSchema: z.object({ body: jsonBody }).strict(),
      execute: (input) => client.mybusinessGoogleLocationsSearch(input.body),
    }),
    defineTool({
      name: "mybusiness_questions_delete",
      description: "Deletes a question written by the current user (DELETE /v4/{name}).",
      method: "DELETE",
      path: "/v4/{name}",
      operationId: "mybusiness.accounts.locations.questions.delete",
      inputSchema: z.object({ name: nameParam }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsQuestionsDelete({ name: input.name }),
    }),
    defineTool({
      name: "mybusiness_chains_get",
      description: "Gets the specified chain (GET /v4/{name}).",
      method: "GET",
      path: "/v4/{name}",
      operationId: "mybusiness.chains.get",
      inputSchema: z.object({ name: nameParam }).strict(),
      execute: (input) => client.mybusinessChainsGet({ name: input.name }),
    }),
    defineTool({
      name: "mybusiness_questions_patch",
      description: "Updates a question written by the current user (PATCH /v4/{name}).",
      method: "PATCH",
      path: "/v4/{name}",
      operationId: "mybusiness.accounts.locations.questions.patch",
      inputSchema: z.object({ name: nameParam, updateMask: updateMask, body: jsonBody }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsQuestionsPatch(
          { name: input.name, updateMask: input.updateMask },
          input.body
        ),
    }),
    defineTool({
      name: "mybusiness_notifications_update",
      description: "Sets pubsub notification settings for an account (PUT /v4/{name}).",
      method: "PUT",
      path: "/v4/{name}",
      operationId: "mybusiness.accounts.updateNotifications",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsUpdateNotifications({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_local_posts_report_insights",
      description: "Returns insights for a set of local posts (POST /v4/{name}/localPosts:reportInsights).",
      method: "POST",
      path: "/v4/{name}/localPosts:reportInsights",
      operationId: "mybusiness.accounts.locations.localPosts.reportInsights",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsLocalPostsReportInsights({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_batch_get",
      description: "Gets all specified locations of an account (POST /v4/{name}/locations:batchGet).",
      method: "POST",
      path: "/v4/{name}/locations:batchGet",
      operationId: "mybusiness.accounts.locations.batchGet",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsBatchGet({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_batch_get_reviews",
      description: "Returns reviews for all specified locations (POST /v4/{name}/locations:batchGetReviews).",
      method: "POST",
      path: "/v4/{name}/locations:batchGetReviews",
      operationId: "mybusiness.accounts.locations.batchGetReviews",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsBatchGetReviews({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_report_insights",
      description: "Returns insights on metrics by location (POST /v4/{name}/locations:reportInsights).",
      method: "POST",
      path: "/v4/{name}/locations:reportInsights",
      operationId: "mybusiness.accounts.locations.reportInsights",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsReportInsights({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_reviews_delete_reply",
      description: "Deletes the reply to a review (DELETE /v4/{name}/reply).",
      method: "DELETE",
      path: "/v4/{name}/reply",
      operationId: "mybusiness.accounts.locations.reviews.deleteReply",
      inputSchema: z.object({ name: nameParam }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsReviewsDeleteReply({ name: input.name }),
    }),
    defineTool({
      name: "mybusiness_reviews_update_reply",
      description: "Updates or creates the reply to a review (PUT /v4/{name}/reply).",
      method: "PUT",
      path: "/v4/{name}/reply",
      operationId: "mybusiness.accounts.locations.reviews.updateReply",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsReviewsUpdateReply({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_invitations_accept",
      description: "Accepts the specified invitation (POST /v4/{name}:accept).",
      method: "POST",
      path: "/v4/{name}:accept",
      operationId: "mybusiness.accounts.invitations.accept",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsInvitationsAccept({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_associate",
      description: "Associates a location to a place ID (POST /v4/{name}:associate).",
      method: "POST",
      path: "/v4/{name}:associate",
      operationId: "mybusiness.accounts.locations.associate",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsAssociate({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_clear_association",
      description: "Clears the association between a location and its place ID (POST /v4/{name}:clearAssociation).",
      method: "POST",
      path: "/v4/{name}:clearAssociation",
      operationId: "mybusiness.accounts.locations.clearAssociation",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsClearAssociation({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_verifications_complete",
      description: "Completes a pending verification (POST /v4/{name}:complete).",
      method: "POST",
      path: "/v4/{name}:complete",
      operationId: "mybusiness.accounts.locations.verifications.complete",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsVerificationsComplete({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_invitations_decline",
      description: "Declines the specified invitation (POST /v4/{name}:decline).",
      method: "POST",
      path: "/v4/{name}:decline",
      operationId: "mybusiness.accounts.invitations.decline",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsInvitationsDecline({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_verifications_fetch_options",
      description: "Reports eligible verification options (POST /v4/{name}:fetchVerificationOptions).",
      method: "POST",
      path: "/v4/{name}:fetchVerificationOptions",
      operationId: "mybusiness.accounts.locations.fetchVerificationOptions",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsFetchVerificationOptions({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_find_matches",
      description: "Finds all possible matching locations (POST /v4/{name}:findMatches).",
      method: "POST",
      path: "/v4/{name}:findMatches",
      operationId: "mybusiness.accounts.locations.findMatches",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsFindMatches({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_accounts_generate_number",
      description: "Generates an account number for an account (POST /v4/{name}:generateAccountNumber).",
      method: "POST",
      path: "/v4/{name}:generateAccountNumber",
      operationId: "mybusiness.accounts.generateAccountNumber",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsGenerateAccountNumber({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_lodging_get_google_updated",
      description: "Returns the Google updated Lodging of a location (GET /v4/{name}:getGoogleUpdated).",
      method: "GET",
      path: "/v4/{name}:getGoogleUpdated",
      operationId: "mybusiness.accounts.locations.lodging.getGoogleUpdated",
      inputSchema: z.object({ name: nameParam, readMask: z.string().optional().describe("Fields to return") }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsLodgingGetGoogleUpdated({ name: input.name, readMask: input.readMask }),
    }),
    defineTool({
      name: "mybusiness_locations_get_google_updated",
      description: "Gets the Google updated version of a location (GET /v4/{name}:googleUpdated).",
      method: "GET",
      path: "/v4/{name}:googleUpdated",
      operationId: "mybusiness.accounts.locations.getGoogleUpdated",
      inputSchema: z.object({ name: nameParam }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsGetGoogleUpdated({ name: input.name }),
    }),
    defineTool({
      name: "mybusiness_locations_recommend_google_locations",
      description: "Lists recommended Google locations for an account (GET /v4/{name}:recommendGoogleLocations).",
      method: "GET",
      path: "/v4/{name}:recommendGoogleLocations",
      operationId: "mybusiness.accounts.listRecommendGoogleLocations",
      inputSchema: z.object({ name: nameParam, pageSize: pageSize, pageToken: pageToken }).strict(),
      execute: (input) =>
        client.mybusinessAccountsListRecommendGoogleLocations({
          name: input.name,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_google_locations_report",
      description: "Reports a Google location (POST /v4/{name}:report).",
      method: "POST",
      path: "/v4/{name}:report",
      operationId: "mybusiness.googleLocations.report",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessGoogleLocationsReport({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_transfer",
      description: "Moves a location between accounts (POST /v4/{name}:transfer).",
      method: "POST",
      path: "/v4/{name}:transfer",
      operationId: "mybusiness.accounts.locations.transfer",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsTransfer({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_verifications_verify",
      description: "Starts the verification process for a location (POST /v4/{name}:verify).",
      method: "POST",
      path: "/v4/{name}:verify",
      operationId: "mybusiness.accounts.locations.verify",
      inputSchema: z.object({ name: nameParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsVerify({ name: input.name }, input.body),
    }),
    defineTool({
      name: "mybusiness_admins_list",
      description: "Lists all admins for a location (GET /v4/{parent}/admins).",
      method: "GET",
      path: "/v4/{parent}/admins",
      operationId: "mybusiness.accounts.locations.admins.list",
      inputSchema: z.object({ parent: parentParam }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsAdminsList({ parent: input.parent }),
    }),
    defineTool({
      name: "mybusiness_admins_create",
      description: "Invites a user to become an administrator of a location (POST /v4/{parent}/admins).",
      method: "POST",
      path: "/v4/{parent}/admins",
      operationId: "mybusiness.accounts.locations.admins.create",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsAdminsCreate({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_answers_list",
      description: "Returns the paginated list of answers for a question (GET /v4/{parent}/answers).",
      method: "GET",
      path: "/v4/{parent}/answers",
      operationId: "mybusiness.accounts.locations.questions.answers.list",
      inputSchema: z
        .object({
          parent: parentParam,
          orderBy: z.string().optional().describe("Sort order, e.g. 'update_time desc'"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsQuestionsAnswersList({
          parent: input.parent,
          orderBy: input.orderBy,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_answers_delete",
      description: "Deletes the answer written by the current user (DELETE /v4/{parent}/answers:delete).",
      method: "DELETE",
      path: "/v4/{parent}/answers:delete",
      operationId: "mybusiness.accounts.locations.questions.answers.delete",
      inputSchema: z.object({ parent: parentParam }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsQuestionsAnswersDelete({ parent: input.parent }),
    }),
    defineTool({
      name: "mybusiness_answers_upsert",
      description: "Creates or updates the user's answer for a question (POST /v4/{parent}/answers:upsert).",
      method: "POST",
      path: "/v4/{parent}/answers:upsert",
      operationId: "mybusiness.accounts.locations.questions.answers.upsert",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsQuestionsAnswersUpsert({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_insurance_networks_list",
      description: "Returns all insurance networks supported by Google (GET /v4/{parent}/insuranceNetworks).",
      method: "GET",
      path: "/v4/{parent}/insuranceNetworks",
      operationId: "mybusiness.accounts.locations.insuranceNetworks.list",
      inputSchema: z
        .object({
          parent: parentParam,
          languageCode: z.string().optional().describe("BCP 47 language code"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsInsuranceNetworksList({
          parent: input.parent,
          languageCode: input.languageCode,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_invitations_list",
      description: "Lists pending invitations for an account (GET /v4/{parent}/invitations).",
      method: "GET",
      path: "/v4/{parent}/invitations",
      operationId: "mybusiness.accounts.invitations.list",
      inputSchema: z
        .object({
          parent: parentParam,
          targetType: z.enum(["ALL", "ACCOUNTS_ONLY", "LOCATIONS_ONLY"]).optional().describe("Target types"),
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsInvitationsList({ parent: input.parent, targetType: input.targetType }),
    }),
    defineTool({
      name: "mybusiness_local_posts_list",
      description: "Returns local posts associated with a location (GET /v4/{parent}/localPosts).",
      method: "GET",
      path: "/v4/{parent}/localPosts",
      operationId: "mybusiness.accounts.locations.localPosts.list",
      inputSchema: z.object({ parent: parentParam, pageSize: pageSize, pageToken: pageToken }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsLocalPostsList({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_local_posts_create",
      description: "Creates a local post for a location (POST /v4/{parent}/localPosts).",
      method: "POST",
      path: "/v4/{parent}/localPosts",
      operationId: "mybusiness.accounts.locations.localPosts.create",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsLocalPostsCreate({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_locations_list",
      description: "Lists the locations of an account (GET /v4/{parent}/locations).",
      method: "GET",
      path: "/v4/{parent}/locations",
      operationId: "mybusiness.accounts.locations.list",
      inputSchema: z
        .object({
          parent: parentParam,
          filter: z.string().optional().describe("Filter constraining the locations returned"),
          languageCode: z.string().optional().describe("BCP 47 language code"),
          orderBy: z.string().optional().describe("Sorting order, e.g. 'location_name, store_code desc'"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsList({
          parent: input.parent,
          filter: input.filter,
          languageCode: input.languageCode,
          orderBy: input.orderBy,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_locations_create",
      description: "Creates a location owned by an account (POST /v4/{parent}/locations).",
      method: "POST",
      path: "/v4/{parent}/locations",
      operationId: "mybusiness.accounts.locations.create",
      inputSchema: z
        .object({
          parent: parentParam,
          requestId: z.string().max(50).optional().describe("Unique request ID to detect duplicates"),
          validateOnly: z.boolean().optional().describe("Validate without creating the location"),
          body: jsonBody,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsCreate(
          { parent: input.parent, requestId: input.requestId, validateOnly: input.validateOnly },
          input.body
        ),
    }),
    defineTool({
      name: "mybusiness_media_list",
      description: "Returns media items associated with a location (GET /v4/{parent}/media).",
      method: "GET",
      path: "/v4/{parent}/media",
      operationId: "mybusiness.accounts.locations.media.list",
      inputSchema: z.object({ parent: parentParam, pageSize: pageSize, pageToken: pageToken }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsMediaList({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_media_create",
      description: "Creates a new media item for a location (POST /v4/{parent}/media).",
      method: "POST",
      path: "/v4/{parent}/media",
      operationId: "mybusiness.accounts.locations.media.create",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsMediaCreate({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_customer_media_list",
      description: "Returns customer contributed media items (GET /v4/{parent}/media/customers).",
      method: "GET",
      path: "/v4/{parent}/media/customers",
      operationId: "mybusiness.accounts.locations.media.customers.list",
      inputSchema: z.object({ parent: parentParam, pageSize: pageSize, pageToken: pageToken }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsMediaCustomersList({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_media_start_upload",
      description: "Generates a media item data reference for uploading (POST /v4/{parent}/media:startUpload).",
      method: "POST",
      path: "/v4/{parent}/media:startUpload",
      operationId: "mybusiness.accounts.locations.media.startUpload",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsMediaStartUpload({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_questions_list",
      description: "Returns questions and some answers for a location (GET /v4/{parent}/questions).",
      method: "GET",
      path: "/v4/{parent}/questions",
      operationId: "mybusiness.accounts.locations.questions.list",
      inputSchema: z
        .object({
          parent: parentParam,
          answersPerQuestion: z.number().int().positive().optional().describe("Answers per question"),
          filter: z.string().optional().describe("Filter, e.g. 'ignore_answered=true'"),
          orderBy: z.string().optional().describe("Sort order, e.g. 'update_time desc'"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsQuestionsList({
          parent: input.parent,
          answersPerQuestion: input.answersPerQuestion,
          filter: input.filter,
          orderBy: input.orderBy,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_questions_create",
      description: "Adds a question for a location (POST /v4/{parent}/questions).",
      method: "POST",
      path: "/v4/{parent}/questions",
      operationId: "mybusiness.accounts.locations.questions.create",
      inputSchema: z.object({ parent: parentParam, body: jsonBody }).strict(),
      execute: (input) => client.mybusinessAccountsLocationsQuestionsCreate({ parent: input.parent }, input.body),
    }),
    defineTool({
      name: "mybusiness_reviews_list",
      description: "Returns reviews for a location (GET /v4/{parent}/reviews).",
      method: "GET",
      path: "/v4/{parent}/reviews",
      operationId: "mybusiness.accounts.locations.reviews.list",
      inputSchema: z
        .object({
          parent: parentParam,
          orderBy: z.string().optional().describe("Sort order, e.g. 'update_time desc'"),
          pageSize: pageSize,
          pageToken: pageToken,
        })
        .strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsReviewsList({
          parent: input.parent,
          orderBy: input.orderBy,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    defineTool({
      name: "mybusiness_verifications_list",
      description: "Lists verifications of a location (GET /v4/{parent}/verifications).",
      method: "GET",
      path: "/v4/{parent}/verifications",
      operationId: "mybusiness.accounts.locations.verifications.list",
      inputSchema: z.object({ parent: parentParam, pageSize: pageSize, pageToken: pageToken }).strict(),
      execute: (input) =>
        client.mybusinessAccountsLocationsVerificationsList({
          parent: input.parent,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
