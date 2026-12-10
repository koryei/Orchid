/**
 * Semantic MCP server for the AWS Certificate Manager Private Certificate
 * Authority API (2017-08-22).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AcmPcaClient,
  SERVICE_TARGET_PREFIX,
  type AccountId,
  type Arn,
  type CertificateAuthorityConfiguration,
  type CreateCertificateAuthorityAuditReportRequest,
  type CreateCertificateAuthorityRequest,
  type CreatePermissionRequest,
  type DeleteCertificateAuthorityRequest,
  type DeletePermissionRequest,
  type DeletePolicyRequest,
  type DescribeCertificateAuthorityAuditReportRequest,
  type DescribeCertificateAuthorityRequest,
  type GetCertificateAuthorityCertificateRequest,
  type GetCertificateAuthorityCsrRequest,
  type GetCertificateRequest,
  type GetPolicyRequest,
  type ImportCertificateAuthorityCertificateRequest,
  type IssueCertificateRequest,
  type JsonObject,
  type ListCertificateAuthoritiesRequest,
  type ListPermissionsRequest,
  type ListTagsRequest,
  type PutPolicyRequest,
  type RestoreCertificateAuthorityRequest,
  type RevokeCertificateRequest,
  type TagCertificateAuthorityRequest,
  type UntagCertificateAuthorityRequest,
  type UpdateCertificateAuthorityRequest,
} from "./client";

/** Canonical request path for an AWS JSON 1.1 operation. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

const arnSchema = z
  .string()
  .min(5)
  .max(200)
  .regex(/^arn:[\w+=/,.@-]+:[\w+=/,.@-]+:[\w+=/,.@-]*:[0-9]*:[\w+=,.@-]+(\/[\w+=,.@-]+)*$/)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012."
  );

const accountIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .min(12)
  .max(12)
  .describe("Twelve digit AWS account identifier.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return on one page.");

const auditReportIdSchema = z
  .string()
  .min(36)
  .max(36)
  .regex(/^[a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12}$/)
  .describe("Audit report identifier returned by CreateCertificateAuthorityAuditReport.");

const s3BucketNameSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("Name of the S3 bucket that will contain the audit report.");

const pemSchema = z
  .string()
  .min(1)
  .max(32768)
  .describe("Base64 PEM-encoded certificate, certificate chain or certificate signing request.");

const policySchema = z
  .string()
  .min(1)
  .max(20480)
  .describe("JSON-formatted IAM resource-based policy document.");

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

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags applied to a private CA.");

const validitySchema = z
  .object({
    Value: z.number().int().min(1).describe("A long integer interpreted according to Type."),
    Type: z
      .enum(["END_DATE", "ABSOLUTE", "DAYS", "MONTHS", "YEARS"])
      .describe("How Value is interpreted: absolute time, end date, or a relative span."),
  })
  .describe("Validity window of a certificate.");

const asn1SubjectSchema = z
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

const revocationConfigurationSchema = z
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
          AccessLocation: z.record(z.unknown()).describe("Location of the access information."),
        })
      )
      .optional(),
  })
  .describe("Certificate extensions to add to the certificate signing request.");

const certificateAuthorityConfigurationSchema = z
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

const caStatusSchema = z.enum([
  "CREATING",
  "PENDING_CERTIFICATE",
  "ACTIVE",
  "DELETED",
  "DISABLED",
  "EXPIRED",
  "FAILED",
]);

const actionListSchema = z
  .array(z.enum(["IssueCertificate", "GetCertificate", "ListPermissions"]))
  .min(1)
  .max(3)
  .describe("Actions the service principal may perform.");

const revocationReasonSchema = z.enum([
  "UNSPECIFIED",
  "KEY_COMPROMISE",
  "CERTIFICATE_AUTHORITY_COMPROMISE",
  "AFFILIATION_CHANGED",
  "SUPERSEDED",
  "CESSATION_OF_OPERATION",
  "PRIVILEGE_WITHDRAWN",
  "A_A_COMPROMISE",
]);

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AcmPcaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AcmPcaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly operationId: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AcmPcaClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AcmPcaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AcmPcaClient {
  if (sharedClient === null) {
    sharedClient = new AcmPcaClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.operationId,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AcmPcaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    operationId: "CreateCertificateAuthority",
    description: "Creates a root or subordinate private certificate authority (CA).",
    inputSchema: z.object({
      CertificateAuthorityConfiguration: certificateAuthorityConfigurationSchema,
      CertificateAuthorityType: z.enum(["ROOT", "SUBORDINATE"]),
      RevocationConfiguration: revocationConfigurationSchema.optional(),
      IdempotencyToken: z.string().min(1).max(36).optional(),
      KeyStorageSecurityStandard: z
        .enum(["FIPS_140_2_LEVEL_2_OR_HIGHER", "FIPS_140_2_LEVEL_3_OR_HIGHER"])
        .optional(),
      Tags: tagListSchema.optional(),
      UsageMode: z.enum(["GENERAL_PURPOSE", "SHORT_LIVED_CERTIFICATE"]).optional(),
    }),
    handler: (input, client) =>
      client.createCertificateAuthority(input as CreateCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "CreateCertificateAuthorityAuditReport",
    description: "Creates an audit report that lists every use of the CA private key.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      S3BucketName: s3BucketNameSchema,
      AuditReportResponseFormat: z.enum(["JSON", "CSV"]),
    }),
    handler: (input, client) =>
      client.createCertificateAuthorityAuditReport(
        input as CreateCertificateAuthorityAuditReportRequest
      ),
  }),
  defineTool({
    operationId: "CreatePermission",
    description: "Grants one or more permissions on a private CA to a service principal.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      Principal: z
        .string()
        .max(128)
        .regex(/^[^*]+$/)
        .describe("Service principal that receives the permission, e.g. acm.amazonaws.com."),
      SourceAccount: accountIdSchema.optional(),
      Actions: actionListSchema,
    }),
    handler: (input, client) => client.createPermission(input as CreatePermissionRequest),
  }),
  defineTool({
    operationId: "DeleteCertificateAuthority",
    description: "Deletes a private CA after it has been disabled.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      PermanentDeletionTimeInDays: z.number().int().min(7).max(30).optional(),
    }),
    handler: (input, client) =>
      client.deleteCertificateAuthority(input as DeleteCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "DeletePermission",
    description: "Revokes permissions on a private CA granted to the ACM service principal.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      Principal: z.string().max(128).regex(/^[^*]+$/),
      SourceAccount: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.deletePermission(input as DeletePermissionRequest),
  }),
  defineTool({
    operationId: "DeletePolicy",
    description: "Deletes the resource-based policy attached to a private CA.",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.deletePolicy(input as DeletePolicyRequest),
  }),
  defineTool({
    operationId: "DescribeCertificateAuthority",
    description: "Lists information about your private CA or one that has been shared with you.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema }),
    handler: (input, client) =>
      client.describeCertificateAuthority(input as DescribeCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "DescribeCertificateAuthorityAuditReport",
    description: "Lists information about a specific audit report.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      AuditReportId: auditReportIdSchema,
    }),
    handler: (input, client) =>
      client.describeCertificateAuthorityAuditReport(
        input as DescribeCertificateAuthorityAuditReportRequest
      ),
  }),
  defineTool({
    operationId: "GetCertificate",
    description: "Retrieves a certificate issued by your private CA.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema, CertificateArn: arnSchema }),
    handler: (input, client) => client.getCertificate(input as GetCertificateRequest),
  }),
  defineTool({
    operationId: "GetCertificateAuthorityCertificate",
    description: "Retrieves the certificate and certificate chain of your private CA.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema }),
    handler: (input, client) =>
      client.getCertificateAuthorityCertificate(
        input as GetCertificateAuthorityCertificateRequest
      ),
  }),
  defineTool({
    operationId: "GetCertificateAuthorityCsr",
    description: "Retrieves the certificate signing request (CSR) for your private CA.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema }),
    handler: (input, client) =>
      client.getCertificateAuthorityCsr(input as GetCertificateAuthorityCsrRequest),
  }),
  defineTool({
    operationId: "GetPolicy",
    description: "Retrieves the resource-based policy attached to a private CA.",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.getPolicy(input as GetPolicyRequest),
  }),
  defineTool({
    operationId: "ImportCertificateAuthorityCertificate",
    description: "Imports a signed private CA certificate into ACM Private CA.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      Certificate: pemSchema.describe("PEM-encoded certificate for the private CA."),
      CertificateChain: z
        .string()
        .max(2097152)
        .optional()
        .describe("PEM-encoded chain up to the root CA, required for subordinate CAs."),
    }),
    handler: (input, client) =>
      client.importCertificateAuthorityCertificate(
        input as ImportCertificateAuthorityCertificateRequest
      ),
  }),
  defineTool({
    operationId: "IssueCertificate",
    description: "Uses your private CA to issue a certificate and returns its ARN.",
    inputSchema: z.object({
      ApiPassthrough: z
        .object({ Extensions: z.record(z.unknown()).optional(), Subject: asn1SubjectSchema.optional() })
        .optional(),
      CertificateAuthorityArn: arnSchema,
      Csr: pemSchema.describe("PEM-encoded certificate signing request."),
      SigningAlgorithm: z.enum([
        "SHA256WITHECDSA",
        "SHA384WITHECDSA",
        "SHA512WITHECDSA",
        "SHA256WITHRSA",
        "SHA384WITHRSA",
        "SHA512WITHRSA",
      ]),
      TemplateArn: arnSchema.optional(),
      Validity: validitySchema,
      ValidityNotBefore: validitySchema.optional(),
      IdempotencyToken: z.string().min(1).max(36).optional(),
    }),
    handler: (input, client) => client.issueCertificate(input as IssueCertificateRequest),
  }),
  defineTool({
    operationId: "ListCertificateAuthorities",
    description: "Lists the private certificate authorities that you created.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      ResourceOwner: z.enum(["SELF", "OTHER_ACCOUNTS"]).optional(),
    }),
    handler: (input, client) =>
      client.listCertificateAuthorities(input as ListCertificateAuthoritiesRequest),
  }),
  defineTool({
    operationId: "ListPermissions",
    description: "Lists all permissions on a private CA granted to the ACM service principal.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listPermissions(input as ListPermissionsRequest),
  }),
  defineTool({
    operationId: "ListTags",
    description: "Lists the tags associated with your private CA.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listTags(input as ListTagsRequest),
  }),
  defineTool({
    operationId: "PutPolicy",
    description: "Attaches a resource-based policy to a private CA.",
    inputSchema: z.object({ ResourceArn: arnSchema, Policy: policySchema }),
    handler: (input, client) => client.putPolicy(input as PutPolicyRequest),
  }),
  defineTool({
    operationId: "RestoreCertificateAuthority",
    description: "Restores a certificate authority that is in the DELETED state.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema }),
    handler: (input, client) =>
      client.restoreCertificateAuthority(input as RestoreCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "RevokeCertificate",
    description: "Revokes a certificate that was issued by ACM Private CA.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      CertificateSerial: z
        .string()
        .min(1)
        .max(128)
        .describe("Hex-encoded serial number of the certificate to revoke."),
      RevocationReason: revocationReasonSchema,
    }),
    handler: (input, client) => client.revokeCertificate(input as RevokeCertificateRequest),
  }),
  defineTool({
    operationId: "TagCertificateAuthority",
    description: "Adds one or more tags to your private CA.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) =>
      client.tagCertificateAuthority(input as TagCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "UntagCertificateAuthority",
    description: "Removes one or more tags from your private CA.",
    inputSchema: z.object({ CertificateAuthorityArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) =>
      client.untagCertificateAuthority(input as UntagCertificateAuthorityRequest),
  }),
  defineTool({
    operationId: "UpdateCertificateAuthority",
    description: "Updates the status or revocation configuration of a private CA.",
    inputSchema: z.object({
      CertificateAuthorityArn: arnSchema,
      RevocationConfiguration: revocationConfigurationSchema.optional(),
      Status: caStatusSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateCertificateAuthority(input as UpdateCertificateAuthorityRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AcmPcaClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Re-exported for consumers that build typed request payloads. */
export type { AccountId, Arn, CertificateAuthorityConfiguration };
