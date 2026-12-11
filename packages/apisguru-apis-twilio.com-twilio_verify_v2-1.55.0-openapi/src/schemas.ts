import { z } from "zod";
import type { OrchidClient } from "./client";
import { defineTool, type McpTool } from "./mcp";

/** Free-form text argument: bounded so a payload cannot amplify validation. */
const text = z.string().max(4096);

const pageFields = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).optional(),
  PageToken: text.min(1).optional(),
};

const serviceSid = z.string().regex(/^VA[0-9a-fA-F]{32}$/);
const sidField = text.min(1);
const identity = text.min(1).max(64);
const country = text.min(1).max(8);
const messagingServiceSid = z.string().regex(/^MG[0-9a-fA-F]{32}$/);
const factorSid = z.string().regex(/^YF[0-9a-fA-F]{32}$/);
const challengeSid = z.string().regex(/^YC[0-9a-fA-F]{32}$/);
const rateLimitSid = z.string().regex(/^RK[0-9a-fA-F]{32}$/);

const attemptListSchema = z
  .object({
    DateCreatedAfter: text.optional(),
    DateCreatedBefore: text.optional(),
    "ChannelData.To": text.optional(),
    Country: text.optional(),
    Channel: z.enum(["sms", "call", "email", "whatsapp"]).optional(),
    VerifyServiceSid: text.optional(),
    VerificationSid: text.optional(),
    Status: z.enum(["converted", "unconverted"]).optional(),
    ...pageFields,
  })
  .strict();

const attemptSummarySchema = z
  .object({
    VerifyServiceSid: text.optional(),
    DateCreatedAfter: text.optional(),
    DateCreatedBefore: text.optional(),
    Country: text.optional(),
    Channel: z.enum(["sms", "call", "email", "whatsapp"]).optional(),
    DestinationPrefix: text.optional(),
  })
  .strict();

const attemptSidSchema = z.object({ Sid: z.string().regex(/^VL[0-9a-fA-F]{32}$/) }).strict();

const formSchema = z.object({ FormType: z.enum(["form-push"]) }).strict();

const phoneNumberSchema = z.object({ PhoneNumber: text.min(1) }).strict();

const serviceListSchema = z.object({ ...pageFields }).strict();

const serviceCreateSchema = z
  .object({
    FriendlyName: text.min(1),
    CodeLength: z.number().int().min(4).max(10).optional(),
    CustomCodeEnabled: z.boolean().optional(),
    DefaultTemplateSid: text.optional(),
    DoNotShareWarningEnabled: z.boolean().optional(),
    DtmfInputRequired: z.boolean().optional(),
    LookupEnabled: z.boolean().optional(),
    Psd2Enabled: z.boolean().optional(),
    "Push.ApnCredentialSid": text.optional(),
    "Push.FcmCredentialSid": text.optional(),
    "Push.IncludeDate": z.boolean().optional(),
    SkipSmsToLandlines: z.boolean().optional(),
    "Totp.CodeLength": z.number().int().min(3).max(8).optional(),
    "Totp.Issuer": text.optional(),
    "Totp.Skew": z.number().int().min(0).max(2).optional(),
    "Totp.TimeStep": z.number().int().min(20).max(60).optional(),
    TtsName: text.optional(),
    VerifyEventSubscriptionEnabled: z.boolean().optional(),
  })
  .strict();

const serviceSidOnlySchema = z.object({ Sid: serviceSid }).strict();

const serviceUpdateSchema = serviceCreateSchema
  .omit({ FriendlyName: true })
  .extend({ Sid: serviceSid, FriendlyName: text.min(1).optional() })
  .strict();

const accessTokenCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FactorType: z.enum(["push"]),
    FactorFriendlyName: text.optional(),
    Ttl: z.number().int().min(60).max(300).optional(),
  })
  .strict();

const accessTokenFetchSchema = z
  .object({ ServiceSid: serviceSid, Sid: z.string().regex(/^YK[0-9a-fA-F]{32}$/) })
  .strict();

const entityListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();
const entityCreateSchema = z.object({ ServiceSid: serviceSid, Identity: identity }).strict();
const entityInstanceSchema = z.object({ ServiceSid: serviceSid, Identity: identity }).strict();

const challengeListSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FactorSid: factorSid.optional(),
    Status: z.enum(["pending", "expired", "approved", "denied"]).optional(),
    Order: z.enum(["asc", "desc"]).optional(),
    ...pageFields,
  })
  .strict();

const challengeCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FactorSid: factorSid,
    AuthPayload: text.optional(),
    "Details.Fields": z.array(z.record(text)).max(64).optional(),
    "Details.Message": text.optional(),
    ExpirationDate: text.optional(),
    HiddenDetails: text.optional(),
  })
  .strict();

const challengeInstanceSchema = z
  .object({ ServiceSid: serviceSid, Identity: identity, Sid: challengeSid })
  .strict();

const challengeUpdateSchema = challengeInstanceSchema
  .extend({ AuthPayload: text.optional(), Metadata: text.optional() })
  .strict();

const notificationCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    ChallengeSid: challengeSid,
    Ttl: z.number().int().min(0).max(300).optional(),
  })
  .strict();

const factorListSchema = z
  .object({ ServiceSid: serviceSid, Identity: identity, ...pageFields })
  .strict();

const factorCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FriendlyName: text.min(1),
    FactorType: z.enum(["push", "totp"]),
    "Binding.Alg": text.optional(),
    "Binding.PublicKey": text.optional(),
    "Binding.Secret": text.optional(),
    "Config.Alg": z.enum(["sha1", "sha256", "sha512"]).optional(),
    "Config.AppId": text.optional(),
    "Config.CodeLength": z.number().int().min(3).max(8).optional(),
    "Config.NotificationPlatform": z.enum(["apn", "fcm", "none"]).optional(),
    "Config.NotificationToken": text.optional(),
    "Config.SdkVersion": text.optional(),
    "Config.Skew": z.number().int().min(0).max(2).optional(),
    "Config.TimeStep": z.number().int().min(20).max(60).optional(),
    Metadata: text.optional(),
  })
  .strict();

const factorInstanceSchema = z
  .object({ ServiceSid: serviceSid, Identity: identity, Sid: factorSid })
  .strict();

const factorUpdateSchema = factorInstanceSchema
  .extend({
    AuthPayload: text.optional(),
    "Config.Alg": z.enum(["sha1", "sha256", "sha512"]).optional(),
    "Config.CodeLength": z.number().int().min(3).max(8).optional(),
    "Config.NotificationPlatform": z.enum(["apn", "fcm", "none"]).optional(),
    "Config.NotificationToken": text.optional(),
    "Config.SdkVersion": text.optional(),
    "Config.Skew": z.number().int().min(0).max(2).optional(),
    "Config.TimeStep": z.number().int().min(20).max(60).optional(),
    FriendlyName: text.optional(),
  })
  .strict();

const messagingConfigListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const messagingConfigCreateSchema = z
  .object({ ServiceSid: serviceSid, Country: country, MessagingServiceSid: messagingServiceSid })
  .strict();

const messagingConfigInstanceSchema = z
  .object({ ServiceSid: serviceSid, Country: country })
  .strict();

const messagingConfigUpdateSchema = messagingConfigInstanceSchema
  .extend({ MessagingServiceSid: messagingServiceSid })
  .strict();

const rateLimitListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const rateLimitCreateSchema = z
  .object({ ServiceSid: serviceSid, UniqueName: text.min(1), Description: text.optional() })
  .strict();

const rateLimitInstanceSchema = z.object({ ServiceSid: serviceSid, Sid: rateLimitSid }).strict();

const rateLimitUpdateSchema = rateLimitInstanceSchema
  .extend({ Description: text.optional() })
  .strict();

const bucketListSchema = z
  .object({ ServiceSid: serviceSid, RateLimitSid: rateLimitSid, ...pageFields })
  .strict();

const bucketCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    RateLimitSid: rateLimitSid,
    Max: z.number().int().min(1),
    Interval: z.number().int().min(1),
  })
  .strict();

