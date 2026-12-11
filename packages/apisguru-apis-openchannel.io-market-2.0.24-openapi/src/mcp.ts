import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PathParams,
  type QueryParams,
} from "./client";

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

/** Semantic MCP server exposing every operation of the OpenChannel Market API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openchannel.io-market-2.0.24-openapi";
const SERVER_VERSION = "2.0.24";

/** Maximum characters accepted in a single MCP string field. */
export const MAX_INPUT_LENGTH = 4096;
/** Maximum nesting depth accepted in an MCP payload. */
export const MAX_INPUT_DEPTH = 8;

const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Walk a payload rejecting dangerous keys, excessive depth and cyclic structures. */
function assertSafePayload(value: unknown, depth = 0, seen: Set<object> = new Set()): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > MAX_INPUT_LENGTH) {
      throw new Error("Payload value too long");
    }
    return;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload rejected");
  }
  seen.add(value);
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1, seen);
  }
  seen.delete(value);
}

/** Bounded string schema: rejects oversized input before any regex or parsing work. */
const bounded = z.string().max(MAX_INPUT_LENGTH);

const str = (description: string): z.ZodString => bounded.min(1).describe(description);
const optStr = (description: string): z.ZodOptional<z.ZodString> => bounded.describe(description).optional();
const optInt = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().describe(description).optional();
const optNum = (description: string): z.ZodOptional<z.ZodNumber> => z.number().describe(description).optional();
const optBool = (description: string): z.ZodOptional<z.ZodBoolean> =>
  z.boolean().describe(description).optional();

/** Pagination / filtering query parameters shared by list operations. */
const paging = {
  query: optStr("Mongo-style query document, e.g. {\"name\":\"MyApp\"}"),
  sort: optStr("Mongo-style sort document, e.g. {\"name\":1}"),
  pageNumber: optInt("Page number to return"),
  limit: optInt("Maximum number of results per page"),
};

/** Fields accepted by developer and user upserts. */
const profileShape = {
  type: optStr("Record type"),
  email: optStr("Contact email"),
  username: optStr("Username"),
  name: optStr("Display name"),
  customData: optStr("Custom JSON object attached to this record"),
};

interface OperationDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly pathShape?: z.ZodRawShape;
  readonly queryShape?: z.ZodRawShape;
}

