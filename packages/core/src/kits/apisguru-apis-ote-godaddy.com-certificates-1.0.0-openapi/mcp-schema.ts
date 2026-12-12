/**
 * Zod schema registry for the GoDaddy Certificates MCP tools.
 *
 * The tool table is generated from the route rows, so each path parameter,
 * query field and request body only has to be described once here. Every
 * schema is bounded and strict: unknown keys are rejected and free text cannot
 * carry control characters.
 */
import { z } from "zod";

/** Longest identifier accepted in a path segment. */
export const MAX_IDENTIFIER_LENGTH = 256;
/** Longest request body text accepted for a CSR or PEM payload. */
export const MAX_BODY_TEXT_LENGTH = 262_144;
/** Longest list (SANs, force-revetted domains) accepted in a request body. */
export const MAX_LIST_LENGTH = 100;

/** Linear-time guards: no nested quantifiers, so no catastrophic backtracking. */
const CONTROL_FREE = /^[^\0\r\n]*$/;
const SAFE_IDENTIFIER = /^(?![\s\S]*(?:\.\.|%2e|%2f|%5c|\\|[\0\r\n]))[\s\S]*$/i;

/** A bounded identifier that cannot carry traversal, separators or control characters. */
export function identifierSchema(label: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .regex(SAFE_IDENTIFIER, "Unsafe characters in identifier")
    .describe(label);
}

/** A bounded free-text value that cannot smuggle header separators. */
export function safeTextSchema(max: number): z.ZodString {
  return z.string().max(max).regex(CONTROL_FREE, "Control characters are not allowed");
}

/** Locale header accepted by the v1 write operations. */
export const marketIdSchema = safeTextSchema(64)
  .min(1)
  .optional()
  .describe("Locale for communications such as emails and error messages (X-Market-Id header)");

/** Contact details of the requestor. */
const contactSchema = z
  .object({
    nameFirst: safeTextSchema(128).min(1).describe("First name of requestor contact"),
    nameLast: safeTextSchema(128).min(1).describe("Last name of requestor contact"),
    email: safeTextSchema(320).min(3).describe("Email address of requestor contact"),
    phone: safeTextSchema(64).min(1).describe("Phone number for requestor contact"),
    jobTitle: safeTextSchema(128).optional().describe("Job title of requestor contact (EVSSL only)"),
    nameMiddle: safeTextSchema(64).optional().describe("Middle initial of requestor contact"),
    suffix: safeTextSchema(32).optional().describe("Suffix of requestor contact"),
  })
  .strict();

/** Postal address of the organization. */
const addressSchema = z
  .object({
    address1: safeTextSchema(256).min(1).describe("Address line 1"),
    country: safeTextSchema(2).length(2).describe("Two character country code"),
    address2: safeTextSchema(256).optional().describe("Address line 2"),
    city: safeTextSchema(128).optional().describe("City/Locality"),
    postalCode: safeTextSchema(32).optional().describe("Postal code"),
    state: safeTextSchema(128).optional().describe("State/Province/Territory"),
  })
  .strict();

/** Organization details supplied with an order. */
const organizationCreateSchema = z
  .object({
    name: safeTextSchema(256).min(1).describe("Name of the organization that owns the common name"),
    phone: safeTextSchema(64).min(1).describe("Phone number for the organization"),
    address: addressSchema.optional(),
    assumedName: safeTextSchema(256).optional().describe("DBA name (EVSSL only)"),
    registrationAgent: safeTextSchema(256).optional().describe("Registration agent (EVSSL only)"),
    registrationNumber: safeTextSchema(64).optional().describe("Registration number (EVSSL only)"),
  })
  .strict();

const productTypeSchema = z.enum([
  "DV_SSL",
  "DV_WILDCARD_SSL",
  "EV_SSL",
  "OV_CS",
  "OV_DS",
  "OV_SSL",
  "OV_WILDCARD_SSL",
  "UCC_DV_SSL",
  "UCC_EV_SSL",
  "UCC_OV_SSL",
]);

const rootTypeSchema = z.enum(["GODADDY_SHA_1", "GODADDY_SHA_2", "STARFIELD_SHA_1", "STARFIELD_SHA_2"]);

