/**
 * Zod schemas of the Network Security MCP tools. Every schema is strict and
 * bounded, so a hostile payload cannot exhaust the server.
 */

import { z } from "zod";

/** Bounds enforced by every MCP schema so a hostile payload cannot exhaust the server. */
export const MCP_LIMITS = {
  nameLength: 512,
  shortNameLength: 256,
  textLength: 4_096,
  descriptionLength: 2_048,
  tokenLength: 4_096,
  arrayItems: 256,
  itemLength: 1_024,
  labelEntries: 64,
  labelKeyLength: 63,
  labelValueLength: 63,
  permissions: 128,
  policyBindings: 64,
  policyMembers: 256,
} as const;

const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[/\\])\.\.(?:[/\\]|$)|%2e|%2f|%5c|%00/i;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reject control characters and line breaks before a value can reach a header. */
export function noLineBreaks(value: string): boolean {
  return !CONTROL_CHARS.test(value) && !value.includes("\r") && !value.includes("\n");
}

/** Names must be traversal-free and free of control characters. */
export function safeName(value: string): boolean {
  return noLineBreaks(value) && !TRAVERSAL.test(value);
}

const boundedName = z
  .string()
  .min(1)
  .max(MCP_LIMITS.nameLength)
  .refine(safeName, "Name must not contain control characters or path traversal sequences");

const boundedText = (max: number): z.ZodType<string> =>
  z
    .string()
    .max(max)
    .refine(noLineBreaks, "Value must not contain control characters or line breaks");

const boundedItem = z
  .string()
  .min(1)
  .max(MCP_LIMITS.itemLength)
  .refine(noLineBreaks, "Item must not contain control characters or line breaks");

const boundedItems = z.array(boundedItem).max(MCP_LIMITS.arrayItems);

const labelsSchema = z
  .record(
    z
      .string()
      .min(1)
      .max(MCP_LIMITS.labelKeyLength)
      .refine((key) => !FORBIDDEN_KEYS.has(key), "Unsafe label key"),
    z
      .string()
      .max(MCP_LIMITS.labelValueLength)
      .refine(noLineBreaks, "Label value must not contain control characters or line breaks")
  )
  .refine((labels) => Object.keys(labels).length <= MCP_LIMITS.labelEntries, "Too many labels");

export const resourceName = boundedName.describe("Resource name, e.g. projects/p/locations/global/addressGroups/group");
export const parentName = boundedName.describe("Parent resource, e.g. projects/p/locations/global");
const pageSize = z.number().int().positive().max(1_000).optional().describe("Maximum results per page");
const pageToken = boundedText(MCP_LIMITS.tokenLength).optional().describe("Continuation token from a previous response");
const filterParam = boundedText(MCP_LIMITS.textLength).optional().describe("Filter expression in AIP-160 syntax");
const orderByParam = boundedText(MCP_LIMITS.shortNameLength).optional().describe("Sort order of the results");
const requestIdParam = boundedText(MCP_LIMITS.shortNameLength).optional().describe("Idempotent request identifier (UUID)");
const labelsParam = labelsSchema.optional().describe("Label tags as key/value pairs");
const shortIdParam = z
  .string()
  .min(1)
  .max(MCP_LIMITS.shortNameLength)
  .refine(safeName, "Identifier must not contain control characters or path traversal sequences")
  .optional();
const updateMaskParam = boundedText(MCP_LIMITS.textLength).optional().describe("Fields to overwrite on the resource");

/** Pagination fields of every `list` operation. */
export const pageSchema = { pageSize, pageToken };

/** Pagination plus filtering fields of collection listings. */
export const listSchema = { pageSize, pageToken, filter: filterParam, orderBy: orderByParam };

/** Short resource id accepted by `create` operations. */
export { shortIdParam, requestIdParam, updateMaskParam };

const itemsRequestSchema = z
  .object({
    items: boundedItems.describe("Items to add to or remove from the group"),
    requestId: requestIdParam,
  })
  .strict();

const cloneItemsSchema = z
  .object({
    sourceAddressGroup: resourceName.describe("Source address group to clone items from"),
    requestId: requestIdParam,
  })
  .strict();

const addressGroupBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the address group"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    capacity: z.number().int().nonnegative().max(1_000_000).optional().describe("Capacity of the address group"),
    items: boundedItems.optional().describe("IP/DNS items held by the group"),
    labels: labelsParam,
    type: z.enum(["TYPE_UNSPECIFIED", "IPV4", "IPV6"]).optional().describe("Address family of the group"),
  })
  .strict();

const urlListBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the URL list"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    values: boundedItems.optional().describe("FQDNs and URLs"),
  })
  .strict();

const cancelOperationSchema = z.object({ requestId: requestIdParam }).strict();

const authorizationPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    action: z.enum(["ACTION_UNSPECIFIED", "ALLOW", "DENY"]).optional().describe("Action on rule match"),
    labels: labelsParam,
  })
  .strict();

const clientTlsPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    sni: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Server Name Indication presented during the handshake"),
    labels: labelsParam,
  })
  .strict();

const firewallEndpointAssociationBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the association"),
    network: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the network being associated"),
    firewallEndpoint: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the firewall endpoint being associated"),
    tlsInspectionPolicy: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the TLS inspection policy"),
    labels: labelsParam,
  })
  .strict();

const firewallEndpointBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the endpoint"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    billingProjectId: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Project billed for endpoint uptime"),
    labels: labelsParam,
  })
  .strict();

const gatewaySecurityPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    tlsInspectionPolicy: boundedText(MCP_LIMITS.nameLength).optional().describe("TLS inspection policy used by rules that enable it"),
  })
  .strict();

const gatewaySecurityPolicyRuleBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the rule"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    priority: z.number().int().nonnegative().max(2_147_483_647).optional().describe("Rule priority, lower is higher precedence"),
    enabled: z.boolean().optional().describe("Whether the rule is enforced"),
    sessionMatcher: boundedText(MCP_LIMITS.textLength).optional().describe("CEL expression matching the session"),
    applicationMatcher: boundedText(MCP_LIMITS.textLength).optional().describe("CEL expression matching L7 criteria"),
    basicProfile: z.enum(["BASIC_PROFILE_UNSPECIFIED", "ALLOW", "DENY"]).optional().describe("Primitive action"),
    tlsInspectionEnabled: z.boolean().optional().describe("Whether TLS inspection applies to matched traffic"),
  })
  .strict();

const securityProfileGroupBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the group"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    threatPreventionProfile: boundedText(MCP_LIMITS.nameLength).optional().describe("Reference to a threat prevention profile"),
    labels: labelsParam,
  })
  .strict();

const securityProfileBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the profile"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    type: z.enum(["PROFILE_TYPE_UNSPECIFIED", "THREAT_PREVENTION"]).optional().describe("Configured profile type"),
    labels: labelsParam,
  })
  .strict();

const serverTlsPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    allowOpen: z.boolean().optional().describe("Whether plaintext connections are allowed"),
    labels: labelsParam,
  })
  .strict();

const tlsInspectionPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    caPool: boundedText(MCP_LIMITS.nameLength).optional().describe("CA pool used to issue interception certificates"),
    trustConfig: boundedText(MCP_LIMITS.nameLength).optional().describe("Trust config used when connecting to the TLS server"),
    excludePublicCaSet: z.boolean().optional().describe("Whether the default public CA set is excluded"),
    minTlsVersion: z
      .enum(["TLS_VERSION_UNSPECIFIED", "TLS_1_0", "TLS_1_1", "TLS_1_2", "TLS_1_3"])
      .optional()
      .describe("Minimum TLS version negotiated"),
    tlsFeatureProfile: z
      .enum(["PROFILE_UNSPECIFIED", "PROFILE_COMPATIBLE", "PROFILE_MODERN", "PROFILE_RESTRICTED", "PROFILE_CUSTOM"])
      .optional()
      .describe("TLS feature profile"),
    customTlsFeatures: z
      .array(boundedText(MCP_LIMITS.shortNameLength))
      .max(64)
      .optional()
      .describe("Custom TLS cipher suites for the CUSTOM profile"),
  })
  .strict();

const iamBindingSchema = z
  .object({
    role: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Role granted by this binding"),
    members: z.array(boundedItem).max(MCP_LIMITS.policyMembers).optional().describe("Principals receiving the role"),
  })
  .strict();

const iamPolicySchema = z
  .object({
    version: z.number().int().nonnegative().max(3).optional().describe("Policy format version"),
    etag: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Optimistic concurrency token"),
    bindings: z.array(iamBindingSchema).max(MCP_LIMITS.policyBindings).optional().describe("Role bindings of the policy"),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    policy: iamPolicySchema.optional().describe("Complete policy to apply"),
    updateMask: boundedText(MCP_LIMITS.textLength).optional().describe("Fields of the policy to modify"),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    permissions: z.array(boundedItem).max(MCP_LIMITS.permissions).describe("Permissions to check"),
  })
  .strict();

/** Body schemas of the write operations, keyed by the name used in the tool table. */
export const BODY_SCHEMAS = {
  items: itemsRequestSchema,
  cloneItems: cloneItemsSchema,
  addressGroup: addressGroupBodySchema,
  urlList: urlListBodySchema,
  cancelOperation: cancelOperationSchema,
  authorizationPolicy: authorizationPolicyBodySchema,
  clientTlsPolicy: clientTlsPolicyBodySchema,
  firewallEndpointAssociation: firewallEndpointAssociationBodySchema,
  firewallEndpoint: firewallEndpointBodySchema,
  gatewaySecurityPolicy: gatewaySecurityPolicyBodySchema,
  gatewaySecurityPolicyRule: gatewaySecurityPolicyRuleBodySchema,
  securityProfileGroup: securityProfileGroupBodySchema,
  securityProfile: securityProfileBodySchema,
  serverTlsPolicy: serverTlsPolicyBodySchema,
  tlsInspectionPolicy: tlsInspectionPolicyBodySchema,
  setIamPolicy: setIamPolicySchema,
  testIamPermissions: testIamPermissionsSchema,
} as const;