/** Every OpenAPI operation except `POST /files`, which needs a multipart body. */
const OPERATIONS: readonly OperationDef[] = [
  {
    name: "list_apps",
    description: "Returns a paginated list of APPROVED or SUSPENDED apps.",
    method: "GET",
    path: "/apps",
    queryShape: { ...paging, userId: optStr("User requesting this resource"), isOwner: optBool("Only apps owned by this user") },
  },
  {
    name: "create_app",
    description: "Adds a new app for a developer and returns the created app version.",
    method: "POST",
    path: "/apps",
    queryShape: {
      developerId: str("Developer adding this app"),
      name: str("Name of the app"),
      type: optStr("Type of the app"),
      model: optStr("JSON pricing model"),
      customData: optStr("Custom JSON object attached to this record"),
      attributes: optStr("Custom app attributes"),
      restrict: optStr("JSON object restricting who may view or own this app"),
      allow: optStr("JSON object allowing who may view or own this app"),
      access: optStr("JSON array of data access requirements"),
    },
  },
  {
    name: "get_app_by_safe_name",
    description: "Returns a single APPROVED or SUSPENDED app by its URL-safe alias.",
    method: "GET",
    path: "/apps/bySafeName/{safeName}",
    pathShape: { safeName: str("Safe name of the app") },
    queryShape: { userId: optStr("User requesting this resource"), trackViews: optBool("Record a view event") },
  },
  {
    name: "search_apps",
    description: "Searches the text of app fields to find APPROVED or SUSPENDED apps.",
    method: "GET",
    path: "/apps/textSearch",
    queryShape: {
      text: str("Text to search for"),
      fields: str("JSON array of fields to search, e.g. [\"name\",\"customData.description\"]"),
      ...paging,
      userId: optStr("User requesting this resource"),
      isOwned: optBool("Only apps owned by this user"),
    },
  },
  {
    name: "list_app_versions",
    description: "Returns a paginated list of app versions owned by a developer.",
    method: "GET",
    path: "/apps/versions",
    queryShape: { ...paging, developerId: optStr("Developer requesting this resource") },
  },
  {
    name: "remove_app",
    description: "Removes an app and all of its versions.",
    method: "DELETE",
    path: "/apps/{appId}",
    pathShape: { appId: str("Id of the app") },
    queryShape: { developerId: str("Developer removing this app") },
  },
  {
    name: "get_app",
    description: "Returns a single APPROVED or SUSPENDED app.",
    method: "GET",
    path: "/apps/{appId}",
    pathShape: { appId: str("Id of the app") },
    queryShape: { userId: optStr("User requesting this resource"), trackViews: optBool("Record a view event") },
  },
  {
    name: "set_live_app_version",
    description: "Changes the live app to another, previously approved version.",
    method: "POST",
    path: "/apps/{appId}/live",
    pathShape: { appId: str("Id of the app") },
    queryShape: { developerId: str("Developer changing this app"), version: str("New live version") },
  },
  {
    name: "publish_app",
    description: "Publishes the current working version of the app to the marketplace.",
    method: "POST",
    path: "/apps/{appId}/publish",
    pathShape: { appId: str("Id of the app") },
    queryShape: {
      developerId: str("Developer publishing this app"),
      version: z.number().int().describe("Version to publish"),
      autoApprove: optBool("Approve immediately and expose to end users"),
    },
  },
  {
    name: "remove_app_version",
    description: "Removes one app version.",
    method: "DELETE",
    path: "/apps/{appId}/versions/{version}",
    pathShape: { appId: str("Id of the app"), version: str("Version to remove") },
    queryShape: { developerId: str("Developer removing this version") },
  },
  {
    name: "get_app_version",
    description: "Returns a single app version.",
    method: "GET",
    path: "/apps/{appId}/versions/{version}",
    pathShape: { appId: str("Id of the app"), version: z.number().int().describe("Version number") },
    queryShape: { developerId: optStr("Developer requesting this resource") },
  },
  {
    name: "patch_app_version",
    description: "Updates only the provided app version fields (relative update).",
    method: "PATCH",
    path: "/apps/{appId}/versions/{version}",
    pathShape: { appId: str("Id of the app"), version: str("Version to update") },
    queryShape: {
      developerId: str("Developer updating this app"),
      name: optStr("Name of the app"),
      type: optStr("Type of the app"),
      model: optStr("JSON pricing model"),
      customData: optStr("Custom JSON object attached to this record"),
      attributes: optStr("Custom app attributes"),
      restrict: optStr("JSON object restricting who may purchase or view this app"),
      allow: optStr("JSON object allowing who may purchase or view this app"),
      access: optStr("JSON array of data access requirements"),
      approvalRequired: optStr("False to skip the approval process"),
    },
  },
  {
    name: "replace_app_version",
    description: "Replaces the entire app version object to match the request (absolute update).",
    method: "POST",
    path: "/apps/{appId}/versions/{version}",
    pathShape: { appId: str("Id of the app"), version: str("Version to update") },
    queryShape: {
      developerId: str("Developer updating this app"),
      name: optStr("Name of the app"),
      type: optStr("Type of the app"),
      model: optStr("JSON pricing model"),
      customData: optStr("Custom JSON object attached to this record"),
      attributes: optStr("Custom app attributes"),
      restrict: optStr("JSON object restricting who may purchase or view this app"),
      allow: optStr("JSON object allowing who may purchase or view this app"),
      access: optStr("JSON array of data access requirements"),
    },
  },
  {
    name: "set_app_version_status",
    description: "Allows a developer or administrator to change the status of an app version.",
    method: "POST",
    path: "/apps/{appId}/versions/{version}/status",
    pathShape: { appId: str("Id of the app"), version: z.number().int().describe("Version number") },
    queryShape: {
      developerId: optStr("Developer modifying this app"),
      status: z.enum(["inReview", "approved", "suspended", "rejected"]).describe("New status").optional(),
      modifiedBy: z.enum(["developer", "administrator"]).describe("Role initiating this change").optional(),
      reason: optStr("Reason for this status change"),
    },
  },
  {
    name: "add_payment",
    description: "Adds a payment for an app on behalf of a user through the custom gateway.",
    method: "POST",
    path: "/custom-gateway/payment/{ownershipId}",
    pathShape: { ownershipId: str("Ownership record involved in this transaction") },
    queryShape: {
      amount: z.number().int().describe("Total amount paid in cents"),
      date: optInt("Date of the payment in milliseconds"),
      feeAmount: optInt("Payment processing fees in cents"),
      marketplaceAmount: optInt("Marketplace commission in cents"),
      developerAmount: optInt("Developer share in cents"),
      customData: optStr("Custom JSON object attached to this transaction"),
    },
  },
  {
    name: "add_refund",
    description: "Fully or partially refunds a payment for an app through the custom gateway.",
    method: "POST",
    path: "/custom-gateway/refund/{ownershipId}",
    pathShape: { ownershipId: str("Ownership record involved in this transaction") },
    queryShape: {
      amount: z.number().int().describe("Total amount refunded in cents"),
      date: optInt("Date of the refund in milliseconds"),
      feeAmount: optInt("Recovered processing fees in cents"),
      marketplaceAmount: optInt("Recovered marketplace commission in cents"),
      developerAmount: optInt("Recovered developer share in cents"),
      customData: optStr("Custom JSON object attached to this transaction"),
    },
  },
  {
    name: "list_developer_accounts",
    description: "Returns a paginated list of developer accounts.",
    method: "GET",
    path: "/developerAccounts",
    queryShape: paging,
  },
  {
    name: "remove_developer_account",
    description: "Removes a developer account.",
    method: "DELETE",
    path: "/developerAccounts/{developerAccountId}",
    pathShape: { developerAccountId: str("Id of the developer account") },
  },
  {
    name: "get_developer_account",
    description: "Returns a single developer account.",
    method: "GET",
    path: "/developerAccounts/{developerAccountId}",
    pathShape: { developerAccountId: str("Id of the developer account") },
  },
  {
    name: "patch_developer_account",
    description: "Updates the developer account fields.",
    method: "PATCH",
    path: "/developerAccounts/{developerAccountId}",
    pathShape: { developerAccountId: str("Id of the developer account") },
    queryShape: {
      developerId: str("Developer owning this account"),
      email: optStr("Contact email address"),
      name: optStr("Account name"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "upsert_developer_account",
    description: "Updates the developer account or adds it when it does not exist.",
    method: "POST",
    path: "/developerAccounts/{developerAccountId}",
    pathShape: { developerAccountId: str("Id of the developer account") },
    queryShape: {
      developerId: str("Developer owning this account"),
      email: optStr("Contact email address"),
      name: optStr("Account name"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "list_developers",
    description: "Returns a paginated list of developers.",
    method: "GET",
    path: "/developers",
    queryShape: paging,
  },
  {
    name: "remove_developer",
    description: "Removes a single developer.",
    method: "DELETE",
    path: "/developers/{developerId}",
    pathShape: { developerId: str("Id of the developer") },
  },
  {
    name: "get_developer",
    description: "Returns a single developer.",
    method: "GET",
    path: "/developers/{developerId}",
    pathShape: { developerId: str("Id of the developer") },
  },
  {
    name: "patch_developer",
    description: "Updates the developer fields.",
    method: "PATCH",
    path: "/developers/{developerId}",
    pathShape: { developerId: str("Id of the developer") },
    queryShape: profileShape,
  },
  {
    name: "upsert_developer",
    description: "Updates the developer record or adds the developer if it does not exist.",
    method: "POST",
    path: "/developers/{developerId}",
    pathShape: { developerId: str("Id of the developer") },
    queryShape: profileShape,
  },
  {
    name: "get_event",
    description: "Returns a marketplace event.",
    method: "GET",
    path: "/events/{eventId}",
    pathShape: { eventId: str("Id of the event") },
  },
  {
    name: "list_files",
    description: "Returns a paginated list of files.",
    method: "GET",
    path: "/files",
    queryShape: paging,
  },
  {
    name: "get_file_by_id_or_url",
    description: "Returns the details of a file by file id or file URL.",
    method: "GET",
    path: "/files/byIdOrUrl",
    queryShape: { fileIdOrUrl: str("File id or file URL") },
  },
  {
    name: "get_file_download_url",
    description: "Returns a signed URL for downloading a private file.",
    method: "GET",
    path: "/files/download",
    queryShape: {
      fileId: str("Id of the file"),
      validSeconds: optInt("Seconds the signed URL stays valid (default 60)"),
    },
  },
  {
    name: "upload_file_from_url",
    description: "Uploads a file from a remote URL.",
    method: "POST",
    path: "/files/url",
    queryShape: { url: str("URL of the file"), isPrivate: optBool("Protect this file behind signed URLs") },
  },
  {
    name: "get_market",
    description: "Returns the current marketplace.",
    method: "GET",
    path: "/markets/this",
  },
  {
    name: "list_ownership",
    description: "Returns a paginated list of app licenses.",
    method: "GET",
    path: "/ownership",
    queryShape: paging,
  },
  {
    name: "install_app",
    description: "Acquires an app license for a user (installs the app).",
    method: "POST",
    path: "/ownership/install",
    queryShape: {
      appId: str("Id of the app being owned"),
      userId: str("User requesting to own the app"),
      modelId: optStr("Model associated with this ownership"),
      model: optStr("Custom model overriding the app default"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "uninstall_app",
    description: "Uninstalls a license for a user and app (uninstalls the app).",
    method: "POST",
    path: "/ownership/uninstall/{ownershipId}",
    pathShape: { ownershipId: str("Id of the ownership") },
    queryShape: {
      userId: str("User requesting the uninstall"),
      cancelOwnership: optBool("Require payment to re-install"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "get_ownership",
    description: "Returns an ownership record.",
    method: "GET",
    path: "/ownership/{ownershipId}",
    pathShape: { ownershipId: str("Id of the ownership") },
  },
  {
    name: "patch_ownership",
    description: "Updates ownership fields.",
    method: "PATCH",
    path: "/ownership/{ownershipId}",
    pathShape: { ownershipId: str("Id of the ownership") },
    queryShape: {
      customData: optStr("Custom JSON object attached to this record"),
      expires: optInt("Expiry date in milliseconds"),
    },
  },
  {
    name: "update_ownership",
    description: "Replaces an ownership record.",
    method: "POST",
    path: "/ownership/{ownershipId}",
    pathShape: { ownershipId: str("Id of the ownership") },
    queryShape: {
      customData: optStr("Custom JSON object attached to this record"),
      expires: optInt("Expiry date in milliseconds"),
    },
  },
  {
    name: "remove_app_permission",
    description: "Removes the permission that allows an app to access a user's data.",
    method: "DELETE",
    path: "/permission/apps/{appId}",
    pathShape: { appId: str("Id of the app") },
    queryShape: { userId: str("Id of the user") },
  },
  {
    name: "get_app_permission",
    description: "Returns the permission that allows an app to access a user's data.",
    method: "GET",
    path: "/permission/apps/{appId}",
    pathShape: { appId: str("Id of the app") },
    queryShape: { userId: str("Id of the user") },
  },
  {
    name: "add_app_permission",
    description: "Adds a permission allowing an app to access a user's data.",
    method: "POST",
    path: "/permission/apps/{appId}",
    pathShape: { appId: str("Id of the app") },
    queryShape: {
      userId: str("Id of the user"),
      date: optInt("When the user agreed to the access request"),
      ip: optStr("IP address of the user"),
    },
  },
  {
    name: "list_reviews",
    description: "Finds reviews for an app and marketplace with automatic pagination.",
    method: "GET",
    path: "/reviews",
    queryShape: paging,
  },
  {
    name: "create_review",
    description: "Posts a review from a user and returns the new review.",
    method: "POST",
    path: "/reviews",
    queryShape: {
      appId: str("App owning this review"),
      userId: str("User posting this review"),
      userAccountId: optStr("User account posting this review"),
      headline: str("Review headline (max 50 characters)"),
      rating: z.number().int().min(0).max(500).describe("Rating from 0 to 500 (0-5 stars)"),
      description: str("Review description (max 2000 characters)"),
      type: optStr("Type of this review"),
      mustOwnApp: optBool("Require the user to own the app (default true)"),
      autoApprove: optBool("Approve the review immediately (default false)"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "remove_review",
    description: "Removes a review authored by the calling user.",
    method: "DELETE",
    path: "/reviews/{reviewId}",
    pathShape: { reviewId: str("Id of the review") },
    queryShape: { userId: str("User removing this review"), userAccountId: optStr("User account removing this review") },
  },
  {
    name: "get_review",
    description: "Finds a review within an app and marketplace.",
    method: "GET",
    path: "/reviews/{reviewId}",
    pathShape: { reviewId: str("Id of the review") },
  },
  {
    name: "patch_review",
    description: "Updates only the provided review fields.",
    method: "PATCH",
    path: "/reviews/{reviewId}",
    pathShape: { reviewId: str("Id of the review") },
    queryShape: {
      userId: str("User updating this review"),
      userAccountId: optStr("User account updating this review"),
      headline: optStr("Review headline (max 50 characters)"),
      rating: optNum("Rating from 0 to 500 (0-5 stars)"),
      description: optStr("Review description (max 2000 characters)"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "update_review",
    description: "Replaces a review from a user and returns the updated review.",
    method: "POST",
    path: "/reviews/{reviewId}",
    pathShape: { reviewId: str("Id of the review") },
    queryShape: {
      userId: str("User updating this review"),
      userAccountId: str("User account updating this review"),
      headline: str("Review headline (max 50 characters)"),
      rating: z.number().int().min(0).max(500).describe("Rating from 0 to 500 (0-5 stars)"),
      description: str("Review description (max 2000 characters)"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "increment_stat",
    description: "Increments a statistics field.",
    method: "POST",
    path: "/stats/increment/{field}",
    pathShape: { field: str("Statistics field to increment") },
    queryShape: {
      appId: str("App associated with this statistic"),
      userId: optStr("User performing the action"),
      value: optInt("Increment amount (default 1)"),
      date: optInt("When the increment occurred in milliseconds"),
    },
  },
  {
    name: "get_stats_series",
    description: "Returns a timeseries of [date, value] pairs for one or more fields.",
    method: "GET",
    path: "/stats/series/{period}/{fields}",
    pathShape: {
      period: z.enum(["day", "month"]).describe("Series period"),
      fields: str("Field or comma separated list of fields"),
    },
    queryShape: {
      start: optInt("Start date in milliseconds"),
      end: optInt("End date in milliseconds"),
      query: optStr("Mongo-style query document"),
    },
  },
  {
    name: "get_stats_total",
    description: "Returns the total number of events for the requested fields.",
    method: "GET",
    path: "/stats/total",
    queryShape: {
      fields: str("Comma separated list of fields, e.g. downloads,views"),
      query: optStr("Mongo-style query document"),
      start: optInt("Start date in milliseconds"),
      end: optInt("End date in milliseconds"),
    },
  },
  {
    name: "get_developer_stripe_accounts",
    description: "Returns a developer's connected Stripe accounts.",
    method: "GET",
    path: "/stripe-gateway/developer/{developerId}/accounts",
    pathShape: { developerId: str("Id of the developer") },
  },
  {
    name: "create_developer_stripe_account_link",
    description: "Generates a temporary URL so a developer can connect their Stripe account.",
    method: "POST",
    path: "/stripe-gateway/developer/{developerId}/accounts",
    pathShape: { developerId: str("Id of the developer") },
    queryShape: { redirectUrl: str("URL to redirect the developer to after connecting") },
  },
  {
    name: "disconnect_developer_stripe_account",
    description: "Disconnects a developer's Stripe account.",
    method: "DELETE",
    path: "/stripe-gateway/developer/{developerId}/accounts/{stripeId}",
    pathShape: { developerId: str("Id of the developer"), stripeId: str("Id of the Stripe account") },
  },
  {
    name: "get_user_cards",
    description: "Returns the credit cards of a user.",
    method: "GET",
    path: "/stripe-gateway/user/{userId}/cards",
    pathShape: { userId: str("Id of the user") },
  },
  {
    name: "add_user_card",
    description: "Adds a credit card for a user.",
    method: "POST",
    path: "/stripe-gateway/user/{userId}/cards",
    pathShape: { userId: str("Id of the user") },
    queryShape: {
      token: str("Stripe token returned by Stripe.js"),
      isDefault: optBool("Set this card as the default"),
    },
  },
  {
    name: "remove_user_card",
    description: "Removes a credit card for a user.",
    method: "DELETE",
    path: "/stripe-gateway/user/{userId}/cards/{cardId}",
    pathShape: { userId: str("Id of the user"), cardId: str("Id of the credit card") },
  },
  {
    name: "update_user_card",
    description: "Updates a credit card for a user.",
    method: "POST",
    path: "/stripe-gateway/user/{userId}/cards/{cardId}",
    pathShape: { userId: str("Id of the user"), cardId: str("Id of the credit card") },
    queryShape: {
      isDefault: optBool("Set this card as the default"),
      address_city: optStr("Card holder city"),
      address_country: optStr("Card holder country"),
      address_line1: optStr("Card holder street address"),
      address_line2: optStr("Card holder street address line 2"),
      address_state: optStr("Card holder state or province"),
      address_zip: optStr("Card holder zip or postal code"),
    },
  },
  {
    name: "list_transactions",
    description: "Returns a paginated list of transactions.",
    method: "GET",
    path: "/transactions",
    queryShape: paging,
  },
  {
    name: "remove_transaction",
    description: "Deletes a transaction.",
    method: "DELETE",
    path: "/transactions/{transactionId}",
    pathShape: { transactionId: str("Id of the transaction") },
  },
  {
    name: "get_transaction",
    description: "Returns a transaction.",
    method: "GET",
    path: "/transactions/{transactionId}",
    pathShape: { transactionId: str("Id of the transaction") },
  },
  {
    name: "update_transaction",
    description: "Updates a transaction.",
    method: "POST",
    path: "/transactions/{transactionId}",
    pathShape: { transactionId: str("Id of the transaction") },
    queryShape: { customData: optStr("Custom JSON object attached to this record") },
  },
  {
    name: "list_user_accounts",
    description: "Returns a paginated list of user accounts.",
    method: "GET",
    path: "/userAccounts",
    queryShape: paging,
  },
  {
    name: "remove_user_account",
    description: "Removes a user account.",
    method: "DELETE",
    path: "/userAccounts/{userAccountId}",
    pathShape: { userAccountId: str("Id of the user account") },
  },
  {
    name: "get_user_account",
    description: "Returns a single user account.",
    method: "GET",
    path: "/userAccounts/{userAccountId}",
    pathShape: { userAccountId: str("Id of the user account") },
  },
  {
    name: "patch_user_account",
    description: "Updates the user account fields.",
    method: "PATCH",
    path: "/userAccounts/{userAccountId}",
    pathShape: { userAccountId: str("Id of the user account") },
    queryShape: {
      userId: str("User owning this account"),
      email: optStr("Contact email address"),
      name: optStr("Account name"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "upsert_user_account",
    description: "Updates the user account or adds it when it does not exist.",
    method: "POST",
    path: "/userAccounts/{userAccountId}",
    pathShape: { userAccountId: str("Id of the user account") },
    queryShape: {
      userId: str("User owning this account"),
      email: optStr("Contact email address"),
      name: optStr("Account name"),
      customData: optStr("Custom JSON object attached to this record"),
    },
  },
  {
    name: "list_users",
    description: "Returns a paginated list of users.",
    method: "GET",
    path: "/users",
    queryShape: paging,
  },
  {
    name: "remove_user",
    description: "Removes a single user.",
    method: "DELETE",
    path: "/users/{userId}",
    pathShape: { userId: str("Id of the user") },
  },
  {
    name: "get_user",
    description: "Returns a single user.",
    method: "GET",
    path: "/users/{userId}",
    pathShape: { userId: str("Id of the user") },
  },
  {
    name: "patch_user",
    description: "Updates the user fields.",
    method: "PATCH",
    path: "/users/{userId}",
    pathShape: { userId: str("Id of the user") },
    queryShape: profileShape,
  },
  {
    name: "upsert_user",
    description: "Updates a single user or adds the user if they do not exist.",
    method: "POST",
    path: "/users/{userId}",
    pathShape: { userId: str("Id of the user") },
    queryShape: profileShape,
  },
];

/** Strip credentials that a hostile server could echo back into a tool result. */
function redact(text: string): string {
  return text
    .replace(/(https?:\/\/)[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\b(Basic|Bearer)\s+[A-Za-z0-9+/=._~-]+/gi, "$1 [REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redact(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: redact(text) }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafePayload(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, op: OperationDef): McpTool {
  const pathShape = op.pathShape ?? {};
  const hasPath = Object.keys(pathShape).length > 0;
  const schema = z
    .object({
      path: hasPath ? z.object(pathShape).strict() : z.object({}).strict().default({}),
      query: z.object(op.queryShape ?? {}).strict().default({}),
    })
    .strict();

  return {
    name: op.name,
    description: op.description,
    method: op.method,
    path: op.path,
    operationId: op.name,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const pathParams: PathParams = {};
        const query: QueryParams = {};
        Object.assign(pathParams, parsed.path);
        Object.assign(query, parsed.query);
        return client.call(op.method, op.path, pathParams, query);
      }),
  };
}

const uploadFileSchema = z
  .object({
    fileContent: bounded.min(1).describe("Text content of the file to upload"),
    fileName: bounded.min(1).optional().describe("Name of the uploaded file"),
    isPrivate: z.boolean().optional().describe("Protect this file behind signed URLs"),
    hash: bounded.optional().describe("Comma separated list of hashes to return"),
  })
  .strict();

function buildUploadFileTool(client: OrchidClient): McpTool {
  return {
    name: "upload_file",
    description: "Uploads a file as multipart form data and returns its file record.",
    method: "POST",
    path: "/files",
    operationId: "upload_file",
    inputSchema: uploadFileSchema,
    handler: (input) =>
      run(uploadFileSchema, input, async (parsed) =>
        client.uploadFile(new Blob([parsed.fileContent]), {
          fileName: parsed.fileName,
          isPrivate: parsed.isPrivate,
          hash: parsed.hash,
        })
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...OPERATIONS.map((op) => buildTool(client, op)), buildUploadFileTool(client)];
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
