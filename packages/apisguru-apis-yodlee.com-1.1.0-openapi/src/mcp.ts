/**
 * Semantic MCP (Model Context Protocol) server surface for the Yodlee Core APIs.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link YodleeClient}.
 */
import { z } from "zod";
import { YodleeClient } from "./client";
import type { Query } from "./client";

/** A single MCP tool exposing one Yodlee operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: YodleeClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: YodleeClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: YodleeClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/** Keeps only the scalar, defined input fields that are not path parameters. */
function queryOf(input: Record<string, unknown>, pathKeys: readonly string[] = []): Query {
  const out: Query = {};
  for (const [key, value] of Object.entries(input)) {
    if (pathKeys.includes(key) || value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

// ---- shared parameter schemas ---------------------------------------------

const optStr = (description: string) => z.string().optional().describe(description);
const optInt = (description: string) => z.number().int().optional().describe(description);
const optBool = (description: string) => z.boolean().optional().describe(description);

const accountId = z.union([z.number().int(), z.string().min(1)]).describe("Yodlee account identifier (int64)");
const providerAccountId = z
  .union([z.number().int(), z.string().min(1)])
  .describe("Yodlee provider account identifier (int64)");
const providerId = z.union([z.number().int(), z.string().min(1)]).describe("Yodlee provider identifier (int64)");
const ruleId = z.union([z.number().int(), z.string().min(1)]).describe("Categorization rule identifier (int64)");
const transactionId = z
  .union([z.number().int(), z.string().min(1)])
  .describe("Yodlee transaction identifier (int64)");
const categoryId = z.union([z.number().int(), z.string().min(1)]).describe("Yodlee category identifier (int64)");
const eventName = z
  .enum(["REFRESH", "DATA_UPDATES", "AUTO_REFRESH_UPDATES"])
  .describe("Notification event name");

const money = z
  .object({ amount: z.number().optional(), currency: z.string().optional() })
  .strict()
  .describe("Amount with its ISO currency code");

const address = z
  .object({
    address1: z.string().optional(),
    address2: z.string().optional(),
    address3: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    sourceType: z.string().optional(),
    state: z.string().optional(),
    street: z.string().optional(),
    type: z
      .enum([
        "HOME",
        "BUSINESS",
        "POBOX",
        "RETAIL",
        "OFFICE",
        "SMALL_BUSINESS",
        "COMMUNICATION",
        "PERMANENT",
        "STATEMENT_ADDRESS",
        "PAYMENT",
        "PAYOFF",
        "UNKNOWN",
      ])
      .optional(),
    zip: z.string().optional(),
  })
  .strict()
  .describe("Postal address of an account or user");

const frequency = z
  .enum([
    "DAILY",
    "ONE_TIME",
    "WEEKLY",
    "EVERY_2_WEEKS",
    "SEMI_MONTHLY",
    "MONTHLY",
    "QUARTERLY",
    "SEMI_ANNUALLY",
    "ANNUALLY",
    "EVERY_2_MONTHS",
    "EBILL",
    "FIRST_DAY_MONTHLY",
    "LAST_DAY_MONTHLY",
    "EVERY_4_WEEKS",
    "UNKNOWN",
    "OTHER",
  ])
  .describe("Billing or payment frequency");

const jsonObject = z
  .record(z.string(), z.unknown())
  .describe("JSON object request payload as documented in the OpenAPI request schema");

const createAccountInfo = z
  .object({
    accountName: z.string().min(1).max(100),
    accountType: z.string().min(1),
    accountNumber: z.string().max(100).optional(),
    address: address.optional(),
    amountDue: money.optional(),
    balance: money.optional(),
    dueDate: z.string().optional(),
    frequency: frequency.optional(),
    homeValue: money.optional(),
    includeInNetWorth: z.string().optional(),
    memo: z.string().max(250).optional(),
    nickname: z.string().max(50).optional(),
    valuationType: z.enum(["SYSTEM", "MANUAL"]).optional(),
  })
  .strict()
  .describe("Manual account to create");

const evaluateAddressRequest = z
  .object({
    address: z
      .object({
        address1: z.string().optional(),
        address2: z.string().optional(),
        address3: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        zip: z.string().optional(),
        country: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Address to validate before adding a real estate account");

const notificationEventBody = z
  .object({ event: z.object({ callbackUrl: z.string().min(1) }).strict() })
  .strict()
  .describe("Notification subscription payload with the callback URL");

const cobrandLoginRequest = z
  .object({
    cobrand: z
      .object({
        cobrandLogin: z.string().min(1),
        cobrandPassword: z.string().min(1),
        locale: z.string().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Cobrand credentials");

const userRequest = z
  .object({
    user: z
      .object({
        loginName: z.string().min(3).max(150),
        password: z.string().optional(),
        email: z.string().optional(),
        locale: z.string().optional(),
        currency: z.string().optional(),
        preferences: z
          .object({
            currency: z.string().optional(),
            timeZone: z.string().optional(),
            dateFormat: z.string().optional(),
            locale: z.string().optional(),
          })
          .strict()
          .optional(),
        address: address.optional(),
        name: z
          .object({ first: z.string().optional(), last: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("User registration payload");

const updateUserRequest = z
  .object({
    user: z
      .object({
        preferences: z
          .object({
            currency: z.string().optional(),
            timeZone: z.string().optional(),
            dateFormat: z.string().optional(),
            locale: z.string().optional(),
          })
          .strict()
          .optional(),
        address: address.optional(),
        name: z
          .object({ first: z.string().optional(), last: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("User profile update payload");

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_all_accounts",
    description: "Returns the accounts added by the user, optionally filtered by account, container or status.",
    method: "GET",
    path: "/accounts",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        container: optStr("bank/creditCard/investment/insurance/loan/reward/realEstate/otherAssets/otherLiabilities"),
        include: optStr("profile, holder, fullAccountNumberList, paymentProfile, autoRefresh"),
        providerAccountId: optStr("Comma separated providerAccountIds."),
        requestId: optStr("Unique identifier that returns contextual data."),
        status: optStr("ACTIVE,INACTIVE,TO_BE_CLOSED,CLOSED"),
      })
      .strict(),
    handler: (input, client) => client.getAllAccounts(queryOf(input)),
  }),
  defineTool({
    name: "create_manual_account",
    description: "Adds a manual account (bank, card, investment, insurance, loan or real estate).",
    method: "POST",
    path: "/accounts",
    inputSchema: z.object({ account: createAccountInfo }).strict(),
    handler: (input, client) => client.createManualAccount(input),
  }),
  defineTool({
    name: "evaluate_address",
    description: "Validates a real estate address and returns the matching addresses before account creation.",
    method: "POST",
    path: "/accounts/evaluateAddress",
    inputSchema: evaluateAddressRequest,
    handler: (input, client) => client.evaluateAddress(input),
  }),
  defineTool({
    name: "get_historical_balances",
    description: "Returns daily, weekly or monthly historical balances for an account or the whole user.",
    method: "GET",
    path: "/accounts/historicalBalances",
    inputSchema: z
      .object({
        accountId: optStr("Account identifier."),
        fromDate: optStr("Start date (YYYY-MM-DD)."),
        includeCF: optBool("Carry forward missing balances."),
        interval: optStr("D-daily, W-weekly or M-monthly."),
        skip: optInt("Records to skip (min 0)."),
        toDate: optStr("End date (YYYY-MM-DD)."),
        top: optInt("Records to return (max 500)."),
      })
      .strict(),
    handler: (input, client) => client.getHistoricalBalances(queryOf(input)),
  }),
  defineTool({
    name: "delete_account",
    description: "Deletes an account. Responds with 204 and no content.",
    method: "DELETE",
    path: "/accounts/{accountId}",
    inputSchema: z.object({ accountId }).strict(),
    handler: (input, client) => client.deleteAccount(input.accountId),
  }),
  defineTool({
    name: "get_account",
    description: "Returns the details of a single account.",
    method: "GET",
    path: "/accounts/{accountId}",
    inputSchema: z
      .object({
        accountId,
        include: optStr("profile, holder, fullAccountNumberList, paymentProfile, autoRefresh"),
      })
      .strict(),
    handler: (input, client) => client.getAccount(input.accountId, queryOf(input, ["accountId"])),
  }),
  defineTool({
    name: "update_account",
    description: "Updates a manual or aggregated account. Responds with 204 and no content.",
    method: "PUT",
    path: "/accounts/{accountId}",
    inputSchema: z.object({ accountId, account: jsonObject }).strict(),
    handler: (input, client) => client.updateAccount(input.accountId, input),
  }),
  defineTool({
    name: "get_api_keys",
    description: "Lists the API keys that exist for a customer.",
    method: "GET",
    path: "/auth/apiKey",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getApiKeys(),
  }),
  defineTool({
    name: "generate_api_key",
    description: "Generates an API key from a 2048 bit PKCS#8 RSA public key.",
    method: "POST",
    path: "/auth/apiKey",
    inputSchema: z.object({ publicKey: z.string().min(1).describe("RSA public key in PEM format") }).strict(),
    handler: (input, client) => client.generateApiKey(input),
  }),
  defineTool({
    name: "delete_api_key",
    description: "Deletes an existing API key.",
    method: "DELETE",
    path: "/auth/apiKey/{key}",
    inputSchema: z.object({ key: z.string().min(1).describe("API key to delete") }).strict(),
    handler: (input, client) => client.deleteApiKey(input.key),
  }),
  defineTool({
    name: "delete_token",
    description: "Revokes the token passed in the Authorization header.",
    method: "DELETE",
    path: "/auth/token",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.deleteToken(),
  }),
  defineTool({
    name: "generate_access_token",
    description: "Creates a client credential access token, optionally for a specific loginName.",
    method: "POST",
    path: "/auth/token",
    inputSchema: z
      .object({
        loginName: optStr("Login name of the user the token is issued for."),
        clientId: optStr("Client identifier."),
        secret: optStr("Client secret."),
      })
      .strict(),
    handler: (input, client) => client.generateAccessToken(input),
  }),
  defineTool({
    name: "get_subscribed_events",
    description: "Deprecated: lists cobrand notification subscriptions. Use get_subscribed_notification_events.",
    method: "GET",
    path: "/cobrand/config/notifications/events",
    inputSchema: z.object({ eventName: eventName.optional() }).strict(),
    handler: (input, client) => client.getSubscribedEvents(queryOf(input)),
  }),
  defineTool({
    name: "delete_subscribed_event",
    description: "Deprecated: unsubscribes a cobrand from a notification event.",
    method: "DELETE",
    path: "/cobrand/config/notifications/events/{eventName}",
    inputSchema: z.object({ eventName }).strict(),
    handler: (input, client) => client.deleteSubscribedEvent(input.eventName),
  }),
  defineTool({
    name: "create_subscription_event",
    description: "Deprecated: subscribes a cobrand to a notification event with a callback URL.",
    method: "POST",
    path: "/cobrand/config/notifications/events/{eventName}",
    inputSchema: z.object({ eventName, body: notificationEventBody }).strict(),
    handler: (input, client) => client.createSubscriptionEvent(input.eventName, input.body),
  }),
  defineTool({
    name: "update_subscribed_event",
    description: "Deprecated: updates the callback URL of a cobrand notification subscription.",
    method: "PUT",
    path: "/cobrand/config/notifications/events/{eventName}",
    inputSchema: z.object({ eventName, body: notificationEventBody }).strict(),
    handler: (input, client) => client.updateSubscribedEvent(input.eventName, input.body),
  }),
  defineTool({
    name: "cobrand_login",
    description: "Authenticates a cobrand and returns a cobSession token.",
    method: "POST",
    path: "/cobrand/login",
    inputSchema: cobrandLoginRequest,
    handler: (input, client) => client.cobrandLogin(input),
  }),
  defineTool({
    name: "cobrand_logout",
    description: "Logs the cobrand out. Responds with 204 and no content.",
    method: "POST",
    path: "/cobrand/logout",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.cobrandLogout(),
  }),
  defineTool({
    name: "get_public_key",
    description: "Deprecated: returns the cobrand public key. Use get_public_encryption_key.",
    method: "GET",
    path: "/cobrand/publicKey",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getPublicKey(),
  }),
  defineTool({
    name: "get_subscribed_notification_events",
    description: "Lists the notification events the consumer is subscribed to.",
    method: "GET",
    path: "/configs/notifications/events",
    inputSchema: z.object({ eventName: eventName.optional() }).strict(),
    handler: (input, client) => client.getSubscribedNotificationEvents(queryOf(input)),
  }),
  defineTool({
    name: "delete_subscribed_notification_event",
    description: "Unsubscribes from a notification event.",
    method: "DELETE",
    path: "/configs/notifications/events/{eventName}",
    inputSchema: z.object({ eventName }).strict(),
    handler: (input, client) => client.deleteSubscribedNotificationEvent(input.eventName),
  }),
  defineTool({
    name: "create_subscription_notification_event",
    description: "Subscribes to a notification event with a callback URL.",
    method: "POST",
    path: "/configs/notifications/events/{eventName}",
    inputSchema: z.object({ eventName, body: notificationEventBody }).strict(),
    handler: (input, client) => client.createSubscriptionNotificationEvent(input.eventName, input.body),
  }),
  defineTool({
    name: "update_subscribed_notification_event",
    description: "Updates the callback URL of a notification subscription.",
    method: "PUT",
    path: "/configs/notifications/events/{eventName}",
    inputSchema: z.object({ eventName, body: notificationEventBody }).strict(),
    handler: (input, client) => client.updateSubscribedNotificationEvent(input.eventName, input.body),
  }),
  defineTool({
    name: "get_public_encryption_key",
    description: "Returns the PEM public key used to encrypt credentials and MFA answers.",
    method: "GET",
    path: "/configs/publicKey",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getPublicEncryptionKey(),
  }),
  defineTool({
    name: "get_data_extracts_events",
    description: "Lists data extract events for users whose data changed within a time range.",
    method: "GET",
    path: "/dataExtracts/events",
    inputSchema: z
      .object({
        eventName: z.string().min(1).describe("Event name, currently DATA_UPDATES."),
        fromDate: z.string().min(1).describe("From datetime (YYYY-MM-DDThh:mm:ssZ)."),
        toDate: z.string().min(1).describe("To datetime (YYYY-MM-DDThh:mm:ssZ)."),
      })
      .strict(),
    handler: (input, client) => client.getDataExtractsEvents(input),
  }),
  defineTool({
    name: "get_data_extracts_user_data",
    description: "Returns a user's modified data for a period of time for accounts, transactions and holdings.",
    method: "GET",
    path: "/dataExtracts/userData",
    inputSchema: z
      .object({
        fromDate: z.string().min(1).describe("From datetime (YYYY-MM-DDThh:mm:ssZ)."),
        loginName: z.string().min(1).describe("Login name of the user."),
        toDate: z.string().min(1).describe("To datetime (YYYY-MM-DDThh:mm:ssZ)."),
      })
      .strict(),
    handler: (input, client) => client.getDataExtractsUserData(input),
  }),
  defineTool({
    name: "get_holding_summary",
    description: "Summarizes holdings by asset classification for the user.",
    method: "GET",
    path: "/derived/holdingSummary",
    inputSchema: z
      .object({
        accountIds: optStr("Comma separated accountIds."),
        classificationType: optStr("e.g. Country, Sector."),
        include: optStr("details"),
      })
      .strict(),
    handler: (input, client) => client.getHoldingSummary(queryOf(input)),
  }),
  defineTool({
    name: "get_networth",
    description: "Returns the net worth of the user, optionally with historical balances.",
    method: "GET",
    path: "/derived/networth",
    inputSchema: z
      .object({
        accountIds: optStr("Comma separated accountIds."),
        container: optStr("bank/creditCard/investment/insurance/loan/realEstate/otherAssets/otherLiabilities"),
        fromDate: optStr("Start date (YYYY-MM-DD)."),
        include: optStr("details"),
        interval: optStr("D-daily, W-weekly or M-monthly."),
        skip: optInt("Records to skip (min 0)."),
        toDate: optStr("End date (YYYY-MM-DD)."),
        top: optInt("Records to return (max 500)."),
      })
      .strict(),
    handler: (input, client) => client.getNetworth(queryOf(input)),
  }),
  defineTool({
    name: "get_transaction_summary",
    description: "Summarizes transactions by category type, high level category or category.",
    method: "GET",
    path: "/derived/transactionSummary",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        categoryId: optStr("Comma separated categoryIds."),
        categoryType: optStr("INCOME, EXPENSE, TRANSFER, UNCATEGORIZE or DEFERRED_COMPENSATION."),
        fromDate: optStr("Start date (YYYY-MM-DD)."),
        groupBy: z.enum(["CATEGORY_TYPE", "HIGH_LEVEL_CATEGORY", "CATEGORY"]).describe("Grouping strategy."),
        include: optStr("details"),
        includeUserCategory: optBool("Include user-defined categories."),
        interval: optStr("D-daily, W-weekly, M-monthly or Y-yearly."),
        toDate: optStr("End date (YYYY-MM-DD)."),
      })
      .strict(),
    handler: (input, client) => client.getTransactionSummary(input),
  }),
  defineTool({
    name: "get_documents",
    description: "Searches or retrieves the metadata of the documents available to the user.",
    method: "GET",
    path: "/documents",
    inputSchema: z
      .object({
        Keyword: optStr("Search text on the document name."),
        accountId: optStr("Account identifier."),
        docType: optStr("STMT, TAX or EBILL."),
        fromDate: optStr("Documents on or after this date."),
        toDate: optStr("Documents on or before this date."),
      })
      .strict(),
    handler: (input, client) => client.getDocuments(queryOf(input)),
  }),
  defineTool({
    name: "delete_document",
    description: "Deletes a document. Responds with 204 and no content.",
    method: "DELETE",
    path: "/documents/{documentId}",
    inputSchema: z.object({ documentId: z.string().min(1).describe("Document identifier") }).strict(),
    handler: (input, client) => client.deleteDocument(input.documentId),
  }),
  defineTool({
    name: "download_document",
    description: "Downloads a document, returned base64 encoded.",
    method: "GET",
    path: "/documents/{documentId}",
    inputSchema: z.object({ documentId: z.string().min(1).describe("Document identifier") }).strict(),
    handler: (input, client) => client.downloadDocument(input.documentId),
  }),
  defineTool({
    name: "get_holdings",
    description: "Lists the holdings of the user, optionally with asset classification details.",
    method: "GET",
    path: "/holdings",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        "assetClassification.classificationType": optStr("e.g. Country, Sector."),
        classificationValue: optStr("e.g. US."),
        include: optStr("assetClassification"),
        providerAccountId: optStr("Provider account identifier."),
      })
      .strict(),
    handler: (input, client) => client.getHoldings(queryOf(input)),
  }),
  defineTool({
    name: "get_asset_classification_list",
    description: "Returns the supported holding asset classification types and values.",
    method: "GET",
    path: "/holdings/assetClassificationList",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getAssetClassificationList(),
  }),
  defineTool({
    name: "get_holding_type_list",
    description: "Returns the supported holding types such as future, moneyMarketFund or stock.",
    method: "GET",
    path: "/holdings/holdingTypeList",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getHoldingTypeList(),
  }),
  defineTool({
    name: "get_securities",
    description: "Returns the security details of the requested holdings.",
    method: "GET",
    path: "/holdings/securities",
    inputSchema: z.object({ holdingId: optStr("Comma separated holdingIds.") }).strict(),
    handler: (input, client) => client.getSecurities(queryOf(input)),
  }),
  defineTool({
    name: "get_all_provider_accounts",
    description: "Returns every provider account added by the user, including failed ones.",
    method: "GET",
    path: "/providerAccounts",
    inputSchema: z
      .object({
        include: optStr("Additional details to include."),
        providerIds: optStr("Comma separated providerIds."),
      })
      .strict(),
    handler: (input, client) => client.getAllProviderAccounts(queryOf(input)),
  }),
  defineTool({
    name: "edit_credentials_or_refresh_provider_account",
    description: "Refreshes provider accounts or updates their stored credentials and preferences.",
    method: "PUT",
    path: "/providerAccounts",
    inputSchema: z
      .object({
        providerAccountIds: z.string().min(1).describe("Comma separated providerAccountIds."),
        body: jsonObject.optional(),
      })
      .strict(),
    handler: (input, client) => client.editCredentialsOrRefreshProviderAccount(input.providerAccountIds, input.body),
  }),
  defineTool({
    name: "get_provider_account_profiles",
    description: "Returns the user profile details associated with provider accounts.",
    method: "GET",
    path: "/providerAccounts/profile",
    inputSchema: z.object({ providerAccountId: optStr("Comma separated providerAccountIds.") }).strict(),
    handler: (input, client) => client.getProviderAccountProfiles(queryOf(input)),
  }),
  defineTool({
    name: "delete_provider_account",
    description: "Deletes a provider account together with the accounts it created.",
    method: "DELETE",
    path: "/providerAccounts/{providerAccountId}",
    inputSchema: z.object({ providerAccountId }).strict(),
    handler: (input, client) => client.deleteProviderAccount(input.providerAccountId),
  }),
  defineTool({
    name: "get_provider_account",
    description: "Returns the status, MFA questions and details of a provider account.",
    method: "GET",
    path: "/providerAccounts/{providerAccountId}",
    inputSchema: z
      .object({
        providerAccountId,
        include: optStr("credentials, questions"),
        requestId: optStr("Unique identifier that returns contextual data."),
      })
      .strict(),
    handler: (input, client) =>
      client.getProviderAccount(input.providerAccountId, queryOf(input, ["providerAccountId"])),
  }),
  defineTool({
    name: "update_preferences",
    description: "Updates data extract and auto refresh preferences without triggering a refresh.",
    method: "PUT",
    path: "/providerAccounts/{providerAccountId}/preferences",
    inputSchema: z
      .object({
        providerAccountId,
        preferences: z
          .object({
            isDataExtractsEnabled: z.boolean().optional(),
            isAutoRefreshEnabled: z.boolean().optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.updatePreferences(input.providerAccountId, { preferences: input.preferences }),
  }),
  defineTool({
    name: "get_all_providers",
    description: "Lists, searches or discovers providers enabled for the customer.",
    method: "GET",
    path: "/providers",
    inputSchema: z
      .object({
        capability: optStr("Deprecated capability search."),
        "dataset$filter": optStr("Expression filtering providers by dataset or dataset attributes."),
        fullAccountNumberFields: optStr("paymentAccountNumber, unmaskedAccountNumber."),
        institutionId: optInt("Institution id for single site selection."),
        name: optStr("Name (min 1 character) or routing number."),
        priority: optStr("cobrand (default) or popular."),
        providerId: optStr("Max 5 comma separated providerIds."),
        skip: optInt("Records to skip (min 0)."),
        top: optInt("Records to return (max 500)."),
      })
      .strict(),
    handler: (input, client) => client.getAllProviders(queryOf(input)),
  }),
  defineTool({
    name: "get_providers_count",
    description: "Returns the number of providers matched by the given filters.",
    method: "GET",
    path: "/providers/count",
    inputSchema: z
      .object({
        capability: optStr("Deprecated capability search."),
        "dataset$filter": optStr("Expression filtering providers by dataset or dataset attributes."),
        fullAccountNumberFields: optStr("paymentAccountNumber, unmaskedAccountNumber."),
        name: optStr("Name (min 1 character) or routing number."),
        priority: optStr("cobrand (default) or popular."),
      })
      .strict(),
    handler: (input, client) => client.getProvidersCount(queryOf(input)),
  }),
  defineTool({
    name: "get_provider",
    description: "Returns the details and login form of a provider.",
    method: "GET",
    path: "/providers/{providerId}",
    inputSchema: z.object({ providerId }).strict(),
    handler: (input, client) => client.getProvider(input.providerId),
  }),
  defineTool({
    name: "get_statements",
    description: "Lists statement information for the user's active and to be closed accounts.",
    method: "GET",
    path: "/statements",
    inputSchema: z
      .object({
        accountId: optStr("Account identifier."),
        container: optStr("creditCard/loan/insurance."),
        fromDate: optStr("Statements on or after this date (YYYY-MM-DD)."),
        isLatest: optStr("true/false, defaults to true."),
        status: optStr("ACTIVE,TO_BE_CLOSED,CLOSED."),
      })
      .strict(),
    handler: (input, client) => client.getStatements(queryOf(input)),
  }),
  defineTool({
    name: "get_transactions",
    description: "Lists transactions for the user with filtering and pagination.",
    method: "GET",
    path: "/transactions",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        baseType: optStr("DEBIT/CREDIT."),
        categoryId: optStr("Comma separated categoryIds."),
        categoryType: optStr("UNCATEGORIZE, INCOME, TRANSFER, EXPENSE or DEFERRED_COMPENSATION."),
        container: optStr("bank/creditCard/investment/insurance/loan."),
        detailCategoryId: optStr("Comma separated detailCategoryIds."),
        fromDate: optStr("From date (YYYY-MM-DD)."),
        highLevelCategoryId: optStr("Comma separated highLevelCategoryIds."),
        keyword: optStr("Transaction search text."),
        skip: optInt("Records to skip (min 0)."),
        toDate: optStr("To date (YYYY-MM-DD)."),
        top: optInt("Records to return (max 500)."),
        type: optStr("Transaction type (SELL, SWEEP, ...)."),
      })
      .strict(),
    handler: (input, client) => client.getTransactions(queryOf(input)),
  }),
  defineTool({
    name: "get_transaction_categories",
    description: "Returns the available transaction categories, including user-defined ones.",
    method: "GET",
    path: "/transactions/categories",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getTransactionCategories(),
  }),
  defineTool({
    name: "create_transaction_category",
    description: "Creates a user-defined category under a system-defined parent category.",
    method: "POST",
    path: "/transactions/categories",
    inputSchema: z
      .object({
        category: z
          .object({
            parentCategoryId: z.union([z.number().int(), z.string()]),
            categoryName: z.string().min(1).max(50),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.createTransactionCategory(input),
  }),
  defineTool({
    name: "update_transaction_category",
    description: "Renames a high level, system-defined or user-defined transaction category.",
    method: "PUT",
    path: "/transactions/categories",
    inputSchema: z
      .object({
        category: z
          .object({
            id: z.union([z.number().int(), z.string()]),
            categoryName: z.string().max(50),
            source: z.enum(["SYSTEM", "USER"]).optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.updateTransactionCategory(input),
  }),
  defineTool({
    name: "get_transaction_categorization_rules_deprecated",
    description: "Deprecated: lists the transaction categorization rules as a plain array.",
    method: "GET",
    path: "/transactions/categories/rules",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getTransactionCategorizationRulesDeprecated(),
  }),
  defineTool({
    name: "create_or_run_transaction_categorization_rules",
    description: "Creates categorization rules, or runs them all when action=run is passed.",
    method: "POST",
    path: "/transactions/categories/rules",
    inputSchema: z
      .object({
        action: optStr("Pass run to execute every rule."),
        ruleParam: optStr("Rules as a JSON string."),
      })
      .strict(),
    handler: (input, client) => client.createOrRunTransactionCategorizationRules(queryOf(input)),
  }),
  defineTool({
    name: "delete_transaction_categorization_rule",
    description: "Deletes a categorization rule and its rule clauses.",
    method: "DELETE",
    path: "/transactions/categories/rules/{ruleId}",
    inputSchema: z.object({ ruleId }).strict(),
    handler: (input, client) => client.deleteTransactionCategorizationRule(input.ruleId),
  }),
  defineTool({
    name: "run_transaction_categorization_rule",
    description: "Runs a single categorization rule on the user's transactions.",
    method: "POST",
    path: "/transactions/categories/rules/{ruleId}",
    inputSchema: z.object({ ruleId, action: z.literal("run").optional() }).strict(),
    handler: (input, client) => client.runTransactionCategorizationRule(input.ruleId, input.action ?? "run"),
  }),
  defineTool({
    name: "update_transaction_categorization_rule",
    description: "Updates a categorization rule for a system or user-defined category.",
    method: "PUT",
    path: "/transactions/categories/rules/{ruleId}",
    inputSchema: z.object({ ruleId, ruleParam: jsonObject }).strict(),
    handler: (input, client) => client.updateTransactionCategorizationRule(input.ruleId, input),
  }),
  defineTool({
    name: "get_transaction_categorization_rules",
    description: "Lists the transaction categorization rules.",
    method: "GET",
    path: "/transactions/categories/txnRules",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getTransactionCategorizationRules(),
  }),
  defineTool({
    name: "delete_transaction_category",
    description: "Deletes a user-defined transaction category.",
    method: "DELETE",
    path: "/transactions/categories/{categoryId}",
    inputSchema: z.object({ categoryId }).strict(),
    handler: (input, client) => client.deleteTransactionCategory(input.categoryId),
  }),
  defineTool({
    name: "get_transactions_count",
    description: "Returns the number of transactions matched by the given filters.",
    method: "GET",
    path: "/transactions/count",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        baseType: optStr("DEBIT/CREDIT."),
        categoryId: optStr("Comma separated categoryIds."),
        categoryType: optStr("UNCATEGORIZE, INCOME, TRANSFER, EXPENSE or DEFERRED_COMPENSATION."),
        container: optStr("bank/creditCard/investment/insurance/loan."),
        detailCategoryId: optStr("Comma separated detailCategoryIds."),
        fromDate: optStr("From date (YYYY-MM-DD)."),
        highLevelCategoryId: optStr("Comma separated highLevelCategoryIds."),
        keyword: optStr("Transaction search text."),
        toDate: optStr("To date (YYYY-MM-DD)."),
        type: optStr("Transaction type (SELL, SWEEP, ...)."),
      })
      .strict(),
    handler: (input, client) => client.getTransactionsCount(queryOf(input)),
  }),
  defineTool({
    name: "update_transaction",
    description: "Updates the category, consumer description or memo of a transaction.",
    method: "PUT",
    path: "/transactions/{transactionId}",
    inputSchema: z.object({ transactionId, transaction: jsonObject }).strict(),
    handler: (input, client) => client.updateTransaction(input.transactionId, input),
  }),
  defineTool({
    name: "get_user",
    description: "Returns the user profile and application preferences.",
    method: "GET",
    path: "/user",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getUser(),
  }),
  defineTool({
    name: "update_user",
    description: "Updates user details such as name, address or currency preference.",
    method: "PUT",
    path: "/user",
    inputSchema: updateUserRequest,
    handler: (input, client) => client.updateUser(input),
  }),
  defineTool({
    name: "get_access_tokens",
    description: "Returns the access tokens and launch URLs for the given application ids.",
    method: "GET",
    path: "/user/accessTokens",
    inputSchema: z.object({ appIds: z.string().min(1).describe("Comma separated application ids.") }).strict(),
    handler: (input, client) => client.getAccessTokens(input.appIds),
  }),
  defineTool({
    name: "user_logout",
    description: "Logs the user out. Responds with 204 and no content.",
    method: "POST",
    path: "/user/logout",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.userLogout(),
  }),
  defineTool({
    name: "register_user",
    description: "Registers a user in Yodlee with a login name, password and preferences.",
    method: "POST",
    path: "/user/register",
    inputSchema: userRequest,
    handler: (input, client) => client.registerUser(input),
  }),
  defineTool({
    name: "saml_login",
    description: "Authenticates a user with a SAML response and returns a user session token.",
    method: "POST",
    path: "/user/samlLogin",
    inputSchema: z
      .object({
        issuer: z.string().min(1).describe("SAML issuer."),
        samlResponse: z.string().min(1).describe("Base64 encoded SAML response."),
        source: optStr("SAML source."),
      })
      .strict(),
    handler: (input, client) => client.samlLogin(input),
  }),
  defineTool({
    name: "unregister",
    description: "Deletes the user from Yodlee. Responds with 204 and no content.",
    method: "DELETE",
    path: "/user/unregister",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.unregister(),
  }),
  defineTool({
    name: "get_verification_status",
    description: "Returns the matching service or challenge deposit verification status of accounts.",
    method: "GET",
    path: "/verification",
    inputSchema: z
      .object({
        accountId: optStr("Comma separated accountIds."),
        providerAccountId: optStr("Comma separated providerAccountIds."),
        verificationType: optStr("MATCHING or CHALLENGE_DEPOSIT."),
      })
      .strict(),
    handler: (input, client) => client.getVerificationStatus(queryOf(input)),
  }),
  defineTool({
    name: "initiate_matching_or_challenge_deposite_verification",
    description: "Initiates matching service or challenge deposit verification of account ownership.",
    method: "POST",
    path: "/verification",
    inputSchema: z
      .object({
        verification: z
          .object({
            verificationType: z.enum(["MATCHING", "CHALLENGE_DEPOSIT"]),
            accountId: z.union([z.number().int(), z.string()]).optional(),
            accountNumber: z.string().optional(),
            accountType: z.string().optional(),
            bankTransferCode: z
              .object({ id: z.string().optional(), type: z.string().optional() })
              .strict()
              .optional(),
            providerAccountId: z.union([z.number().int(), z.string()]).optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.initiateMatchingOrChallengeDepositeVerification(input),
  }),
  defineTool({
    name: "verify_challenge_deposit",
    description: "Completes challenge deposit verification with the microtransaction details.",
    method: "PUT",
    path: "/verification",
    inputSchema: z
      .object({
        verification: z
          .object({
            verificationType: z.enum(["MATCHING", "CHALLENGE_DEPOSIT"]),
            accountId: z.union([z.number().int(), z.string()]).optional(),
            providerAccountId: z.union([z.number().int(), z.string()]).optional(),
            baseType: z.enum(["CREDIT", "DEBIT"]).optional(),
            amount: money.optional(),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.verifyChallengeDeposit(input),
  }),
  defineTool({
    name: "initiate_account_verification",
    description: "Verifies account ownership by matching user supplied transaction criteria.",
    method: "POST",
    path: "/verifyAccount/{providerAccountId}",
    inputSchema: z
      .object({
        providerAccountId: z.string().min(1).describe("Provider account identifier."),
        verificationParam: z
          .object({
            accountId: z.union([z.number().int(), z.string()]).optional(),
            container: z.string().optional(),
            transactionCriteria: z
              .array(
                z
                  .object({
                    amount: z.string().optional(),
                    date: z.string().optional(),
                    baseType: z.string().optional(),
                    dateVariance: z.string().optional(),
                    keyword: z.string().optional(),
                  })
                  .strict()
              )
              .max(5),
          })
          .strict(),
      })
      .strict(),
    handler: (input, client) => client.initiateAccountVerification(input.providerAccountId, input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: YodleeClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
