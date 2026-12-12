/**
 * Bounded Zod building blocks of the Inspector2 MCP tool schemas.
 *
 * Every schema is bounded (length, count, depth) so hostile input cannot
 * exhaust memory, stack or CPU before validation runs.
 */
import { z } from "zod";
import { isPollutionKey } from "./security";
import type {
  AggregationRequest,
  AutoEnable,
  CoverageFilterCriteria,
  FilterCriteria,
  ResourceFilterCriteria,
} from "./models-2";

/** Maximum number of entries accepted in one list field. */
export const MAX_LIST = 100;
/** Maximum length of one free-text field. */
export const MAX_TEXT = 1024;
/** Maximum length of one opaque pagination token. */
export const MAX_TOKEN = 4096;

/** 12-digit Amazon Web Services account ID. */
export const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12-digit Amazon Web Services account ID.");

/** List of account IDs. */
export const accountIdListSchema = z
  .array(accountIdSchema)
  .max(MAX_LIST)
  .describe("List of 12-digit Amazon Web Services account IDs.");

/** ARN of one finding. */
export const findingArnSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("ARN of a finding, e.g. arn:aws:inspector2:us-east-1:123456789012:finding/abc.");

/** Between 1 and 10 finding ARNs. */
export const findingArnsSchema = z
  .array(findingArnSchema)
  .min(1)
  .max(10)
  .describe("Between 1 and 10 finding ARNs.");

/** ARN of a target resource. */
export const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("ARN of the target resource.");

/** Report ID (UUID) of an export. */
export const reportIdSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("Report ID (UUID) returned by CreateFindingsReport or CreateSbomExport.");

/** ARN of a filter resource. */
export const filterArnSchema = z.string().min(1).max(128).describe("ARN of the filter resource.");

/** Opaque pagination token. */
export const nextTokenSchema = z
  .string()
  .max(MAX_TOKEN)
  .describe("Opaque pagination token from a previous truncated response.");

/** Page size. */
export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in the response.");

/** Idempotency token. */
export const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token; retries with the same token return the original result.");

/** Bounded free text. */
export const boundedTextSchema = z.string().min(1).max(MAX_TEXT);

/**
 * Tag keys are validated as strings before Zod assembles the record, so
 * `__proto__` / `constructor` shadowing is rejected instead of silently
 * rewriting the result object's prototype.
 */
export const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !isPollutionKey(key), {
    message: "Tag keys must not shadow object prototypes.",
  });

/** Map of tag key to tag value. */
export const tagsSchema = z
  .record(tagKeySchema, z.string().max(256))
  .describe("Map of tag key to tag value.");

/** Resource type an encryption key protects. */
export const encryptionResourceTypeSchema = z
  .enum(["AWS_EC2_INSTANCE", "AWS_ECR_CONTAINER_IMAGE", "AWS_ECR_REPOSITORY", "AWS_LAMBDA_FUNCTION"])
  .describe("Resource type the encryption key protects.");

/** Scan type an encryption key protects. */
export const scanTypeSchema = z
  .enum(["NETWORK", "PACKAGE", "CODE"])
  .describe("Scan type the encryption key protects.");

/** Amazon S3 destination of an exported report. */
export const destinationSchema = z
  .object({
    bucketName: z.string().min(1).max(256).describe("Amazon S3 bucket the report is written to."),
    keyPrefix: z
      .string()
      .max(256)
      .optional()
      .describe("Prefix the report objects are written under."),
    kmsKeyArn: z.string().min(1).max(2048).describe("ARN of the KMS key used to encrypt the report."),
  })
  .describe("Amazon S3 bucket and KMS key used to export a report.");

/** One string filter clause. */
export const stringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "PREFIX", "NOT_EQUALS"]).describe("Comparison operator."),
  value: boundedTextSchema.describe("Value to compare against."),
});

/** One date range filter clause. */
export const dateFilterSchema = z.object({
  startInclusive: z.string().max(64).optional().describe("Start of the time range, ISO-8601."),
  endInclusive: z.string().max(64).optional().describe("End of the time range, ISO-8601."),
});

/** One numeric filter clause. */
export const numberFilterSchema = z.object({
  upperInclusive: z.number().optional().describe("Upper bound of the number range."),
  lowerInclusive: z.number().optional().describe("Lower bound of the number range."),
});

/** One port range filter clause. */
export const portRangeFilterSchema = z.object({
  beginInclusive: z.number().int().min(0).max(65535).optional().describe("First port of the range."),
  endInclusive: z.number().int().min(0).max(65535).optional().describe("Last port of the range."),
});

/** One map (tag) filter clause. */
export const mapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().max(128).optional().describe("Tag key."),
  value: z.string().max(256).optional().describe("Tag value."),
});

/** One package filter clause. */
export const packageFilterSchema = z.object({
  architecture: stringFilterSchema.optional(),
  epoch: numberFilterSchema.optional(),
  name: stringFilterSchema.optional(),
  release: stringFilterSchema.optional(),
  sourceLambdaLayerArn: stringFilterSchema.optional(),
  sourceLayerHash: stringFilterSchema.optional(),
  version: stringFilterSchema.optional(),
});