const bucketInstanceSchema = z
  .object({
    ServiceSid: serviceSid,
    RateLimitSid: rateLimitSid,
    Sid: z.string().regex(/^BL[0-9a-fA-F]{32}$/),
  })
  .strict();

const bucketUpdateSchema = bucketInstanceSchema
  .extend({
    Max: z.number().int().min(1).optional(),
    Interval: z.number().int().min(1).optional(),
  })
  .strict();

const verificationCheckCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Code: text.min(4).max(10).optional(),
    To: text.optional(),
    VerificationSid: z.string().regex(/^VE[0-9a-fA-F]{32}$/).optional(),
    Amount: text.optional(),
    Payee: text.optional(),
  })
  .strict();

const verificationCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    To: text.min(1),
    Channel: z.enum(["sms", "call", "email", "whatsapp", "sna", "auto"]),
    Amount: text.optional(),
    AppHash: text.optional(),
    ChannelConfiguration: text.optional(),
    CustomCode: text.min(4).max(10).optional(),
    CustomFriendlyName: text.optional(),
    CustomMessage: text.optional(),
    DeviceIp: text.optional(),
    Locale: text.optional(),
    Payee: text.optional(),
    RateLimits: text.optional(),
    RiskCheck: z.enum(["enable", "disable"]).optional(),
    SendDigits: text.optional(),
    Tags: text.optional(),
    TemplateCustomSubstitutions: text.optional(),
    TemplateSid: text.optional(),
  })
  .strict();

const verificationInstanceSchema = z.object({ ServiceSid: serviceSid, Sid: sidField }).strict();

const verificationUpdateSchema = verificationInstanceSchema
  .extend({ Status: z.enum(["canceled", "approved"]) })
  .strict();

const webhookListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const eventTypes = z.array(text.min(1)).min(1).max(64);

const webhookCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    FriendlyName: text.min(1),
    EventTypes: eventTypes,
    WebhookUrl: text.min(1),
    Status: z.enum(["enabled", "disabled"]).optional(),
    Version: z.enum(["v1", "v2"]).optional(),
  })
  .strict();

const webhookInstanceSchema = z
  .object({ ServiceSid: serviceSid, Sid: z.string().regex(/^YW[0-9a-fA-F]{32}$/) })
  .strict();

const webhookUpdateSchema = webhookInstanceSchema
  .extend({
    FriendlyName: text.min(1).optional(),
    EventTypes: eventTypes.optional(),
    WebhookUrl: text.min(1).optional(),
    Status: z.enum(["enabled", "disabled"]).optional(),
    Version: z.enum(["v1", "v2"]).optional(),
  })
  .strict();

const templateListSchema = z.object({ FriendlyName: text.optional(), ...pageFields }).strict();

