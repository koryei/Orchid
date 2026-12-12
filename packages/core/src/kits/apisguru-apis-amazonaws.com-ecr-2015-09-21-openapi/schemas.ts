/**
 * MCP input schemas of the Amazon ECR tools.
 *
 * Each schema is strict about the fields the OpenAPI document declares: path
 * and body parameters keep their bounds, formats and enumerations, and
 * optional members stay optional.
 */
import { z } from "zod";

/** Twelve digit AWS account id of a registry. */
export const registryIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("AWS account ID of the registry; the default registry is used when omitted.");

/** Repository name, optionally namespaced. */
export const repositoryNameSchema = z
  .string()
  .min(2)
  .max(256)
  .regex(/^(?:[a-z0-9]+(?:[._-][a-z0-9]+)*\/)*[a-z0-9]+(?:[._-][a-z0-9]+)*$/)
  .describe("Name of the repository, optionally namespaced, e.g. project-a/nginx-web-app.");

/** Amazon Resource Name of an ECR resource. */
export const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name, e.g. arn:aws:ecr:us-east-1:123456789012:repository/ubuntu.");

/** `sha256` digest of an image manifest. */
export const imageDigestSchema = z
  .string()
  .describe("sha256 digest of an image manifest, e.g. sha256:abc123.");

/** Docker image tag. */
export const imageTagSchema = z.string().min(1).max(300).describe("Docker image tag.");

/** Digest of an image layer. */
export const layerDigestSchema = z
  .string()
  .regex(/^[a-zA-Z0-9-_+.]+:[a-fA-F0-9]+$/)
  .describe("Digest of an image layer, e.g. sha256:abc123.");

/** UUID of an in-flight layer upload. */
export const uploadIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("Upload ID returned by InitiateLayerUpload (a UUID).");

/** Opaque pagination token. */
export const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous call.");

/** Page size of a paginated call. */
export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in one page.");

/** Tag status filter. */
export const tagStatusSchema = z
  .enum(["TAGGED", "UNTAGGED", "ANY"])
  .describe("Filter images by whether they carry tags.");

/** One image identifier. */
export const imageIdentifierSchema = z
  .object({
    imageDigest: imageDigestSchema.optional(),
    imageTag: imageTagSchema.optional(),
  })
  .describe("Identifies an image by tag and/or digest.");

/** One or more image identifiers. */
export const imageIdentifierListSchema = z
  .array(imageIdentifierSchema)
  .min(1)
  .max(100)
  .describe("One or more image identifiers.");

/** One key-value tag. */
export const tagSchema = z
  .object({ Key: z.string().max(128).optional(), Value: z.string().max(256).optional() })
  .describe("A key-value tag.");

/** Tags applied to a resource. */
export const tagListSchema = z.array(tagSchema).describe("Tags applied to a resource.");

/** Scanning configuration of a repository. */
export const imageScanningConfigurationSchema = z
  .object({ scanOnPush: z.boolean().optional() })
  .describe("Scanning configuration of a repository.");

/** Encryption configuration of a repository. */
export const encryptionConfigurationSchema = z
  .object({
    encryptionType: z.enum(["AES256", "KMS"]),
    kmsKey: z.string().min(1).max(2048).optional(),
  })
  .describe("Encryption configuration of a repository.");

/** Registry scanning repository filter. */
export const scanningRepositoryFilterSchema = z
  .object({
    filter: z.string().min(1).max(255),
    filterType: z.enum(["WILDCARD"]),
  })
  .describe("A repository filter for registry scanning.");

/** One registry scanning rule. */
export const registryScanningRuleSchema = z
  .object({
    scanFrequency: z.enum(["SCAN_ON_PUSH", "CONTINUOUS_SCAN", "MANUAL"]),
    repositoryFilters: z.array(scanningRepositoryFilterSchema).max(100),
  })
  .describe("A scanning rule for a private registry.");

/** One replication destination. */
export const replicationDestinationSchema = z
  .object({ region: z.string().min(2).max(25), registryId: registryIdSchema })
  .describe("A replication destination.");

/** Replication configuration of a registry. */
export const replicationConfigurationSchema = z
  .object({
    rules: z
      .array(
        z.object({
          destinations: z.array(replicationDestinationSchema).max(25),
          repositoryFilters: z
            .array(
              z.object({ filter: z.string().min(2).max(256), filterType: z.enum(["PREFIX_MATCH"]) })
            )
            .max(100)
            .optional(),
        })
      )
      .max(10),
  })
  .describe("The replication configuration of a registry.");

/** Pagination members shared by every paginated operation. */
export const paginationShape = {
  nextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

/** Filter shape shared by image listings. */
export const imageFilterSchema = z.object({ tagStatus: tagStatusSchema.optional() });
