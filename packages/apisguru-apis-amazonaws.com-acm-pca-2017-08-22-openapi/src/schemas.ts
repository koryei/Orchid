/**
 * Strict Zod schemas for the MCP tool surface.
 *
 * Every schema is bounded in length, depth and width so a hostile payload is
 * rejected during validation rather than reaching the network, and path-like
 * values refuse traversal segments, encoded separators and CRLF.
 */
import { z } from "zod";
import { inspectJson } from "./safety";

const TRAVERSAL = /(?:^|[/\\])\.\.?(?:[/\\]|$)|%2e|%2f|%5c|%00|[\0\r\n]/i;

/** Free-form JSON document with bounded depth, width and string length. */
export const boundedJson: z.ZodType<unknown> = z.unknown().superRefine((value, ctx) => {
  const problem = inspectJson(value, { maxDepth: 8, maxEntries: 256, maxStringLength: 8192 });
  if (problem !== null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  }
});

export const arnSchema = z
  .string()
  .min(5)
  .max(200)
  .regex(/^arn:[\w+=/,.@-]+:[\w+=/,.@-]+:[\w+=/,.@-]*:[0-9]*:[\w+=,.@-]+(\/[\w+=,.@-]+)*$/)
  .refine((value) => !TRAVERSAL.test(value), "ARN must not contain traversal or control characters")
  .describe(
    "Amazon Resource Name, e.g. arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012."
  );

export const accountIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .min(12)
  .max(12)
  .describe("Twelve digit AWS account identifier.");

export const nextTokenSchema = z
  .string()
  .min(1)
  .max(500)
  .refine((value) => !TRAVERSAL.test(value), "Pagination token must not contain control characters")
  .describe("Opaque pagination token returned by a previous call.");

export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return on one page.");

export const auditReportIdSchema = z
  .string()
  .min(36)
  .max(36)
  .regex(/^[a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12}$/)
  .describe("Audit report identifier returned by CreateCertificateAuthorityAuditReport.");

export const s3BucketNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/)
  .refine((value) => !value.includes(".."), "Bucket name must not contain dot segments")
  .describe("Name of the S3 bucket that will contain the audit report.");

export const pemSchema = z
  .string()
  .min(1)
  .max(32768)
  .describe("Base64 PEM-encoded certificate, certificate chain or certificate signing request.");

export const policySchema = z
  .string()
  .min(1)
  .max(20480)
  .describe("JSON-formatted IAM resource-based policy document.");

export const idempotencyTokenSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[A-Za-z0-9-]+$/)
  .describe("Idempotency token that deduplicates repeated calls.");

export const principalSchema = z
  .string()
  .max(128)
  .regex(/^[^*]+$/)
  .describe("Service principal that receives the permission, e.g. acm.amazonaws.com.");

export const certificateSerialSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[0-9A-Fa-f]+$/)
  .describe("Hex-encoded serial number of the certificate to revoke.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag key.");

const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag value.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema.optional() })
  .describe("A key-value label attached to a private CA.");

export const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags applied to a private CA.");

export const validitySchema = z
  .object({
    Value: z.number().int().min(1).describe("A long integer interpreted according to Type."),
    Type: z
      .enum(["END_DATE", "ABSOLUTE", "DAYS", "MONTHS", "YEARS"])
      .describe("How Value is interpreted: absolute time, end date, or a relative span."),
  })
  .describe("Validity window of a certificate.");

export const asn1SubjectSchema = z
  .object({
    Country: z.string().length(2).optional(),
    Organization: z.string().max(64).optional(),
    OrganizationalUnit: z.string().max(64).optional(),
    DistinguishedNameQualifier: z.string().max(64).optional(),
    State: z.string().max(128).optional(),
    CommonName: z.string().max(64).optional(),
    SerialNumber: z.string().max(64).optional(),
    Locality: z.string().max(128).optional(),
    Title: z.string().max(64).optional(),
    Surname: z.string().max(40).optional(),
    GivenName: z.string().max(16).optional(),
    Initials: z.string().max(5).optional(),
    Pseudonym: z.string().max(128).optional(),
    GenerationQualifier: z.string().max(3).optional(),
    CustomAttributes: z
      .array(z.object({ ObjectIdentifier: z.string().max(64), Value: z.string().min(1).max(256) }))
      .min(1)
      .max(30)
      .optional(),
  })
  .describe("X.500 distinguished name information for the certificate subject.");