/** One row per OpenAPI operation: tool factory bound to its Zod schema. */
export const TOOL_ROWS: readonly ((client: OrchidClient) => McpTool)[] = [
  defineTool("list_verification_attempt", "GET", "/v2/Attempts", "ListVerificationAttempt", attemptListSchema, (c, i) => c.listVerificationAttempt(i)),
  defineTool("fetch_verification_attempts_summary", "GET", "/v2/Attempts/Summary", "FetchVerificationAttemptsSummary", attemptSummarySchema, (c, i) => c.fetchVerificationAttemptsSummary(i)),
  defineTool("fetch_verification_attempt", "GET", "/v2/Attempts/{Sid}", "FetchVerificationAttempt", attemptSidSchema, (c, i) => c.fetchVerificationAttempt(i)),
  defineTool("fetch_form", "GET", "/v2/Forms/{FormType}", "FetchForm", formSchema, (c, i) => c.fetchForm(i)),
  defineTool("create_safelist", "POST", "/v2/SafeList/Numbers", "CreateSafelist", phoneNumberSchema, (c, i) => c.createSafelist(i)),
  defineTool("delete_safelist", "DELETE", "/v2/SafeList/Numbers/{PhoneNumber}", "DeleteSafelist", phoneNumberSchema, (c, i) => c.deleteSafelist(i)),
  defineTool("fetch_safelist", "GET", "/v2/SafeList/Numbers/{PhoneNumber}", "FetchSafelist", phoneNumberSchema, (c, i) => c.fetchSafelist(i)),
  defineTool("list_service", "GET", "/v2/Services", "ListService", serviceListSchema, (c, i) => c.listService(i)),
  defineTool("create_service", "POST", "/v2/Services", "CreateService", serviceCreateSchema, (c, i) => c.createService(i)),
  defineTool("delete_service", "DELETE", "/v2/Services/{Sid}", "DeleteService", serviceSidOnlySchema, (c, i) => c.deleteService(i)),
  defineTool("fetch_service", "GET", "/v2/Services/{Sid}", "FetchService", serviceSidOnlySchema, (c, i) => c.fetchService(i)),
  defineTool("update_service", "POST", "/v2/Services/{Sid}", "UpdateService", serviceUpdateSchema, (c, i) => c.updateService(i)),
  defineTool("create_access_token", "POST", "/v2/Services/{ServiceSid}/AccessTokens", "CreateAccessToken", accessTokenCreateSchema, (c, i) => c.createAccessToken(i)),
  defineTool("fetch_access_token", "GET", "/v2/Services/{ServiceSid}/AccessTokens/{Sid}", "FetchAccessToken", accessTokenFetchSchema, (c, i) => c.fetchAccessToken(i)),
  defineTool("list_entity", "GET", "/v2/Services/{ServiceSid}/Entities", "ListEntity", entityListSchema, (c, i) => c.listEntity(i)),
  defineTool("create_entity", "POST", "/v2/Services/{ServiceSid}/Entities", "CreateEntity", entityCreateSchema, (c, i) => c.createEntity(i)),
  defineTool("delete_entity", "DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}", "DeleteEntity", entityInstanceSchema, (c, i) => c.deleteEntity(i)),
  defineTool("fetch_entity", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}", "FetchEntity", entityInstanceSchema, (c, i) => c.fetchEntity(i)),
  defineTool("list_challenge", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges", "ListChallenge", challengeListSchema, (c, i) => c.listChallenge(i)),
  defineTool("create_challenge", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges", "CreateChallenge", challengeCreateSchema, (c, i) => c.createChallenge(i)),
  defineTool("create_notification", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications", "CreateNotification", notificationCreateSchema, (c, i) => c.createNotification(i)),
  defineTool("fetch_challenge", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}", "FetchChallenge", challengeInstanceSchema, (c, i) => c.fetchChallenge(i)),
  defineTool("update_challenge", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}", "UpdateChallenge", challengeUpdateSchema, (c, i) => c.updateChallenge(i)),
  defineTool("list_factor", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", "ListFactor", factorListSchema, (c, i) => c.listFactor(i)),
  defineTool("create_new_factor", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors", "CreateNewFactor", factorCreateSchema, (c, i) => c.createNewFactor(i)),
  defineTool("delete_factor", "DELETE", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", "DeleteFactor", factorInstanceSchema, (c, i) => c.deleteFactor(i)),
  defineTool("fetch_factor", "GET", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", "FetchFactor", factorInstanceSchema, (c, i) => c.fetchFactor(i)),
  defineTool("update_factor", "POST", "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}", "UpdateFactor", factorUpdateSchema, (c, i) => c.updateFactor(i)),
  defineTool("list_messaging_configuration", "GET", "/v2/Services/{ServiceSid}/MessagingConfigurations", "ListMessagingConfiguration", messagingConfigListSchema, (c, i) => c.listMessagingConfiguration(i)),
  defineTool("create_messaging_configuration", "POST", "/v2/Services/{ServiceSid}/MessagingConfigurations", "CreateMessagingConfiguration", messagingConfigCreateSchema, (c, i) => c.createMessagingConfiguration(i)),
  defineTool("delete_messaging_configuration", "DELETE", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", "DeleteMessagingConfiguration", messagingConfigInstanceSchema, (c, i) => c.deleteMessagingConfiguration(i)),
  defineTool("fetch_messaging_configuration", "GET", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", "FetchMessagingConfiguration", messagingConfigInstanceSchema, (c, i) => c.fetchMessagingConfiguration(i)),
  defineTool("update_messaging_configuration", "POST", "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}", "UpdateMessagingConfiguration", messagingConfigUpdateSchema, (c, i) => c.updateMessagingConfiguration(i)),
  defineTool("list_rate_limit", "GET", "/v2/Services/{ServiceSid}/RateLimits", "ListRateLimit", rateLimitListSchema, (c, i) => c.listRateLimit(i)),
  defineTool("create_rate_limit", "POST", "/v2/Services/{ServiceSid}/RateLimits", "CreateRateLimit", rateLimitCreateSchema, (c, i) => c.createRateLimit(i)),
  defineTool("delete_rate_limit", "DELETE", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", "DeleteRateLimit", rateLimitInstanceSchema, (c, i) => c.deleteRateLimit(i)),
  defineTool("fetch_rate_limit", "GET", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", "FetchRateLimit", rateLimitInstanceSchema, (c, i) => c.fetchRateLimit(i)),
  defineTool("update_rate_limit", "POST", "/v2/Services/{ServiceSid}/RateLimits/{Sid}", "UpdateRateLimit", rateLimitUpdateSchema, (c, i) => c.updateRateLimit(i)),
  defineTool("list_bucket", "GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets", "ListBucket", bucketListSchema, (c, i) => c.listBucket(i)),
  defineTool("create_bucket", "POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets", "CreateBucket", bucketCreateSchema, (c, i) => c.createBucket(i)),
  defineTool("delete_bucket", "DELETE", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", "DeleteBucket", bucketInstanceSchema, (c, i) => c.deleteBucket(i)),
  defineTool("fetch_bucket", "GET", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", "FetchBucket", bucketInstanceSchema, (c, i) => c.fetchBucket(i)),
  defineTool("update_bucket", "POST", "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}", "UpdateBucket", bucketUpdateSchema, (c, i) => c.updateBucket(i)),
  defineTool("create_verification_check", "POST", "/v2/Services/{ServiceSid}/VerificationCheck", "CreateVerificationCheck", verificationCheckCreateSchema, (c, i) => c.createVerificationCheck(i)),
  defineTool("create_verification", "POST", "/v2/Services/{ServiceSid}/Verifications", "CreateVerification", verificationCreateSchema, (c, i) => c.createVerification(i)),
  defineTool("fetch_verification", "GET", "/v2/Services/{ServiceSid}/Verifications/{Sid}", "FetchVerification", verificationInstanceSchema, (c, i) => c.fetchVerification(i)),
  defineTool("update_verification", "POST", "/v2/Services/{ServiceSid}/Verifications/{Sid}", "UpdateVerification", verificationUpdateSchema, (c, i) => c.updateVerification(i)),
  defineTool("list_webhook", "GET", "/v2/Services/{ServiceSid}/Webhooks", "ListWebhook", webhookListSchema, (c, i) => c.listWebhook(i)),
  defineTool("create_webhook", "POST", "/v2/Services/{ServiceSid}/Webhooks", "CreateWebhook", webhookCreateSchema, (c, i) => c.createWebhook(i)),
  defineTool("delete_webhook", "DELETE", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", "DeleteWebhook", webhookInstanceSchema, (c, i) => c.deleteWebhook(i)),
  defineTool("fetch_webhook", "GET", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", "FetchWebhook", webhookInstanceSchema, (c, i) => c.fetchWebhook(i)),
  defineTool("update_webhook", "POST", "/v2/Services/{ServiceSid}/Webhooks/{Sid}", "UpdateWebhook", webhookUpdateSchema, (c, i) => c.updateWebhook(i)),
  defineTool("list_verification_template", "GET", "/v2/Templates", "ListVerificationTemplate", templateListSchema, (c, i) => c.listVerificationTemplate(i)),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((build) => build(client));
}
