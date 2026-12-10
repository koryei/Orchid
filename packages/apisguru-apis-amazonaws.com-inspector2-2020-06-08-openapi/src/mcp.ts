/**
 * Semantic MCP server for the AWS Inspector2 API (2020-06-08).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. All schemas are bounded (length, count, depth) so hostile input
 * cannot exhaust memory, stack or CPU before validation runs.
 */
import { z } from "zod";
import { assertSafeInput, isPollutionKey } from "./security";
import {
  Inspector2Client,
  type AggregationRequest,
  type AutoEnable,
  type CoverageFilterCriteria,
  type FilterCriteria,
  type JsonObject,
  type ResourceFilterCriteria,
  type TagMap,
} from "./client";

const MAX_LIST = 100;
const MAX_TEXT = 1024;
const MAX_TOKEN = 4096;

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12-digit Amazon Web Services account ID.");

const accountIdListSchema = z
  .array(accountIdSchema)
  .max(MAX_LIST)
  .describe("List of 12-digit Amazon Web Services account IDs.");

const findingArnSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("ARN of a finding, e.g. arn:aws:inspector2:us-east-1:123456789012:finding/abc.");

const findingArnsSchema = z
  .array(findingArnSchema)
  .min(1)
  .max(10)
  .describe("Between 1 and 10 finding ARNs.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("ARN of the target resource.");

const reportIdSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("Report ID (UUID) returned by CreateFindingsReport or CreateSbomExport.");

const filterArnSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("ARN of the filter resource.");

const nextTokenSchema = z
  .string()
  .max(MAX_TOKEN)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in the response.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token; retries with the same token return the original result.");

const boundedTextSchema = z.string().min(1).max(MAX_TEXT);

/**
 * Tag keys are validated as strings before Zod assembles the record, so
 * `__proto__` / `constructor` shadowing is rejected instead of silently
 * rewriting the result object's prototype.
 */
const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !isPollutionKey(key), {
    message: "Tag keys must not shadow object prototypes.",
  });

const tagsSchema = z
  .record(tagKeySchema, z.string().max(256))
  .describe("Map of tag key to tag value.");

const encryptionResourceTypeSchema = z
  .enum(["AWS_EC2_INSTANCE", "AWS_ECR_CONTAINER_IMAGE", "AWS_ECR_REPOSITORY", "AWS_LAMBDA_FUNCTION"])
  .describe("Resource type the encryption key protects.");

const scanTypeSchema = z
  .enum(["NETWORK", "PACKAGE", "CODE"])
  .describe("Scan type the encryption key protects.");

const destinationSchema = z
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

const stringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "PREFIX", "NOT_EQUALS"]).describe("Comparison operator."),
  value: boundedTextSchema.describe("Value to compare against."),
});

const dateFilterSchema = z.object({
  startInclusive: z.string().max(64).optional().describe("Start of the time range, ISO-8601."),
  endInclusive: z.string().max(64).optional().describe("End of the time range, ISO-8601."),
});

const numberFilterSchema = z.object({
  upperInclusive: z.number().optional().describe("Upper bound of the number range."),
  lowerInclusive: z.number().optional().describe("Lower bound of the number range."),
});

const portRangeFilterSchema = z.object({
  beginInclusive: z.number().int().min(0).max(65535).optional().describe("First port of the range."),
  endInclusive: z.number().int().min(0).max(65535).optional().describe("Last port of the range."),
});

const mapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().max(128).optional().describe("Tag key."),
  value: z.string().max(256).optional().describe("Tag value."),
});

const packageFilterSchema = z.object({
  architecture: stringFilterSchema.optional(),
  epoch: numberFilterSchema.optional(),
  name: stringFilterSchema.optional(),
  release: stringFilterSchema.optional(),
  sourceLambdaLayerArn: stringFilterSchema.optional(),
  sourceLayerHash: stringFilterSchema.optional(),
  version: stringFilterSchema.optional(),
});

const filterCriteriaSchema: z.ZodType<FilterCriteria> = z.object({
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

const coverageStringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "NOT_EQUALS"]).describe("Comparison operator."),
  value: z.string().min(1).max(MAX_TEXT).describe("Value to compare against."),
});

const coverageMapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().min(1).max(128).describe("Tag key."),
  value: z.string().min(1).max(256).optional().describe("Tag value."),
});

const coverageDateFilterSchema = z.object({
  startInclusive: z.string().max(64).optional().describe("Start of the time range, ISO-8601."),
  endInclusive: z.string().max(64).optional().describe("End of the time range, ISO-8601."),
});

const coverageFilterCriteriaSchema: z.ZodType<CoverageFilterCriteria> = z.object({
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

const resourceStringFilterSchema = z.object({
  comparison: z.enum(["EQUALS", "PREFIX", "NOT_EQUALS"]).describe("Comparison operator."),
  value: boundedTextSchema.describe("Value to compare against."),
});

const resourceMapFilterSchema = z.object({
  comparison: z.enum(["EQUALS"]).describe("Comparison operator; only EQUALS is supported."),
  key: z.string().max(128).optional().describe("Tag key."),
  value: z.string().max(256).optional().describe("Tag value."),
});

const resourceFilterCriteriaSchema: z.ZodType<ResourceFilterCriteria> = z.object({
  accountId: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  ec2InstanceTags: z.array(resourceMapFilterSchema).max(MAX_LIST).optional(),
  ecrImageTags: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  ecrRepositoryName: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionName: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  lambdaFunctionTags: z.array(resourceMapFilterSchema).max(MAX_LIST).optional(),
  resourceId: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
  resourceType: z.array(resourceStringFilterSchema).max(MAX_LIST).optional(),
});

const aggregationRequestSchema: z.ZodType<AggregationRequest> = z.object({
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

const autoEnableSchema: z.ZodType<AutoEnable> = z.object({
  ec2: z.boolean().describe("Whether Amazon EC2 scans are enabled for new members."),
  ecr: z.boolean().describe("Whether Amazon ECR scans are enabled for new members."),
  lambda: z.boolean().optional().describe("Whether AWS Lambda standard scans are enabled."),
  lambdaCode: z.boolean().optional().describe("Whether AWS Lambda code scans are enabled."),
});

const resourceScanTypeSchema = z
  .enum(["EC2", "ECR", "LAMBDA", "LAMBDA_CODE"])
  .describe("Resource scan type.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Inspector2Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: Inspector2Client) => Promise<unknown>;
}

let sharedClient: Inspector2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Inspector2Client {
  if (sharedClient === null) {
    sharedClient = new Inspector2Client();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: Inspector2Client): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateMember",
    description: "Associates an Amazon Web Services account with an Inspector delegated administrator.",
    method: "POST",
    path: "/members/associate",
    inputSchema: z.object({ accountId: accountIdSchema }),
    handler: (input, client) => client.associateMember(input),
  }),
  defineTool({
    name: "BatchGetAccountStatus",
    description: "Retrieves the Amazon Inspector status of multiple Amazon Web Services accounts.",
    method: "POST",
    path: "/status/batch/get",
    inputSchema: z.object({ accountIds: accountIdListSchema.optional() }),
    handler: (input, client) => client.batchGetAccountStatus(input),
  }),
  defineTool({
    name: "BatchGetCodeSnippet",
    description: "Retrieves code snippets for findings that reported code vulnerabilities.",
    method: "POST",
    path: "/codesnippet/batchget",
    inputSchema: z.object({ findingArns: findingArnsSchema }),
    handler: (input, client) => client.batchGetCodeSnippet(input),
  }),
  defineTool({
    name: "BatchGetFindingDetails",
    description: "Gets vulnerability details for the requested findings.",
    method: "POST",
    path: "/findings/details/batch/get",
    inputSchema: z.object({ findingArns: findingArnsSchema }),
    handler: (input, client) => client.batchGetFindingDetails(input),
  }),
  defineTool({
    name: "BatchGetFreeTrialInfo",
    description: "Gets free trial status for multiple Amazon Web Services accounts.",
    method: "POST",
    path: "/freetrialinfo/batchget",
    inputSchema: z.object({
      accountIds: z
        .array(z.string().regex(/^[0-9]{12}$/))
        .min(1)
        .max(MAX_LIST)
        .describe("Account IDs to get free trial status for."),
    }),
    handler: (input, client) => client.batchGetFreeTrialInfo(input),
  }),
  defineTool({
    name: "BatchGetMemberEc2DeepInspectionStatus",
    description: "Retrieves deep inspection activation status of multiple member accounts.",
    method: "POST",
    path: "/ec2deepinspectionstatus/member/batch/get",
    inputSchema: z.object({ accountIds: accountIdListSchema.optional() }),
    handler: (input, client) => client.batchGetMemberEc2DeepInspectionStatus(input),
  }),
  defineTool({
    name: "BatchUpdateMemberEc2DeepInspectionStatus",
    description: "Activates or deactivates Amazon Inspector deep inspection for member accounts.",
    method: "POST",
    path: "/ec2deepinspectionstatus/member/batch/update",
    inputSchema: z.object({
      accountIds: z
        .array(
          z.object({
            accountId: accountIdSchema,
            activateDeepInspection: z
              .boolean()
              .describe("TRUE activates deep inspection for the account, FALSE deactivates it."),
          })
        )
        .max(MAX_LIST)
        .describe("Member accounts whose deep inspection status changes."),
    }),
    handler: (input, client) => client.batchUpdateMemberEc2DeepInspectionStatus(input),
  }),
  defineTool({
    name: "CancelFindingsReport",
    description: "Cancels the given findings report.",
    method: "POST",
    path: "/reporting/cancel",
    inputSchema: z.object({ reportId: reportIdSchema }),
    handler: (input, client) => client.cancelFindingsReport(input),
  }),
  defineTool({
    name: "CancelSbomExport",
    description: "Cancels a software bill of materials (SBOM) report.",
    method: "POST",
    path: "/sbomexport/cancel",
    inputSchema: z.object({ reportId: reportIdSchema }),
    handler: (input, client) => client.cancelSbomExport(input),
  }),
  defineTool({
    name: "CreateFilter",
    description: "Creates a filter resource using the specified filter criteria.",
    method: "POST",
    path: "/filters/create",
    inputSchema: z.object({
      action: z.enum(["NONE", "SUPPRESS"]).describe("Action applied to matching findings."),
      filterCriteria: filterCriteriaSchema.describe("Criteria used to match findings."),
      name: z.string().min(1).max(128).describe("Name of the filter."),
      description: z.string().min(1).max(512).optional().describe("Description of the filter."),
      reason: z.string().min(1).max(512).optional().describe("Reason for creating the filter."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createFilter(input),
  }),
  defineTool({
    name: "CreateFindingsReport",
    description: "Creates a findings report written to an Amazon S3 bucket.",
    method: "POST",
    path: "/reporting/create",
    inputSchema: z.object({
      reportFormat: z.enum(["CSV", "JSON"]).describe("Format to generate the report in."),
      s3Destination: destinationSchema,
      filterCriteria: filterCriteriaSchema
        .optional()
        .describe("Criteria applied to the findings included in the report."),
    }),
    handler: (input, client) => client.createFindingsReport(input),
  }),
  defineTool({
    name: "CreateSbomExport",
    description: "Creates a software bill of materials (SBOM) report.",
    method: "POST",
    path: "/sbomexport/create",
    inputSchema: z.object({
      reportFormat: z
        .enum(["CYCLONEDX_1_4", "SPDX_2_3"])
        .describe("Output format of the SBOM report."),
      s3Destination: destinationSchema,
      resourceFilterCriteria: resourceFilterCriteriaSchema
        .optional()
        .describe("Resource criteria limiting what the SBOM report covers."),
    }),
    handler: (input, client) => client.createSbomExport(input),
  }),
  defineTool({
    name: "DeleteFilter",
    description: "Deletes a filter resource.",
    method: "POST",
    path: "/filters/delete",
    inputSchema: z.object({ arn: filterArnSchema }),
    handler: (input, client) => client.deleteFilter(input),
  }),
  defineTool({
    name: "DescribeOrganizationConfiguration",
    description: "Describes Amazon Inspector configuration settings for an organization.",
    method: "POST",
    path: "/organizationconfiguration/describe",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeOrganizationConfiguration(),
  }),
  defineTool({
    name: "Disable",
    description: "Disables Amazon Inspector scans for one or more Amazon Web Services accounts.",
    method: "POST",
    path: "/disable",
    inputSchema: z.object({
      accountIds: accountIdListSchema.optional(),
      resourceTypes: z.array(resourceScanTypeSchema).max(3).optional(),
    }),
    handler: (input, client) => client.disable(input),
  }),
  defineTool({
    name: "DisableDelegatedAdminAccount",
    description: "Disables the Amazon Inspector delegated administrator for your organization.",
    method: "POST",
    path: "/delegatedadminaccounts/disable",
    inputSchema: z.object({ delegatedAdminAccountId: accountIdSchema }),
    handler: (input, client) => client.disableDelegatedAdminAccount(input),
  }),
  defineTool({
    name: "DisassociateMember",
    description: "Disassociates a member account from an Amazon Inspector delegated administrator.",
    method: "POST",
    path: "/members/disassociate",
    inputSchema: z.object({ accountId: accountIdSchema }),
    handler: (input, client) => client.disassociateMember(input),
  }),
  defineTool({
    name: "Enable",
    description: "Enables Amazon Inspector scans for one or more Amazon Web Services accounts.",
    method: "POST",
    path: "/enable",
    inputSchema: z.object({
      resourceTypes: z
        .array(resourceScanTypeSchema)
        .min(1)
        .max(3)
        .describe("Resource scan types to enable."),
      accountIds: accountIdListSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.enable(input),
  }),
  defineTool({
    name: "EnableDelegatedAdminAccount",
    description: "Enables the Amazon Inspector delegated administrator for your organization.",
    method: "POST",
    path: "/delegatedadminaccounts/enable",
    inputSchema: z.object({
      delegatedAdminAccountId: accountIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.enableDelegatedAdminAccount(input),
  }),
  defineTool({
    name: "GetConfiguration",
    description: "Retrieves setting configurations for Inspector scans.",
    method: "POST",
    path: "/configuration/get",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getConfiguration(),
  }),
  defineTool({
    name: "GetDelegatedAdminAccount",
    description: "Retrieves information about the delegated administrator for your organization.",
    method: "POST",
    path: "/delegatedadminaccounts/get",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getDelegatedAdminAccount(),
  }),
  defineTool({
    name: "GetEc2DeepInspectionConfiguration",
    description: "Retrieves deep inspection status and custom paths for your account.",
    method: "POST",
    path: "/ec2deepinspectionconfiguration/get",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getEc2DeepInspectionConfiguration(),
  }),
  defineTool({
    name: "GetEncryptionKey",
    description: "Gets the encryption key used for a resource type and scan type.",
    method: "GET",
    path: "/encryptionkey/get#resourceType&scanType",
    inputSchema: z.object({
      resourceType: encryptionResourceTypeSchema,
      scanType: scanTypeSchema,
    }),
    handler: (input, client) => client.getEncryptionKey(input),
  }),
  defineTool({
    name: "GetFindingsReportStatus",
    description: "Gets the status of a findings report.",
    method: "POST",
    path: "/reporting/status/get",
    inputSchema: z.object({ reportId: reportIdSchema.optional() }),
    handler: (input, client) => client.getFindingsReportStatus(input),
  }),
  defineTool({
    name: "GetMember",
    description: "Gets member information for your organization.",
    method: "POST",
    path: "/members/get",
    inputSchema: z.object({ accountId: accountIdSchema }),
    handler: (input, client) => client.getMember(input),
  }),
  defineTool({
    name: "GetSbomExport",
    description: "Gets details of a software bill of materials (SBOM) report.",
    method: "POST",
    path: "/sbomexport/get",
    inputSchema: z.object({ reportId: reportIdSchema }),
    handler: (input, client) => client.getSbomExport(input),
  }),
  defineTool({
    name: "ListAccountPermissions",
    description: "Lists the permissions an account has to configure Amazon Inspector.",
    method: "POST",
    path: "/accountpermissions/list",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      service: z.enum(["EC2", "ECR", "LAMBDA"]).optional().describe("Service scan type."),
    }),
    handler: (input, client) => client.listAccountPermissions(input),
  }),
  defineTool({
    name: "ListCoverage",
    description: "Lists coverage details for your environment.",
    method: "POST",
    path: "/coverage/list",
    inputSchema: z.object({
      filterCriteria: coverageFilterCriteriaSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCoverage(input),
  }),
  defineTool({
    name: "ListCoverageStatistics",
    description: "Lists Amazon Inspector coverage statistics for your environment.",
    method: "POST",
    path: "/coverage/statistics/list",
    inputSchema: z.object({
      filterCriteria: coverageFilterCriteriaSchema.optional(),
      groupBy: z
        .enum([
          "SCAN_STATUS_CODE",
          "SCAN_STATUS_REASON",
          "ACCOUNT_ID",
          "RESOURCE_TYPE",
          "ECR_REPOSITORY_NAME",
        ])
        .optional()
        .describe("Value to group the results by."),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCoverageStatistics(input),
  }),
  defineTool({
    name: "ListDelegatedAdminAccounts",
    description: "Lists information about the delegated administrator of your organization.",
    method: "POST",
    path: "/delegatedadminaccounts/list",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listDelegatedAdminAccounts(input),
  }),
  defineTool({
    name: "ListFilters",
    description: "Lists the filters associated with your account.",
    method: "POST",
    path: "/filters/list",
    inputSchema: z.object({
      action: z.enum(["NONE", "SUPPRESS"]).optional().describe("Action the filter applies to."),
      arns: z.array(filterArnSchema).max(MAX_LIST).optional().describe("ARNs of the filters to list."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listFilters(input),
  }),
  defineTool({
    name: "ListFindingAggregations",
    description: "Lists aggregated finding data for your environment based on specific criteria.",
    method: "POST",
    path: "/findings/aggregation/list",
    inputSchema: z.object({
      aggregationType: z
        .enum([
          "FINDING_TYPE",
          "PACKAGE",
          "TITLE",
          "REPOSITORY",
          "AMI",
          "AWS_EC2_INSTANCE",
          "AWS_ECR_CONTAINER",
          "IMAGE_LAYER",
          "ACCOUNT",
          "AWS_LAMBDA_FUNCTION",
          "LAMBDA_LAYER",
        ])
        .describe("Type of the aggregation request."),
      aggregationRequest: aggregationRequestSchema
        .optional()
        .describe("Details of the aggregation to perform."),
      accountIds: z
        .array(stringFilterSchema)
        .min(1)
        .max(10)
        .optional()
        .describe("Account IDs to retrieve aggregation data for."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listFindingAggregations(input),
  }),
  defineTool({
    name: "ListFindings",
    description: "Lists findings for your environment.",
    method: "POST",
    path: "/findings/list",
    inputSchema: z.object({
      filterCriteria: filterCriteriaSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      sortCriteria: z
        .object({
          field: z.string().max(128).optional().describe("Finding field to sort by."),
          sortOrder: z.enum(["ASC", "DESC"]).optional().describe("Sort direction."),
        })
        .optional(),
    }),
    handler: (input, client) => client.listFindings(input),
  }),
  defineTool({
    name: "ListMembers",
    description: "Lists members associated with the Inspector delegated administrator.",
    method: "POST",
    path: "/members/list",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      onlyAssociated: z
        .boolean()
        .optional()
        .describe("List only currently associated members when true."),
    }),
    handler: (input, client) => client.listMembers(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags attached to a given resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
    handler: (input: { resourceArn: string; tags: TagMap }, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ListUsageTotals",
    description: "Lists the Amazon Inspector usage totals over the last 30 days.",
    method: "POST",
    path: "/usage/list",
    inputSchema: z.object({
      accountIds: z
        .array(z.string().regex(/^[0-9]{12}$/))
        .min(1)
        .max(7000)
        .optional()
        .describe("Account IDs to retrieve usage totals for."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listUsageTotals(input),
  }),
  defineTool({
    name: "ResetEncryptionKey",
    description: "Resets an encryption key so resources are encrypted by an AWS owned key.",
    method: "PUT",
    path: "/encryptionkey/reset",
    inputSchema: z.object({
      resourceType: encryptionResourceTypeSchema,
      scanType: scanTypeSchema,
    }),
    handler: (input, client) => client.resetEncryptionKey(input),
  }),
  defineTool({
    name: "SearchVulnerabilities",
    description: "Lists Amazon Inspector coverage details for a specific vulnerability.",
    method: "POST",
    path: "/vulnerabilities/search",
    inputSchema: z.object({
      filterCriteria: z.object({
        vulnerabilityIds: z
          .array(z.string().max(128))
          .min(1)
          .max(1)
          .optional()
          .describe("IDs of the vulnerabilities to search for."),
      }),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.searchVulnerabilities(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateConfiguration",
    description: "Updates setting configurations for your Amazon Inspector account.",
    method: "POST",
    path: "/configuration/update",
    inputSchema: z.object({
      ecrConfiguration: z.object({
        rescanDuration: z
          .enum(["LIFETIME", "DAYS_30", "DAYS_180"])
          .optional()
          .describe("How long an ECR image stays actively scanned."),
      }),
    }),
    handler: (input, client) => client.updateConfiguration(input),
  }),
  defineTool({
    name: "UpdateEc2DeepInspectionConfiguration",
    description: "Activates, deactivates deep inspection, or updates custom paths.",
    method: "POST",
    path: "/ec2deepinspectionconfiguration/update",
    inputSchema: z.object({
      activateDeepInspection: z
        .boolean()
        .optional()
        .describe("TRUE activates deep inspection, FALSE deactivates it."),
      packagePaths: z
        .array(z.string().max(1024))
        .max(5)
        .optional()
        .describe("Custom paths to inspect."),
    }),
    handler: (input, client) => client.updateEc2DeepInspectionConfiguration(input),
  }),
  defineTool({
    name: "UpdateEncryptionKey",
    description: "Updates the encryption key used for a resource type and scan type.",
    method: "PUT",
    path: "/encryptionkey/update",
    inputSchema: z.object({
      kmsKeyId: z.string().min(1).max(2048).describe("KMS key ARN or ID used for encryption."),
      resourceType: encryptionResourceTypeSchema,
      scanType: scanTypeSchema,
    }),
    handler: (input, client) => client.updateEncryptionKey(input),
  }),
  defineTool({
    name: "UpdateFilter",
    description: "Specifies the action that is applied to the findings that match the filter.",
    method: "POST",
    path: "/filters/update",
    inputSchema: z.object({
      filterArn: filterArnSchema,
      action: z.enum(["NONE", "SUPPRESS"]).optional(),
      description: z.string().min(1).max(512).optional(),
      filterCriteria: filterCriteriaSchema.optional(),
      name: z.string().min(1).max(128).optional(),
      reason: z.string().min(1).max(512).optional(),
    }),
    handler: (input, client) => client.updateFilter(input),
  }),
  defineTool({
    name: "UpdateOrgEc2DeepInspectionConfiguration",
    description: "Updates deep inspection custom paths for your organization.",
    method: "POST",
    path: "/ec2deepinspectionconfiguration/org/update",
    inputSchema: z.object({
      orgPackagePaths: z
        .array(z.string().max(1024))
        .max(5)
        .describe("Custom paths configured for the organization."),
    }),
    handler: (input, client) => client.updateOrgEc2DeepInspectionConfiguration(input),
  }),
  defineTool({
    name: "UpdateOrganizationConfiguration",
    description: "Updates the configurations for your Amazon Inspector organization.",
    method: "POST",
    path: "/organizationconfiguration/update",
    inputSchema: z.object({ autoEnable: autoEnableSchema }),
    handler: (input, client) => client.updateOrganizationConfiguration(input),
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
  client?: Inspector2Client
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