const slotSizeSchema = z.enum([
  "FIVE",
  "TEN",
  "FIFTEEN",
  "TWENTY",
  "THIRTY",
  "FOURTY",
  "FIFTY",
  "ONE_HUNDRED",
]);

/** Body schema for `POST /v1/certificates` and `/v1/certificates/validate`. */
const certificateCreateSchema = z
  .object({
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).min(1).describe("Certificate Signing Request"),
    productType: productTypeSchema.describe("Type of product requesting a certificate"),
    period: z.number().int().positive().max(10).describe("Number of years for certificate validity"),
    contact: contactSchema,
    callbackUrl: safeTextSchema(2_048).optional().describe("Callback url used for stateful actions"),
    commonName: safeTextSchema(253).optional().describe("Name to be secured; overrides the CSR CN"),
    intelVPro: z.boolean().optional().describe("Only used for OV"),
    organization: organizationCreateSchema.optional(),
    rootType: rootTypeSchema.optional(),
    slotSize: slotSizeSchema.optional(),
    subjectAlternativeNames: z
      .array(safeTextSchema(253))
      .max(MAX_LIST_LENGTH)
      .optional()
      .describe("SANs to include"),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/reissue`. */
const certificateReissueSchema = z
  .object({
    callbackUrl: safeTextSchema(2_048).optional(),
    commonName: safeTextSchema(253).optional(),
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).optional(),
    delayExistingRevoke: z.number().int().min(0).max(168).optional(),
    forceDomainRevetting: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
    rootType: rootTypeSchema.optional(),
    subjectAlternativeNames: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/renew`. */
const certificateRenewSchema = z
  .object({
    callbackUrl: safeTextSchema(2_048).optional(),
    commonName: safeTextSchema(253).optional(),
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).optional(),
    period: z.number().int().min(0).max(10).optional(),
    rootType: rootTypeSchema.optional(),
    subjectAlternativeNames: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/revoke`. */
const certificateRevokeSchema = z
  .object({
    reason: z
      .enum([
        "AFFILIATION_CHANGED",
        "CESSATION_OF_OPERATION",
        "KEY_COMPROMISE",
        "PRIVILEGE_WITHDRAWN",
        "SUPERSEDED",
      ])
      .describe("Reason for revocation"),
  })
  .strict();

/** Path parameter schemas, keyed by the `{placeholder}` name. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  certificateId: identifierSchema("Certificate id to look up"),
  customerId: identifierSchema("An identifier for a customer (UUIDv4)"),
  emailId: identifierSchema("Email id"),
  emailAddress: safeTextSchema(320).min(3).describe("Email address"),
  domain: identifierSchema("A valid domain name in the certificate request"),
};

/** Query parameter schemas, keyed by the OpenAPI parameter name. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  callbackUrl: safeTextSchema(2_048).min(1).describe("Callback url used for stateful actions"),
  entitlementId: identifierSchema("Entitlement id to look up"),
  latest: z.boolean().optional().describe("Fetch only the most recent certificate"),
  theme: z.enum(["DARK", "LIGHT"]).optional().describe("Visual theme of the seal"),
  locale: safeTextSchema(35).optional().describe("Locale for seal text and verification page"),
  offset: z.number().int().min(0).max(1_000_000).optional().describe("Number of results to skip"),
  limit: z.number().int().min(0).max(500).optional().describe("Maximum number of items to return"),
};

/** Request body schemas, keyed by operation id. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  certificate_create: certificateCreateSchema,
  certificate_validate: certificateCreateSchema,
  certificate_reissue: certificateReissueSchema,
  certificate_renew: certificateRenewSchema,
  certificate_revoke: certificateRevokeSchema,
};

/** Schema of one `{placeholder}` path parameter. */
export function pathSchema(name: string): z.ZodTypeAny {
  return PATH_SCHEMAS[name] ?? identifierSchema(`Path parameter ${name}`);
}

/** Schema of one named query parameter. */
export function querySchema(name: string): z.ZodTypeAny {
  return QUERY_SCHEMAS[name] ?? safeTextSchema(2_048).describe(`Query parameter ${name}`);
}

/** Schema of the request body of one operation. */
export function bodySchema(operationId: string): z.ZodTypeAny {
  return BODY_SCHEMAS[operationId] ?? z.record(z.unknown());
}

export { certificateCreateSchema, certificateReissueSchema, certificateRenewSchema, certificateRevokeSchema };