const keyUsageSchema = z
  .object({
    DigitalSignature: z.boolean().optional(),
    NonRepudiation: z.boolean().optional(),
    KeyEncipherment: z.boolean().optional(),
    DataEncipherment: z.boolean().optional(),
    KeyAgreement: z.boolean().optional(),
    KeyCertSign: z.boolean().optional(),
    CRLSign: z.boolean().optional(),
    EncipherOnly: z.boolean().optional(),
    DecipherOnly: z.boolean().optional(),
  })
  .describe("Purposes for which the certificate key can be used.");

const cnameSchema = z
  .string()
  .max(253)
  .regex(/^[-a-zA-Z0-9;/?:@&=+$,%_.!~*()']*$/)
  .describe("Canonical name without a protocol prefix, e.g. crl.example.com.");

const crlConfigurationSchema = z
  .object({
    Enabled: z.boolean().describe("Whether the CRL is enabled."),
    ExpirationInDays: z.number().int().min(1).max(5000).optional(),
    CustomCname: cnameSchema.optional(),
    S3BucketName: z.string().min(3).max(255).optional(),
    S3ObjectAcl: z.enum(["PUBLIC_READ", "BUCKET_OWNER_FULL_CONTROL"]).optional(),
  })
  .describe("Configuration of the certificate revocation list.");

const ocspConfigurationSchema = z
  .object({
    Enabled: z.boolean().describe("Whether OCSP validation is enabled."),
    OcspCustomCname: cnameSchema.optional(),
  })
  .describe("Configuration of Online Certificate Status Protocol support.");

export const revocationConfigurationSchema = z
  .object({
    CrlConfiguration: crlConfigurationSchema.optional(),
    OcspConfiguration: ocspConfigurationSchema.optional(),
  })
  .describe("Certificate revocation settings of a private CA.");

const csrExtensionsSchema = z
  .object({
    KeyUsage: keyUsageSchema.optional(),
    SubjectInformationAccess: z
      .array(
        z.object({
          AccessMethod: z.object({
            CustomObjectIdentifier: z.string().max(64).optional(),
            AccessMethodType: z
              .enum(["CA_REPOSITORY", "RESOURCE_PKI_MANIFEST", "RESOURCE_PKI_NOTIFY"])
              .optional(),
          }),
          AccessLocation: boundedJson.describe("Location of the access information."),
        })
      )
      .max(10)
      .optional(),
  })
  .describe("Certificate extensions to add to the certificate signing request.");

export const certificateAuthorityConfigurationSchema = z
  .object({
    KeyAlgorithm: z.enum(["RSA_2048", "RSA_4096", "EC_prime256v1", "EC_secp384r1"]),
    SigningAlgorithm: z.enum([
      "SHA256WITHECDSA",
      "SHA384WITHECDSA",
      "SHA512WITHECDSA",
      "SHA256WITHRSA",
      "SHA384WITHRSA",
      "SHA512WITHRSA",
    ]),
    Subject: asn1SubjectSchema,
    CsrExtensions: csrExtensionsSchema.optional(),
  })
  .describe("Key algorithm, signing algorithm and subject of the private CA.");

export const caStatusSchema = z.enum([
  "CREATING",
  "PENDING_CERTIFICATE",
  "ACTIVE",
  "DELETED",
  "DISABLED",
  "EXPIRED",
  "FAILED",
]);

export const actionListSchema = z
  .array(z.enum(["IssueCertificate", "GetCertificate", "ListPermissions"]))
  .min(1)
  .max(3)
  .describe("Actions the service principal may perform.");

export const revocationReasonSchema = z.enum([
  "UNSPECIFIED",
  "KEY_COMPROMISE",
  "CERTIFICATE_AUTHORITY_COMPROMISE",
  "AFFILIATION_CHANGED",
  "SUPERSEDED",
  "CESSATION_OF_OPERATION",
  "PRIVILEGE_WITHDRAWN",
  "A_A_COMPROMISE",
]);

export const signingAlgorithmSchema = z.enum([
  "SHA256WITHECDSA",
  "SHA384WITHECDSA",
  "SHA512WITHECDSA",
  "SHA256WITHRSA",
  "SHA384WITHRSA",
  "SHA512WITHRSA",
]);

export const apiPassthroughSchema = z
  .object({
    Extensions: boundedJson.optional(),
    Subject: asn1SubjectSchema.optional(),
  })
  .describe("X.509 extension and subject overrides for an issued certificate.");
