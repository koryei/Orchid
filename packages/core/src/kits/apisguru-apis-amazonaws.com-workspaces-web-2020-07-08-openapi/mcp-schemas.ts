import { z } from "zod";

/** Maximum serialized size of a tool input (bytes of JSON text). */
export const MAX_INPUT_CHARS = 262_144;
/** Maximum nesting depth accepted for a tool input. */
export const MAX_INPUT_DEPTH = 12;
/** Maximum length of a tool error message returned to the caller. */
export const MAX_ERROR_CHARS = 400;

/** Keys that could rewrite an object prototype. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Control characters rejected in ARNs and map keys. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .refine((value) => !CONTROL_CHARS.test(value), "ARN must not contain control characters")
  .refine(
    (value) => !value.includes("..") && !value.includes("\\"),
    "ARN must not contain traversal sequences"
  )
  .describe("The Amazon Resource Name (ARN) of the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("The maximum number of results to be included in the next page");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("The pagination token used to retrieve the next page of results");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(512)
  .optional()
  .describe("Idempotency token for the request");

const enabledSchema = z
  .enum(["Disabled", "Enabled"])
  .describe("Specifies whether the user capability is enabled");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key of the tag"),
    Value: z.string().min(1).max(256).describe("The value of the tag"),
  })
  .strict();

const tagsSchema = z
  .array(tagSchema)
  .min(0)
  .max(200)
  .optional()
  .describe("The tags to add to the resource");

/** String map that refuses prototype-polluting and oversized keys. */
function safeStringMapSchema(label: string, maxEntries: number, maxValueLength: number) {
  return z.record(z.string().max(maxValueLength)).superRefine((value, ctx) => {
    const keys = Object.keys(value);
    if (keys.length > maxEntries) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} has too many entries` });
    }
    for (const key of keys) {
      if (UNSAFE_KEYS.has(key) || CONTROL_CHARS.test(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} contains an unsafe key` });
      }
    }
  });
}

const stringMapSchema = safeStringMapSchema("additionalEncryptionContext", 50, 1024)
  .optional()
  .describe("A map of string keys to string values");

const identityProviderDetailsSchema = safeStringMapSchema(
  "identityProviderDetails",
  50,
  2048
).describe("The identity provider details keyed by provider configuration name");

const ipRuleSchema = z
  .object({
    ipRange: z
      .string()
      .max(256)
      .describe("A single IP address or an IP address range in CIDR notation"),
    description: z.string().min(1).max(256).optional().describe("The description of the IP rule"),
  })
  .strict();

const ipRulesSchema = z
  .array(ipRuleSchema)
  .min(1)
  .max(100)
  .describe("The IP rules of the settings");

const pagination = {
  maxResults: maxResultsSchema,
  nextToken: nextTokenSchema,
};

const portalOnlySchema = z.object({ portalArn: arnSchema }).strict();
const portalPageSchema = z.object({ portalArn: arnSchema, ...pagination }).strict();

function arnObject<K extends string>(...keys: readonly K[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    shape[key] = arnSchema;
  }
  return z.object(shape).strict();
}

