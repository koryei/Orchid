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

/** A tool entry as advertised through `tools/list`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Twilio Verify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_verify_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

function textResult(data: unknown): McpToolResult {
  const payload = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
  return { content: [{ type: "text", text: payload }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function runTool<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => runTool(config.inputSchema, input, config.execute),
  };
}

const pageFields = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("Resources per page (max 1000)"),
  Page: z.number().int().min(0).optional().describe("Page index for client state"),
  PageToken: z.string().min(1).optional().describe("Page token provided by the API"),
};

const serviceSid = z
  .string()
  .regex(/^VA[0-9a-fA-F]{32}$/)
  .describe("The unique SID identifier of the verification Service");
const sidField = z.string().min(1).describe("Twilio resource SID");
const identity = z
  .string()
  .min(1)
  .describe("Immutable external identifier of the Entity (8-64 characters, no PII)");
const country = z
  .string()
  .min(1)
  .describe("ISO-3166-1 alpha-2 country code, or `all` for the global configuration");
const messagingServiceSid = z
  .string()
  .regex(/^MG[0-9a-fA-F]{32}$/)
  .describe("SID of the Messaging Service used to send SMS");

const attemptListSchema = z
  .object({
    DateCreatedAfter: z.string().optional().describe("Only attempts created after this ISO 8601 datetime"),
    DateCreatedBefore: z.string().optional().describe("Only attempts created before this ISO 8601 datetime"),
    "ChannelData.To": z.string().optional().describe("Destination phone number in E.164 format"),
    Country: z.string().optional().describe("Destination country code filter"),
    Channel: z.enum(["sms", "call", "email", "whatsapp"]).optional().describe("Communication channel filter"),
    VerifyServiceSid: z.string().optional().describe("Only attempts of the given verify service"),
    VerificationSid: z.string().optional().describe("Only attempts of the given verification"),
    Status: z.enum(["converted", "unconverted"]).optional().describe("Conversion status filter"),
    ...pageFields,
  })
  .strict();

const attemptSummarySchema = z
  .object({
    VerifyServiceSid: z.string().optional().describe("Only attempts of the given verify service"),
    DateCreatedAfter: z.string().optional().describe("Only attempts created after this ISO 8601 datetime"),
    DateCreatedBefore: z.string().optional().describe("Only attempts created before this ISO 8601 datetime"),
    Country: z.string().optional().describe("Destination country code filter"),
    Channel: z
      .enum(["sms", "call", "email", "whatsapp"])
      .optional()
      .describe("Communication channel filter"),
    DestinationPrefix: z.string().optional().describe("E.164 destination prefix filter"),
  })
  .strict();

const attemptSidSchema = z
  .object({
    Sid: z
      .string()
      .regex(/^VL[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of a Verification Attempt"),
  })
  .strict();

const formSchema = z
  .object({
    FormType: z.enum(["form-push"]).describe("The type of the form; currently only `form-push`"),
  })
  .strict();

const phoneNumberSchema = z
  .object({
    PhoneNumber: z.string().min(1).describe("Phone number in E.164 format"),
  })
  .strict();

const serviceListSchema = z.object({ ...pageFields }).strict();

const serviceCreateSchema = z
  .object({
    FriendlyName: z.string().min(1).describe("Descriptive name (max 32 chars, no PII)"),
    CodeLength: z.number().int().min(4).max(10).optional().describe("Length of the verification code"),
    CustomCodeEnabled: z.boolean().optional().describe("Allow sending a custom code"),
    DefaultTemplateSid: z.string().optional().describe("Default message template SID"),
    DoNotShareWarningEnabled: z.boolean().optional().describe("Append a do-not-share warning to SMS"),
    DtmfInputRequired: z.boolean().optional().describe("Ask the user to press a number before a call"),
    LookupEnabled: z.boolean().optional().describe("Look up phone numbers on each verification"),
    Psd2Enabled: z.boolean().optional().describe("Pass PSD2 transaction parameters"),
    "Push.ApnCredentialSid": z.string().optional().describe("APN credential SID for push factors"),
    "Push.FcmCredentialSid": z.string().optional().describe("FCM credential SID for push factors"),
    "Push.IncludeDate": z.boolean().optional().describe("Include the date in the Challenge response"),
    SkipSmsToLandlines: z.boolean().optional().describe("Skip SMS delivery to landlines"),
    "Totp.CodeLength": z.number().int().min(3).max(8).optional().describe("TOTP code digits"),
    "Totp.Issuer": z.string().optional().describe("TOTP issuer"),
    "Totp.Skew": z.number().int().min(0).max(2).optional().describe("TOTP allowed time-step skew"),
    "Totp.TimeStep": z.number().int().min(20).max(60).optional().describe("TOTP time-step seconds"),
    TtsName: z.string().optional().describe("Alternative text-to-speech service name"),
    VerifyEventSubscriptionEnabled: z.boolean().optional().describe("Allow verifications to reach event sinks"),
  })
  .strict();

const serviceSidOnlySchema = z.object({ Sid: serviceSid }).strict();

const serviceUpdateSchema = serviceCreateSchema
  .omit({ FriendlyName: true })
  .extend({
    Sid: serviceSid,
    FriendlyName: z.string().min(1).optional().describe("Descriptive name (max 32 chars, no PII)"),
  })
  .strict();

const accessTokenCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: z.string().min(1).describe("Immutable external identifier of the Entity"),
    FactorType: z.enum(["push"]).describe("Type of the Factor, eg. `push`"),
    FactorFriendlyName: z.string().optional().describe("Friendly name of the factor created with this token"),
    Ttl: z.number().int().min(60).max(300).optional().describe("Token lifetime in seconds (60-300)"),
  })
  .strict();

const accessTokenFetchSchema = z
  .object({
    ServiceSid: serviceSid,
    Sid: z
      .string()
      .regex(/^YK[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Access Token"),
  })
  .strict();

const entityListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();
const entityCreateSchema = z.object({ ServiceSid: serviceSid, Identity: identity }).strict();
const entityInstanceSchema = z.object({ ServiceSid: serviceSid, Identity: identity }).strict();

const challengeListSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FactorSid: z
      .string()
      .regex(/^YF[0-9a-fA-F]{32}$/)
      .optional()
      .describe("Only challenges of this Factor"),
    Status: z.enum(["pending", "expired", "approved", "denied"]).optional().describe("Challenge status filter"),
    Order: z.enum(["asc", "desc"]).optional().describe("Sort order, defaults to asc"),
    ...pageFields,
  })
  .strict();

const challengeCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FactorSid: z
      .string()
      .regex(/^YF[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Factor"),
    AuthPayload: z.string().optional().describe("Optional payload (TOTP code) verified at creation"),
    "Details.Fields": z
      .array(z.record(z.string()))
      .optional()
      .describe("Fields shown in the push notification (label/value pairs)"),
    "Details.Message": z.string().optional().describe("Message shown when the push notification arrives"),
    ExpirationDate: z.string().optional().describe("ISO 8601 expiry datetime (default now + 5 minutes)"),
    HiddenDetails: z.string().optional().describe("Stringified JSON with context hidden from the user"),
  })
  .strict();

const challengeInstanceSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    Sid: z
      .string()
      .regex(/^YC[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Challenge"),
  })
  .strict();

const challengeUpdateSchema = challengeInstanceSchema
  .extend({
    AuthPayload: z.string().optional().describe("Payload used to verify the challenge (TOTP code, push receipt)"),
    Metadata: z.string().optional().describe("Stringified JSON metadata added by the device/SDK"),
  })
  .strict();

const notificationCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    ChallengeSid: z
      .string()
      .regex(/^YC[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Challenge"),
    Ttl: z.number().int().min(0).max(300).optional().describe("Notification lifetime in seconds (0-300)"),
  })
  .strict();

const factorListSchema = z.object({ ServiceSid: serviceSid, Identity: identity, ...pageFields }).strict();

const factorCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    FriendlyName: z.string().min(1).describe("Friendly name of the Factor (up to 64 chars)"),
    FactorType: z.enum(["push", "totp"]).describe("Type of the Factor"),
    "Binding.Alg": z.string().optional().describe("Algorithm for push factors, eg. ES256"),
    "Binding.PublicKey": z.string().optional().describe("Base64 PKIX ECDSA public key (push)"),
    "Binding.Secret": z.string().optional().describe("Base32 shared secret (totp)"),
    "Config.Alg": z.enum(["sha1", "sha256", "sha512"]).optional().describe("TOTP algorithm"),
    "Config.AppId": z.string().optional().describe("Store application id (push)"),
    "Config.CodeLength": z.number().int().min(3).max(8).optional().describe("TOTP code digits"),
    "Config.NotificationPlatform": z.enum(["apn", "fcm", "none"]).optional().describe("Notification transport"),
    "Config.NotificationToken": z.string().optional().describe("APN device or FCM registration token"),
    "Config.SdkVersion": z.string().optional().describe("Verify Push SDK version"),
    "Config.Skew": z.number().int().min(0).max(2).optional().describe("TOTP time-step skew"),
    "Config.TimeStep": z.number().int().min(20).max(60).optional().describe("TOTP time-step seconds"),
    Metadata: z.string().optional().describe("Stringified JSON metadata"),
  })
  .strict();

const factorInstanceSchema = z
  .object({
    ServiceSid: serviceSid,
    Identity: identity,
    Sid: z
      .string()
      .regex(/^YF[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Factor"),
  })
  .strict();

const factorUpdateSchema = factorInstanceSchema
  .extend({
    AuthPayload: z.string().optional().describe("Payload used to verify the factor for the first time"),
    "Config.Alg": z.enum(["sha1", "sha256", "sha512"]).optional().describe("TOTP algorithm"),
    "Config.CodeLength": z.number().int().min(3).max(8).optional().describe("TOTP code digits"),
    "Config.NotificationPlatform": z.enum(["apn", "fcm", "none"]).optional().describe("Notification transport"),
    "Config.NotificationToken": z.string().optional().describe("APN device or FCM registration token"),
    "Config.SdkVersion": z.string().optional().describe("Verify Push SDK version"),
    "Config.Skew": z.number().int().min(0).max(2).optional().describe("TOTP time-step skew"),
    "Config.TimeStep": z.number().int().min(20).max(60).optional().describe("TOTP time-step seconds"),
    FriendlyName: z.string().optional().describe("New friendly name of the Factor"),
  })
  .strict();

const messagingConfigListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const messagingConfigCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Country: country,
    MessagingServiceSid: messagingServiceSid,
  })
  .strict();

const messagingConfigInstanceSchema = z.object({ ServiceSid: serviceSid, Country: country }).strict();

const messagingConfigUpdateSchema = messagingConfigInstanceSchema
  .extend({ MessagingServiceSid: messagingServiceSid })
  .strict();

const rateLimitListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const rateLimitCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    UniqueName: z.string().min(1).describe("Addressable unique name of this Rate Limit (no PII)"),
    Description: z.string().optional().describe("Description of this Rate Limit"),
  })
  .strict();

const rateLimitSid = z
  .string()
  .regex(/^RK[0-9a-fA-F]{32}$/)
  .describe("The unique SID identifier of the Rate Limit");

const rateLimitInstanceSchema = z.object({ ServiceSid: serviceSid, Sid: rateLimitSid }).strict();

const rateLimitUpdateSchema = rateLimitInstanceSchema
  .extend({ Description: z.string().optional().describe("Description of this Rate Limit") })
  .strict();

const bucketListSchema = z
  .object({ ServiceSid: serviceSid, RateLimitSid: rateLimitSid, ...pageFields })
  .strict();

const bucketCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    RateLimitSid: rateLimitSid,
    Max: z.number().int().min(1).describe("Maximum number of requests permitted during the interval"),
    Interval: z.number().int().min(1).describe("Number of seconds the rate limit is enforced over"),
  })
  .strict();

const bucketInstanceSchema = z
  .object({
    ServiceSid: serviceSid,
    RateLimitSid: rateLimitSid,
    Sid: z
      .string()
      .regex(/^BL[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Bucket"),
  })
  .strict();

const bucketUpdateSchema = bucketInstanceSchema
  .extend({
    Max: z.number().int().min(1).optional().describe("Maximum number of requests permitted"),
    Interval: z.number().int().min(1).optional().describe("Enforcement interval in seconds"),
  })
  .strict();

const verificationCheckCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    Code: z.string().min(4).max(10).optional().describe("The 4-10 character code being verified"),
    To: z.string().optional().describe("Phone number or email being verified"),
    VerificationSid: z
      .string()
      .regex(/^VE[0-9a-fA-F]{32}$/)
      .optional()
      .describe("SID of the verification to check"),
    Amount: z.string().optional().describe("PSD2 transaction amount"),
    Payee: z.string().optional().describe("PSD2 transaction payee"),
  })
  .strict();

const verificationCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    To: z.string().min(1).describe("Phone number in E.164 format or email to verify"),
    Channel: z
      .enum(["sms", "call", "email", "whatsapp", "sna", "auto"])
      .describe("Verification channel to use"),
    Amount: z.string().optional().describe("PSD2 transaction amount"),
    AppHash: z.string().optional().describe("Android app hash appended to the SMS body"),
    ChannelConfiguration: z.string().optional().describe("JSON channel configuration for email"),
    CustomCode: z.string().min(4).max(10).optional().describe("Pre-generated verification code"),
    CustomFriendlyName: z.string().optional().describe("Friendly name overriding the message sender name"),
    CustomMessage: z.string().optional().describe("Custom message body"),
    DeviceIp: z.string().optional().describe("IP address of the client device"),
    Locale: z.string().optional().describe("Locale overriding automatic resolution"),
    Payee: z.string().optional().describe("PSD2 transaction payee"),
    RateLimits: z.string().optional().describe("JSON key-value pairs of programmable rate limits"),
    RiskCheck: z.enum(["enable", "disable"]).optional().describe("Override fraud prevention for this attempt"),
    SendDigits: z.string().optional().describe("Digits to send after the call is answered"),
    Tags: z.string().optional().describe("JSON map of up to 10 metadata tags"),
    TemplateCustomSubstitutions: z.string().optional().describe("JSON substitutions for template variables"),
    TemplateSid: z.string().optional().describe("Message template SID overriding the service default"),
  })
  .strict();

const verificationInstanceSchema = z
  .object({ ServiceSid: serviceSid, Sid: sidField.describe("The unique SID identifier of the Verification") })
  .strict();

const verificationUpdateSchema = verificationInstanceSchema
  .extend({ Status: z.enum(["canceled", "approved"]).describe("New status of the verification") })
  .strict();

const webhookListSchema = z.object({ ServiceSid: serviceSid, ...pageFields }).strict();

const eventTypes = z.array(z.string().min(1)).min(1).describe("Event types subscribed to, eg. `*`");

const webhookCreateSchema = z
  .object({
    ServiceSid: serviceSid,
    FriendlyName: z.string().min(1).describe("Friendly name of the webhook (no PII)"),
    EventTypes: eventTypes,
    WebhookUrl: z.string().min(1).describe("URL called when a subscribed event fires"),
    Status: z.enum(["enabled", "disabled"]).optional().describe("Webhook status, defaults to enabled"),
    Version: z.enum(["v1", "v2"]).optional().describe("Webhook version, defaults to v2"),
  })
  .strict();

const webhookInstanceSchema = z
  .object({
    ServiceSid: serviceSid,
    Sid: z
      .string()
      .regex(/^YW[0-9a-fA-F]{32}$/)
      .describe("The unique SID identifier of the Webhook"),
  })
  .strict();

const webhookUpdateSchema = webhookInstanceSchema
  .extend({
    FriendlyName: z.string().min(1).optional().describe("Friendly name of the webhook (no PII)"),
    EventTypes: eventTypes.optional(),
    WebhookUrl: z.string().min(1).optional().describe("URL called when a subscribed event fires"),
    Status: z.enum(["enabled", "disabled"]).optional().describe("Webhook status"),
    Version: z.enum(["v1", "v2"]).optional().describe("Webhook version"),
  })
  .strict();

const templateListSchema = z
  .object({ FriendlyName: z.string().optional().describe("Filter templates by friendly name"), ...pageFields })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "list_verification_attempt",
      description: "List all the verification attempts for a given Account (GET /v2/Attempts).",
      method: "GET",
      path: "/v2/Attempts",
      operationId: "ListVerificationAttempt",
      inputSchema: attemptListSchema,
      execute: (input) => client.listVerificationAttempt(input),
    }),
    defineTool({
      name: "fetch_verification_attempts_summary",
      description: "Summarize how many verification attempts were made and converted (GET /v2/Attempts/Summary).",
      method: "GET",
      path: "/v2/Attempts/Summary",
      operationId: "FetchVerificationAttemptsSummary",
      inputSchema: attemptSummarySchema,
      execute: (input) => client.fetchVerificationAttemptsSummary(input),
    }),
    defineTool({
      name: "fetch_verification_attempt",
      description: "Fetch a specific verification attempt by SID (GET /v2/Attempts/{Sid}).",
      method: "GET",
      path: "/v2/Attempts/{Sid}",
      operationId: "FetchVerificationAttempt",
      inputSchema: attemptSidSchema,
      execute: (input) => client.fetchVerificationAttempt(input),
    }),
    defineTool({
      name: "fetch_form",
      description: "Fetch the JSON schema forms for a specific Form Type (GET /v2/Forms/{FormType}).",
      method: "GET",
      path: "/v2/Forms/{FormType}",
      operationId: "FetchForm",
      inputSchema: formSchema,
      execute: (input) => client.fetchForm(input),
    }),
    defineTool({
      name: "create_safelist",
      description: "Add a new phone number to the SafeList (POST /v2/SafeList/Numbers).",
      method: "POST",
      path: "/v2/SafeList/Numbers",
      operationId: "CreateSafelist",
      inputSchema: phoneNumberSchema,
      execute: (input) => client.createSafelist(input),
    }),
    defineTool({
      name: "delete_safelist",
      description: "Remove a phone number from the SafeList (DELETE /v2/SafeList/Numbers/{PhoneNumber}).",
      method: "DELETE",
      path: "/v2/SafeList/Numbers/{PhoneNumber}",
      operationId: "DeleteSafelist",
      inputSchema: phoneNumberSchema,
      execute: (input) => client.deleteSafelist(input),
    }),
    defineTool({
      name: "fetch_safelist",
      description: "Check whether a phone number exists in the SafeList (GET /v2/SafeList/Numbers/{PhoneNumber}).",
      method: "GET",
      path: "/v2/SafeList/Numbers/{PhoneNumber}",
      operationId: "FetchSafelist",
      inputSchema: phoneNumberSchema,
      execute: (input) => client.fetchSafelist(input),
    }),
    defineTool({
      name: "list_service",
      description: "Retrieve a list of all Verification Services for an account (GET /v2/Services).",
      method: "GET",
      path: "/v2/Services",
      operationId: "ListService",
      inputSchema: serviceListSchema,
      execute: (input) => client.listService(input),
    }),
    defineTool({
      name: "create_service",
      description: "Create a new Verification Service (POST /v2/Services).",
      method: "POST",
      path: "/v2/Services",
      operationId: "CreateService",
      inputSchema: serviceCreateSchema,
      execute: (input) => client.createService(input),
    }),
    defineTool({
      name: "delete_service",
      description: "Delete a specific Verification Service instance (DELETE /v2/Services/{Sid}).",
      method: "DELETE",
      path: "/v2/Services/{Sid}",
      operationId: "DeleteService",
      inputSchema: serviceSidOnlySchema,
      execute: (input) => client.deleteService(input),
    }),
    defineTool({
      name: "fetch_service",
      description: "Fetch a specific Verification Service instance (GET /v2/Services/{Sid}).",
      method: "GET",
      path: "/v2/Services/{Sid}",
      operationId: "FetchService",
      inputSchema: serviceSidOnlySchema,
      execute: (input) => client.fetchService(input),
    }),
    defineTool({
      name: "update_service",
      description: "Update a specific Verification Service (POST /v2/Services/{Sid}).",
      method: "POST",
      path: "/v2/Services/{Sid}",
      operationId: "UpdateService",
      inputSchema: serviceUpdateSchema,
      execute: (input) => client.updateService(input),
    }),
    defineTool({
      name: "create_access_token",
      description: "Create a new enrollment Access Token for an Entity (POST /v2/Services/{ServiceSid}/AccessTokens).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/AccessTokens",
      operationId: "CreateAccessToken",
      inputSchema: accessTokenCreateSchema,
      execute: (input) => client.createAccessToken(input),
    }),
    defineTool({
      name: "fetch_access_token",
      description: "Fetch an Access Token for the Entity (GET /v2/Services/{ServiceSid}/AccessTokens/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/AccessTokens/{Sid}",
      operationId: "FetchAccessToken",
      inputSchema: accessTokenFetchSchema,
      execute: (input) => client.fetchAccessToken(input),
    }),
    defineTool({
      name: "list_entity",
      description: "Retrieve a list of all Entities for a Service (GET /v2/Services/{ServiceSid}/Entities).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities",
      operationId: "ListEntity",
      inputSchema: entityListSchema,
      execute: (input) => client.listEntity(input),
    }),
    defineTool({
      name: "create_entity",
      description: "Create a new Entity for the Service (POST /v2/Services/{ServiceSid}/Entities).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities",
      operationId: "CreateEntity",
      inputSchema: entityCreateSchema,
      execute: (input) => client.createEntity(input),
    }),
    defineTool({
      name: "delete_entity",
      description: "Delete a specific Entity (DELETE /v2/Services/{ServiceSid}/Entities/{Identity}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}",
      operationId: "DeleteEntity",
      inputSchema: entityInstanceSchema,
      execute: (input) => client.deleteEntity(input),
    }),
    defineTool({
      name: "fetch_entity",
      description: "Fetch a specific Entity (GET /v2/Services/{ServiceSid}/Entities/{Identity}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}",
      operationId: "FetchEntity",
      inputSchema: entityInstanceSchema,
      execute: (input) => client.fetchEntity(input),
    }),
    defineTool({
      name: "list_challenge",
      description: "Retrieve a list of all Challenges for a Factor (GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges",
      operationId: "ListChallenge",
      inputSchema: challengeListSchema,
      execute: (input) => client.listChallenge(input),
    }),
    defineTool({
      name: "create_challenge",
      description: "Create a new Challenge for the Factor (POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges",
      operationId: "CreateChallenge",
      inputSchema: challengeCreateSchema,
      execute: (input) => client.createChallenge(input),
    }),
    defineTool({
      name: "fetch_challenge",
      description: "Fetch a specific Challenge (GET /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}",
      operationId: "FetchChallenge",
      inputSchema: challengeInstanceSchema,
      execute: (input) => client.fetchChallenge(input),
    }),
    defineTool({
      name: "update_challenge",
      description: "Verify a specific Challenge (POST /v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{Sid}",
      operationId: "UpdateChallenge",
      inputSchema: challengeUpdateSchema,
      execute: (input) => client.updateChallenge(input),
    }),
    defineTool({
      name: "create_notification",
      description: "Create a new Notification for the corresponding Challenge (POST .../Challenges/{ChallengeSid}/Notifications).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Challenges/{ChallengeSid}/Notifications",
      operationId: "CreateNotification",
      inputSchema: notificationCreateSchema,
      execute: (input) => client.createNotification(input),
    }),
    defineTool({
      name: "list_factor",
      description: "Retrieve a list of all Factors for an Entity (GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors",
      operationId: "ListFactor",
      inputSchema: factorListSchema,
      execute: (input) => client.listFactor(input),
    }),
    defineTool({
      name: "create_new_factor",
      description: "Create a new Factor for the Entity (POST /v2/Services/{ServiceSid}/Entities/{Identity}/Factors).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors",
      operationId: "CreateNewFactor",
      inputSchema: factorCreateSchema,
      execute: (input) => client.createNewFactor(input),
    }),
    defineTool({
      name: "delete_factor",
      description: "Delete a specific Factor (DELETE /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
      operationId: "DeleteFactor",
      inputSchema: factorInstanceSchema,
      execute: (input) => client.deleteFactor(input),
    }),
    defineTool({
      name: "fetch_factor",
      description: "Fetch a specific Factor (GET /v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
      operationId: "FetchFactor",
      inputSchema: factorInstanceSchema,
      execute: (input) => client.fetchFactor(input),
    }),
    defineTool({
      name: "update_factor",
      description: "Update, and optionally verify, a specific Factor (POST .../Factors/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Entities/{Identity}/Factors/{Sid}",
      operationId: "UpdateFactor",
      inputSchema: factorUpdateSchema,
      execute: (input) => client.updateFactor(input),
    }),
    defineTool({
      name: "list_messaging_configuration",
      description: "Retrieve all Messaging Configurations for a Service (GET /v2/Services/{ServiceSid}/MessagingConfigurations).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/MessagingConfigurations",
      operationId: "ListMessagingConfiguration",
      inputSchema: messagingConfigListSchema,
      execute: (input) => client.listMessagingConfiguration(input),
    }),
    defineTool({
      name: "create_messaging_configuration",
      description: "Create a new MessagingConfiguration for a service (POST /v2/Services/{ServiceSid}/MessagingConfigurations).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/MessagingConfigurations",
      operationId: "CreateMessagingConfiguration",
      inputSchema: messagingConfigCreateSchema,
      execute: (input) => client.createMessagingConfiguration(input),
    }),
    defineTool({
      name: "delete_messaging_configuration",
      description: "Delete a specific MessagingConfiguration (DELETE .../MessagingConfigurations/{Country}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
      operationId: "DeleteMessagingConfiguration",
      inputSchema: messagingConfigInstanceSchema,
      execute: (input) => client.deleteMessagingConfiguration(input),
    }),
    defineTool({
      name: "fetch_messaging_configuration",
      description: "Fetch a specific MessagingConfiguration (GET .../MessagingConfigurations/{Country}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
      operationId: "FetchMessagingConfiguration",
      inputSchema: messagingConfigInstanceSchema,
      execute: (input) => client.fetchMessagingConfiguration(input),
    }),
    defineTool({
      name: "update_messaging_configuration",
      description: "Update a specific MessagingConfiguration (POST .../MessagingConfigurations/{Country}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/MessagingConfigurations/{Country}",
      operationId: "UpdateMessagingConfiguration",
      inputSchema: messagingConfigUpdateSchema,
      execute: (input) => client.updateMessagingConfiguration(input),
    }),
    defineTool({
      name: "list_rate_limit",
      description: "Retrieve all Rate Limits for a service (GET /v2/Services/{ServiceSid}/RateLimits).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/RateLimits",
      operationId: "ListRateLimit",
      inputSchema: rateLimitListSchema,
      execute: (input) => client.listRateLimit(input),
    }),
    defineTool({
      name: "create_rate_limit",
      description: "Create a new Rate Limit for a Service (POST /v2/Services/{ServiceSid}/RateLimits).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/RateLimits",
      operationId: "CreateRateLimit",
      inputSchema: rateLimitCreateSchema,
      execute: (input) => client.createRateLimit(input),
    }),
    defineTool({
      name: "delete_rate_limit",
      description: "Delete a specific Rate Limit (DELETE /v2/Services/{ServiceSid}/RateLimits/{Sid}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}",
      operationId: "DeleteRateLimit",
      inputSchema: rateLimitInstanceSchema,
      execute: (input) => client.deleteRateLimit(input),
    }),
    defineTool({
      name: "fetch_rate_limit",
      description: "Fetch a specific Rate Limit (GET /v2/Services/{ServiceSid}/RateLimits/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}",
      operationId: "FetchRateLimit",
      inputSchema: rateLimitInstanceSchema,
      execute: (input) => client.fetchRateLimit(input),
    }),
    defineTool({
      name: "update_rate_limit",
      description: "Update a specific Rate Limit (POST /v2/Services/{ServiceSid}/RateLimits/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/RateLimits/{Sid}",
      operationId: "UpdateRateLimit",
      inputSchema: rateLimitUpdateSchema,
      execute: (input) => client.updateRateLimit(input),
    }),
    defineTool({
      name: "list_bucket",
      description: "Retrieve all Buckets for a Rate Limit (GET /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets",
      operationId: "ListBucket",
      inputSchema: bucketListSchema,
      execute: (input) => client.listBucket(input),
    }),
    defineTool({
      name: "create_bucket",
      description: "Create a new Bucket for a Rate Limit (POST /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets",
      operationId: "CreateBucket",
      inputSchema: bucketCreateSchema,
      execute: (input) => client.createBucket(input),
    }),
    defineTool({
      name: "delete_bucket",
      description: "Delete a specific Bucket (DELETE /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
      operationId: "DeleteBucket",
      inputSchema: bucketInstanceSchema,
      execute: (input) => client.deleteBucket(input),
    }),
    defineTool({
      name: "fetch_bucket",
      description: "Fetch a specific Bucket (GET /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
      operationId: "FetchBucket",
      inputSchema: bucketInstanceSchema,
      execute: (input) => client.fetchBucket(input),
    }),
    defineTool({
      name: "update_bucket",
      description: "Update a specific Bucket (POST /v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/RateLimits/{RateLimitSid}/Buckets/{Sid}",
      operationId: "UpdateBucket",
      inputSchema: bucketUpdateSchema,
      execute: (input) => client.updateBucket(input),
    }),
    defineTool({
      name: "create_verification_check",
      description: "Challenge a specific Verification Check (POST /v2/Services/{ServiceSid}/VerificationCheck).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/VerificationCheck",
      operationId: "CreateVerificationCheck",
      inputSchema: verificationCheckCreateSchema,
      execute: (input) => client.createVerificationCheck(input),
    }),
    defineTool({
      name: "create_verification",
      description: "Create a new Verification using a Service (POST /v2/Services/{ServiceSid}/Verifications).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Verifications",
      operationId: "CreateVerification",
      inputSchema: verificationCreateSchema,
      execute: (input) => client.createVerification(input),
    }),
    defineTool({
      name: "fetch_verification",
      description: "Fetch a specific Verification (GET /v2/Services/{ServiceSid}/Verifications/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Verifications/{Sid}",
      operationId: "FetchVerification",
      inputSchema: verificationInstanceSchema,
      execute: (input) => client.fetchVerification(input),
    }),
    defineTool({
      name: "update_verification",
      description: "Update a Verification status (POST /v2/Services/{ServiceSid}/Verifications/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Verifications/{Sid}",
      operationId: "UpdateVerification",
      inputSchema: verificationUpdateSchema,
      execute: (input) => client.updateVerification(input),
    }),
    defineTool({
      name: "list_webhook",
      description: "Retrieve all Webhooks for a Service (GET /v2/Services/{ServiceSid}/Webhooks).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Webhooks",
      operationId: "ListWebhook",
      inputSchema: webhookListSchema,
      execute: (input) => client.listWebhook(input),
    }),
    defineTool({
      name: "create_webhook",
      description: "Create a new Webhook for the Service (POST /v2/Services/{ServiceSid}/Webhooks).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Webhooks",
      operationId: "CreateWebhook",
      inputSchema: webhookCreateSchema,
      execute: (input) => client.createWebhook(input),
    }),
    defineTool({
      name: "delete_webhook",
      description: "Delete a specific Webhook (DELETE /v2/Services/{ServiceSid}/Webhooks/{Sid}).",
      method: "DELETE",
      path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}",
      operationId: "DeleteWebhook",
      inputSchema: webhookInstanceSchema,
      execute: (input) => client.deleteWebhook(input),
    }),
    defineTool({
      name: "fetch_webhook",
      description: "Fetch a specific Webhook (GET /v2/Services/{ServiceSid}/Webhooks/{Sid}).",
      method: "GET",
      path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}",
      operationId: "FetchWebhook",
      inputSchema: webhookInstanceSchema,
      execute: (input) => client.fetchWebhook(input),
    }),
    defineTool({
      name: "update_webhook",
      description: "Update a specific Webhook (POST /v2/Services/{ServiceSid}/Webhooks/{Sid}).",
      method: "POST",
      path: "/v2/Services/{ServiceSid}/Webhooks/{Sid}",
      operationId: "UpdateWebhook",
      inputSchema: webhookUpdateSchema,
      execute: (input) => client.updateWebhook(input),
    }),
    defineTool({
      name: "list_verification_template",
      description: "List all the available verification templates for the Account (GET /v2/Templates).",
      method: "GET",
      path: "/v2/Templates",
      operationId: "ListVerificationTemplate",
      inputSchema: templateListSchema,
      execute: (input) => client.listVerificationTemplate(input),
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
