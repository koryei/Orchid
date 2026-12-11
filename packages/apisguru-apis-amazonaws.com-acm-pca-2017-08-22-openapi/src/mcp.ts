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
import {
  accountIdSchema,
  actionListSchema,
  apiPassthroughSchema,
  arnSchema,
  auditReportIdSchema,
  caStatusSchema,
  certificateAuthorityConfigurationSchema,
  certificateSerialSchema,
  idempotencyTokenSchema,
  maxResultsSchema,
  nextTokenSchema,
  pemSchema,
  policySchema,
  principalSchema,
  revocationConfigurationSchema,
  revocationReasonSchema,
  s3BucketNameSchema,
  signingAlgorithmSchema,
  tagListSchema,
  validitySchema,
} from "./schemas";
import { assertSafeOperationId, sanitizeJson } from "./safety";

/** Canonical request path for an AWS JSON 1.1 operation. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${assertSafeOperationId(operationId)}`;
}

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

/**
 * Strips prototype-mutating keys and bounds the payload before validation, so
 * a schema never inspects an attacker-controlled deep or oversized document.
 */
function prepareInput(input: unknown): unknown {
  try {
    return sanitizeJson(input);
  } catch {
    return {};
  }
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.operationId,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AcmPcaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(prepareInput(input)) as z.infer<S>;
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
      IdempotencyToken: idempotencyTokenSchema.optional(),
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
      Principal: principalSchema,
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
      Principal: principalSchema,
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
      ApiPassthrough: apiPassthroughSchema.optional(),
      CertificateAuthorityArn: arnSchema,
      Csr: pemSchema.describe("PEM-encoded certificate signing request."),
      SigningAlgorithm: signingAlgorithmSchema,
      TemplateArn: arnSchema.optional(),
      Validity: validitySchema,
      ValidityNotBefore: validitySchema.optional(),
      IdempotencyToken: idempotencyTokenSchema.optional(),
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
      CertificateSerial: certificateSerialSchema,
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
    throw new Error("Unknown MCP tool");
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