/** Strict input schema of every MCP tool, keyed by tool name. */
export const TOOL_SCHEMAS: ReadonlyMap<string, z.ZodTypeAny> = new Map<string, z.ZodTypeAny>([
  ["associate_browser_settings", arnObject("portalArn", "browserSettingsArn")],
  ["associate_ip_access_settings", arnObject("portalArn", "ipAccessSettingsArn")],
  ["associate_network_settings", arnObject("portalArn", "networkSettingsArn")],
  ["associate_trust_store", arnObject("portalArn", "trustStoreArn")],
  ["associate_user_access_logging_settings", arnObject("portalArn", "userAccessLoggingSettingsArn")],
  ["associate_user_settings", arnObject("portalArn", "userSettingsArn")],
  [
    "create_browser_settings",
    z
      .object({
        browserPolicy: z
          .string()
          .min(2)
          .max(131072)
          .describe("A JSON string containing Chrome Enterprise policies"),
        additionalEncryptionContext: stringMapSchema,
        clientToken: clientTokenSchema,
        customerManagedKey: z.string().min(20).max(2048).optional().describe("The KMS key ARN"),
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_browser_settings", z.object({ ...pagination }).strict()],
  [
    "create_identity_provider",
    z
      .object({
        identityProviderDetails: identityProviderDetailsSchema,
        identityProviderName: z.string().min(1).max(32).describe("The identity provider name"),
        identityProviderType: z
          .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
          .describe("The identity provider type"),
        portalArn: arnSchema,
        clientToken: clientTokenSchema,
      })
      .strict(),
  ],
  [
    "create_ip_access_settings",
    z
      .object({
        ipRules: ipRulesSchema,
        additionalEncryptionContext: stringMapSchema,
        clientToken: clientTokenSchema,
        customerManagedKey: z.string().min(20).max(2048).optional(),
        description: z.string().min(1).max(256).optional(),
        displayName: z.string().min(1).max(64).optional(),
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_ip_access_settings", z.object({ ...pagination }).strict()],
  [
    "create_network_settings",
    z
      .object({
        securityGroupIds: z.array(z.string().min(1).max(128)).min(1).max(5),
        subnetIds: z.array(z.string().min(1).max(32)).min(2).max(3),
        vpcId: z.string().min(1).max(255).describe("The VPC that streaming instances will connect to"),
        clientToken: clientTokenSchema,
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_network_settings", z.object({ ...pagination }).strict()],
  [
    "create_portal",
    z
      .object({
        additionalEncryptionContext: stringMapSchema,
        authenticationType: z
          .enum(["Standard", "IAM_Identity_Center"])
          .optional()
          .describe("The authentication integration points used when signing into the portal"),
        clientToken: clientTokenSchema,
        customerManagedKey: z.string().min(20).max(2048).optional(),
        displayName: z.string().min(1).max(64).optional().describe("The name of the web portal"),
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_portals", z.object({ ...pagination }).strict()],
  [
    "create_trust_store",
    z
      .object({
        certificateList: z
          .array(z.string().min(1).max(8192))
          .min(1)
          .max(20)
          .describe("A list of CA certificates for the trust store"),
        clientToken: clientTokenSchema,
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_trust_stores", z.object({ ...pagination }).strict()],
  [
    "create_user_access_logging_settings",
    z
      .object({
        kinesisStreamArn: z
          .string()
          .min(20)
          .max(2048)
          .describe("The ARN of the Kinesis stream that receives log events"),
        clientToken: clientTokenSchema,
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_user_access_logging_settings", z.object({ ...pagination }).strict()],
  [
    "create_user_settings",
    z
      .object({
        copyAllowed: enabledSchema,
        downloadAllowed: enabledSchema,
        pasteAllowed: enabledSchema,
        printAllowed: enabledSchema,
        uploadAllowed: enabledSchema,
        clientToken: clientTokenSchema,
        disconnectTimeoutInMinutes: z.number().int().min(1).max(600).optional(),
        idleDisconnectTimeoutInMinutes: z.number().int().min(0).max(60).optional(),
        tags: tagsSchema,
      })
      .strict(),
  ],
  ["list_user_settings", z.object({ ...pagination }).strict()],
  ["delete_browser_settings", arnObject("browserSettingsArn")],
  ["get_browser_settings", arnObject("browserSettingsArn")],
  [
    "update_browser_settings",
    z
      .object({
        browserSettingsArn: arnSchema,
        browserPolicy: z.string().min(2).max(131072).optional(),
        clientToken: clientTokenSchema,
      })
      .strict(),
  ],
  ["delete_identity_provider", arnObject("identityProviderArn")],
  ["get_identity_provider", arnObject("identityProviderArn")],
  [
    "update_identity_provider",
    z
      .object({
        identityProviderArn: arnSchema,
        clientToken: clientTokenSchema,
        identityProviderDetails: safeStringMapSchema("identityProviderDetails", 50, 2048).optional(),
        identityProviderName: z.string().min(1).max(32).optional(),
        identityProviderType: z
          .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
          .optional(),
      })
      .strict(),
  ],
  ["delete_ip_access_settings", arnObject("ipAccessSettingsArn")],
  ["get_ip_access_settings", arnObject("ipAccessSettingsArn")],
  [
    "update_ip_access_settings",
    z
      .object({
        ipAccessSettingsArn: arnSchema,
        clientToken: clientTokenSchema,
        description: z.string().min(1).max(256).optional(),
        displayName: z.string().min(1).max(64).optional(),
        ipRules: z.array(ipRuleSchema).min(1).max(100).optional(),
      })
      .strict(),
  ],
  ["delete_network_settings", arnObject("networkSettingsArn")],
  ["get_network_settings", arnObject("networkSettingsArn")],
  [
    "update_network_settings",
    z
      .object({
        networkSettingsArn: arnSchema,
        clientToken: clientTokenSchema,
        securityGroupIds: z.array(z.string().min(1).max(128)).min(1).max(5).optional(),
        subnetIds: z.array(z.string().min(1).max(32)).min(2).max(3).optional(),
        vpcId: z.string().min(1).max(255).optional(),
      })
      .strict(),
  ],
  ["delete_portal", portalOnlySchema],
  ["get_portal", portalOnlySchema],
  [
    "update_portal",
    z
      .object({
        portalArn: arnSchema,
        authenticationType: z.enum(["Standard", "IAM_Identity_Center"]).optional(),
        displayName: z.string().min(1).max(64).optional(),
      })
      .strict(),
  ],
  ["delete_trust_store", arnObject("trustStoreArn")],
  ["get_trust_store", arnObject("trustStoreArn")],
  [
    "update_trust_store",
    z
      .object({
        trustStoreArn: arnSchema,
        certificatesToAdd: z.array(z.string().min(1).max(8192)).max(20).optional(),
        certificatesToDelete: z.array(z.string().min(64).max(64)).max(20).optional(),
        clientToken: clientTokenSchema,
      })
      .strict(),
  ],
  ["delete_user_access_logging_settings", arnObject("userAccessLoggingSettingsArn")],
  ["get_user_access_logging_settings", arnObject("userAccessLoggingSettingsArn")],
  [
    "update_user_access_logging_settings",
    z
      .object({
        userAccessLoggingSettingsArn: arnSchema,
        clientToken: clientTokenSchema,
        kinesisStreamArn: z.string().min(20).max(2048).optional(),
      })
      .strict(),
  ],
  ["delete_user_settings", arnObject("userSettingsArn")],
  ["get_user_settings", arnObject("userSettingsArn")],
  [
    "update_user_settings",
    z
      .object({
        userSettingsArn: arnSchema,
        clientToken: clientTokenSchema,
        copyAllowed: enabledSchema.optional(),
        disconnectTimeoutInMinutes: z.number().int().min(1).max(600).optional(),
        downloadAllowed: enabledSchema.optional(),
        idleDisconnectTimeoutInMinutes: z.number().int().min(0).max(60).optional(),
        pasteAllowed: enabledSchema.optional(),
        printAllowed: enabledSchema.optional(),
        uploadAllowed: enabledSchema.optional(),
      })
      .strict(),
  ],
  ["disassociate_browser_settings", portalOnlySchema],
  ["disassociate_ip_access_settings", portalOnlySchema],
  ["disassociate_network_settings", portalOnlySchema],
  ["disassociate_trust_store", portalOnlySchema],
  ["disassociate_user_access_logging_settings", portalOnlySchema],
  ["disassociate_user_settings", portalOnlySchema],
  ["get_portal_service_provider_metadata", portalOnlySchema],
  [
    "get_trust_store_certificate",
    z
      .object({
        trustStoreArn: arnSchema,
        thumbprint: z
          .string()
          .min(64)
          .max(64)
          .describe("The thumbprint of the trust store certificate"),
      })
      .strict(),
  ],
  ["list_identity_providers", portalPageSchema],
  ["list_tags_for_resource", arnObject("resourceArn")],
  [
    "tag_resource",
    z
      .object({
        resourceArn: arnSchema,
        tags: z.array(tagSchema).min(0).max(200).describe("The tags of the resource"),
        clientToken: clientTokenSchema,
      })
      .strict(),
  ],
  ["list_trust_store_certificates", z.object({ trustStoreArn: arnSchema, ...pagination }).strict()],
  [
    "untag_resource",
    z
      .object({
        resourceArn: arnSchema,
        tagKeys: z
          .array(z.string().min(1).max(128))
          .min(0)
          .max(200)
          .describe("The list of tag keys to remove from the resource"),
      })
      .strict(),
  ],
]);