/** Criteria used to filter findings. */
export const filterCriteriaSchema: z.ZodType<FilterCriteria> = z.object({
  awsAccountId: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  componentId: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  componentType: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  ec2InstanceImageId: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  ecrImageHash: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  ecrImagePushedAt: z.array(dateFilterSchema).max(MAX_LIST).optional(),
  ecrImageRegistry: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  ecrImageRepositoryName: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  ecrImageTags: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  epssScore: z.array(numberFilterSchema).max(MAX_LIST).optional(),
  exploitAvailable: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  findingArn: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  findingStatus: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  findingType: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  firstObservedAt: z.array(dateFilterSchema).max(MAX_LIST).optional(),
  fixAvailable: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  inspectorScore: z.array(numberFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionName: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionRuntime: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  lastObservedAt: z.array(dateFilterSchema).max(MAX_LIST).optional(),
  networkProtocol: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  portRange: z.array(portRangeFilterSchema).max(MAX_LIST).optional(),
  relatedVulnerabilities: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  resourceId: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  resourceTags: z.array(mapFilterSchema).max(MAX_LIST).optional(),
  resourceType: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  severity: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  title: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  updatedAt: z.array(dateFilterSchema).max(MAX_LIST).optional(),
  vendorSeverity: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  vulnerabilityId: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  vulnerabilitySource: z.array(stringFilterSchema).max(MAX_LIST).optional(),
  vulnerablePackages: z.array(packageFilterSchema).max(MAX_LIST).optional(),
});

/** Coverage string filter clause. */
export const coverageStringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "NOT_EQUALS"]).describe("Comparison operator."),
  value: z.string().min(1).max(MAX_TEXT).describe("Value to compare against."),
});

/** Coverage map filter clause. */
export const coverageMapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().min(1).max(128).describe("Tag key."),
  value: z.string().min(1).max(256).optional().describe("Tag value."),
});

/** Coverage date range filter clause. */
export const coverageDateFilterSchema = z.object({
  startInclusive: z.string().max(64).optional().describe("Start of the time range, ISO-8601."),
  endInclusive: z.string().max(64).optional().describe("End of the time range, ISO-8601."),
});

/** Criteria used to filter coverage resources. */
export const coverageFilterCriteriaSchema: z.ZodType<CoverageFilterCriteria> = z.object({
  accountId: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  ec2InstanceTags: z.array(coverageMapFilterSchema).max(MAX_LIST).optional(),
  ecrImageTags: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  ecrRepositoryName: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionName: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionRuntime: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionTags: z.array(coverageMapFilterSchema).max(MAX_LIST).optional(),
  lastScannedAt: z.array(coverageDateFilterSchema).max(MAX_LIST).optional(),
  resourceId: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  resourceType: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  scanStatusCode: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  scanStatusReason: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
  scanType: z.array(coverageStringFilterSchema).max(MAX_LIST).optional(),
});

/** Resource string filter clause. */
export const resourceStringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "PREFIX", "NOT_EQUALS"]).describe("Comparison operator."),
  value: boundedTextSchema.describe("Value to compare against."),
});

/** Resource map filter clause. */
export const resourceMapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().max(128).optional().describe("Tag key."),
  value: z.string().max(256).optional().describe("Tag value."),
});

/** Criteria used to filter SBOM resources. */
export const resourceFilterCriteriaSchema: z.ZodType<ResourceFilterCriteria> = z.object({
  accountId: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  ec2InstanceTags: z.array(resourceMapFilterSchema).max(MAX_LIST).optional(),
  ecrImageTags: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  ecrRepositoryName: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionName: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionTags: z.array(resourceMapFilterSchema).max(MAX_LIST).optional(),
  resourceId: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  resourceType: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
});

/** One aggregation request entry. */
export const aggregationRequestSchema: z.ZodType<AggregationRequest> = z.object({
  accountAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  amiAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  awsEcrContainerAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  ec2InstanceAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  findingTypeAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  imageLayerAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  lambdaFunctionAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  lambdaLayerAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  packageAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  repositoryAggregation: z.record(z.string().max(64), z.unknown()).optional(),
  titleAggregation: z.record(z.string().max(64), z.unknown()).optional(),
});

/** Automatically enabled scan types for new organization members. */
export const autoEnableSchema: z.ZodType<AutoEnable> = z.object({
  ec2: z.boolean().describe("Whether Amazon EC2 scans are enabled for new members."),
  ecr: z.boolean().describe("Whether Amazon ECR scans are enabled for new members."),
  lambda: z.boolean().optional().describe("Whether AWS Lambda standard scans are enabled."),
  lambdaCode: z.boolean().optional().describe("Whether AWS Lambda code scans are enabled."),
});

/** Resource scan type. */
export const resourceScanTypeSchema = z
  .enum(["EC2", "ECR", "LAMBDA", "LAMBDA_CODE"])
  .describe("Resource scan type.");
