/**
 * Per-operation MCP metadata: the optional query fields and the request body
 * schema of every row of the endpoint table. Rows without an entry take only
 * their path parameters.
 */
import { z } from "zod";
import { toSafeJson } from "./hardening";

/** Maximum accepted length of a resource name or identifier. */
export const MAX_NAME_LENGTH = 512;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%252e/i;

/** Non-empty, bounded, single-line name without traversal sequences. */
export function safeNameSchema(label: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `${label} contains a control character` })
    .refine((value) => !value.includes("..") && !ENCODED_TRAVERSAL.test(value), {
      message: `${label} contains a path traversal sequence`,
    });
}

/**
 * Arbitrary JSON bag validated against prototype-pollution, cycle, depth and
 * size attacks before it can reach the SDK.
 */
export const safeRecordSchema = z.unknown().transform((value, ctx): Record<string, unknown> => {
  try {
    const safe = toSafeJson(value);
    if (safe === null || typeof safe !== "object" || Array.isArray(safe)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "expected a JSON object" });
      return {};
    }
    return safe as Record<string, unknown>;
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "unsafe JSON payload",
    });
    return {};
  }
});

export const topSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("The number of items to be included in the result");

export const filterSchema = z
  .string()
  .max(1024)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "filter contains a control character" })
  .optional()
  .describe("The filter to apply on the operation");

const metadataSchema = safeRecordSchema.optional().describe("An open metadata bag");

const resourceFields = {
  id: z.string().max(2048).optional().describe("The resource id"),
  location: z.string().max(256).optional().describe("The resource location"),
  name: z.string().max(MAX_NAME_LENGTH).optional().describe("The resource name"),
  tags: z.record(z.string().max(1024)).optional().describe("The resource tags"),
  type: z.string().max(256).optional().describe("The resource type"),
};

const businessIdentitySchema = z
  .object({
    Qualifier: z.string().max(256).optional().describe("The business identity qualifier"),
    Value: z.string().max(256).optional().describe("The business identity value"),
  })
  .strict();

const integrationAccountBodySchema = z
  .object({
    ...resourceFields,
    properties: z.record(z.never()).optional().describe("The integration account properties"),
    sku: z
      .object({
        name: z
          .enum(["NotSpecified", "Free", "Shared", "Basic", "Standard", "Premium"])
          .optional()
          .describe("The SKU name"),
      })
      .strict()
      .optional(),
  })
  .strict();

const agreementBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        agreementType: z.enum(["NotSpecified", "AS2", "X12", "Edifact"]).optional(),
        content: safeRecordSchema.optional().describe("The agreement content"),
        guestIdentity: businessIdentitySchema.optional(),
        guestPartner: z.string().max(256).optional().describe("The guest partner"),
        hostIdentity: businessIdentitySchema.optional(),
        hostPartner: z.string().max(256).optional().describe("The host partner"),
        metadata: metadataSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        key: z
          .object({
            keyName: z.string().max(256).optional().describe("The private key name in key vault"),
            keyVault: z
              .object({
                id: z.string().max(2048).optional(),
                name: z.string().max(256).optional(),
                type: z.string().max(256).optional(),
              })
              .strict()
              .optional(),
            keyVersion: z.string().max(256).optional().describe("The private key version in key vault"),
          })
          .strict()
          .optional(),
        metadata: metadataSchema,
        publicCertificate: z.string().max(65536).optional().describe("The public certificate"),
      })
      .strict()
      .optional(),
  })
  .strict();

const mapBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: metadataSchema,
        contentType: z.string().max(256).optional().describe("The content type"),
        mapType: z.enum(["NotSpecified", "Xslt"]).optional(),
        metadata: metadataSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const partnerBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: z
          .object({
            b2b: z
              .object({
                businessIdentities: z.array(businessIdentitySchema).max(256).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        metadata: metadataSchema,
        partnerType: z.enum(["NotSpecified", "B2B"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const schemaBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        content: metadataSchema,
        contentType: z.string().max(256).optional().describe("The content type"),
        metadata: metadataSchema,
        schemaType: z.enum(["NotSpecified", "Xml"]).optional(),
        targetNamespace: z.string().max(2048).optional().describe("The target namespace"),
      })
      .strict()
      .optional(),
  })
  .strict();

const listCallbackUrlBodySchema = z
  .object({
    NotAfter: z.string().max(128).optional().describe("The expiry time"),
  })
  .strict();

/** Optional query field: `[input field, query key, schema]`. */
export type QueryField = readonly [field: string, key: string, schema: z.ZodTypeAny];

/** Extras of one operation: its query fields and its body schema. */
export interface Meta {
  readonly query?: readonly QueryField[];
  readonly body?: z.ZodTypeAny;
}

const TOP: QueryField = ["top", "$top", topSchema];
const FILTER: QueryField = ["filter", "$filter", filterSchema];

/** Metadata of every operation that takes more than its path parameters. */
export const META: Readonly<Record<string, Meta>> = {
  IntegrationAccounts_ListBySubscription: { query: [TOP] },
  IntegrationAccounts_ListByResourceGroup: { query: [TOP] },
  IntegrationAccounts_Update: { body: integrationAccountBodySchema },
  IntegrationAccounts_CreateOrUpdate: { body: integrationAccountBodySchema },
  IntegrationAccounts_ListCallbackUrl: { body: listCallbackUrlBodySchema },
  IntegrationAccountAgreements_List: { query: [TOP, FILTER] },
  IntegrationAccountAgreements_CreateOrUpdate: { body: agreementBodySchema },
  IntegrationAccountCertificates_List: { query: [TOP] },
  IntegrationAccountCertificates_CreateOrUpdate: { body: certificateBodySchema },
  IntegrationAccountMaps_List: { query: [TOP, FILTER] },
  IntegrationAccountMaps_CreateOrUpdate: { body: mapBodySchema },
  IntegrationAccountPartners_List: { query: [TOP, FILTER] },
  IntegrationAccountPartners_CreateOrUpdate: { body: partnerBodySchema },
  IntegrationAccountSchemas_List: { query: [TOP, FILTER] },
  IntegrationAccountSchemas_CreateOrUpdate: { body: schemaBodySchema },
};
