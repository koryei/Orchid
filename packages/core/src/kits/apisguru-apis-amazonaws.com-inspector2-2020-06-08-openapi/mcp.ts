/**
 * Semantic MCP server for the AWS Inspector2 API (2020-06-08).
 *
 * Every OpenAPI operation becomes exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. The tool catalogue is derived from {@link ROUTES}, so the MCP
 * surface can never drift from the SDK surface.
 */
import { z } from "zod";
import { assertSafeInput } from "./security";
import { ROUTES, operationIdOf, type Route } from "./routes";
import { Inspector2Client } from "./transport";
import type { JsonObject } from "./models";
import {
  accountIdListSchema,
  accountIdSchema,
  aggregationRequestSchema,
  autoEnableSchema,
  coverageFilterCriteriaSchema,
  destinationSchema,
  encryptionResourceTypeSchema,
  filterArnSchema,
  filterCriteriaSchema,
  findingArnsSchema,
  maxResultsSchema,
  nextTokenSchema,
  reportIdSchema,
  resourceArnSchema,
  resourceFilterCriteriaSchema,
  resourceScanTypeSchema,
  scanTypeSchema,
  stringFilterSchema,
  tagsSchema,
  clientTokenSchema,
} from "./schemas";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Inspector2Client) => Promise<unknown>;
}

/** Field schemas of one tool's input envelope. */
type ToolFields = Readonly<Record<string, z.ZodTypeAny>>;

const listPaging: ToolFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

/**
 * Input envelope of every tool, keyed by operation ID.
 *
 * Fields are declared once per operation; the path and HTTP method are read
 * from {@link ROUTES}, so a row only carries what the route table cannot know.
 */
const TOOL_FIELDS: Readonly<Record<string, ToolFields>> = {
  AssociateMember: { accountId: accountIdSchema },
  BatchGetAccountStatus: { accountIds: accountIdListSchema.optional() },
  BatchGetCodeSnippet: { findingArns: findingArnsSchema },
  BatchGetFindingDetails: { findingArns: findingArnsSchema },
  BatchGetFreeTrialInfo: {
    accountIds: z
      .array(z.string().regex(/^[0-9]{12}$/))
      .min(1)
      .max(100)
      .describe("Account IDs to get free trial status for."),
  },
  BatchGetMemberEc2DeepInspectionStatus: { accountIds: accountIdListSchema.optional() },
  BatchUpdateMemberEc2DeepInspectionStatus: {
    accountIds: z
      .array(
        z.object({
          accountId: accountIdSchema,
          activateDeepInspection: z
            .boolean()
            .describe("TRUE activates deep inspection for the account, FALSE deactivates it."),
        })
      )
      .max(100)
      .describe("Member accounts whose deep inspection status changes."),
  },
  CancelFindingsReport: { reportId: reportIdSchema },
  CancelSbomExport: { reportId: reportIdSchema },
  CreateFilter: {
    action: z.enum(["NONE", "SUPPRESS"]).describe("Action applied to matching findings."),
    filterCriteria: filterCriteriaSchema.describe("Criteria used to match findings."),
    name: z.string().min(1).max(128).describe("Name of the filter."),
    description: z.string().min(1).max(512).optional().describe("Description of the filter."),
    reason: z.string().min(1).max(512).optional().describe("Reason for creating the filter."),
    tags: tagsSchema.optional(),
  },
  CreateFindingsReport: {
    reportFormat: z.enum(["CSV", "JSON"]).describe("Format to generate the report in."),
    s3Destination: destinationSchema,
    filterCriteria: filterCriteriaSchema
      .optional()
      .describe("Criteria applied to the findings included in the report."),
  },
  CreateSbomExport: {
    reportFormat: z.enum(["CYCLONEDX_1_4", "SPDX_2_3"]).describe("Output format of the SBOM report."),
    s3Destination: destinationSchema,
    resourceFilterCriteria: resourceFilterCriteriaSchema
      .optional()
      .describe("Resource criteria limiting what the SBOM report covers."),
  },
  DeleteFilter: { arn: filterArnSchema },
  DescribeOrganizationConfiguration: {},
  Disable: {
    accountIds: accountIdListSchema.optional(),
    resourceTypes: z.array(resourceScanTypeSchema).max(3).optional(),
  },
  DisableDelegatedAdminAccount: { delegatedAdminAccountId: accountIdSchema },
  DisassociateMember: { accountId: accountIdSchema },
  Enable: {
    resourceTypes: z
      .array(resourceScanTypeSchema)
      .min(1)
      .max(3)
      .describe("Resource scan types to enable."),
    accountIds: accountIdListSchema.optional(),
    clientToken: clientTokenSchema.optional(),
  },
  EnableDelegatedAdminAccount: {
    delegatedAdminAccountId: accountIdSchema,
    clientToken: clientTokenSchema.optional(),
  },
  GetConfiguration: {},
  GetDelegatedAdminAccount: {},
  GetEc2DeepInspectionConfiguration: {},
  GetEncryptionKey: {
    resourceType: encryptionResourceTypeSchema,
    scanType: scanTypeSchema,
  },
  GetFindingsReportStatus: { reportId: reportIdSchema.optional() },
  GetMember: { accountId: accountIdSchema },
  GetSbomExport: { reportId: reportIdSchema },
  ListAccountPermissions: {
    ...listPaging,
    service: z.enum(["EC2", "ECR", "LAMBDA"]).optional().describe("Service scan type."),
  },
  ListCoverage: {
    filterCriteria: coverageFilterCriteriaSchema.optional(),
    ...listPaging,
  },
  ListCoverageStatistics: {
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
  },
  ListDelegatedAdminAccounts: listPaging,
  ListFilters: {
    action: z.enum(["NONE", "SUPPRESS"]).optional().describe("Action the filter applies to."),
    arns: z.array(filterArnSchema).max(100).optional().describe("ARNs of the filters to list."),
    ...listPaging,
  },
  ListFindingAggregations: {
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
    ...listPaging,
  },
  ListFindings: {
    filterCriteria: filterCriteriaSchema.optional(),
    ...listPaging,
    sortCriteria: z
      .object({
        field: z.string().max(128).optional().describe("Finding field to sort by."),
        sortOrder: z.enum(["ASC", "DESC"]).optional().describe("Sort direction."),
      })
      .optional(),
  },
  ListMembers: {
    ...listPaging,
    onlyAssociated: z
      .boolean()
      .optional()
      .describe("List only currently associated members when true."),
  },
  ListTagsForResource: { resourceArn: resourceArnSchema },
  TagResource: { resourceArn: resourceArnSchema, tags: tagsSchema },
  ListUsageTotals: {
    accountIds: z
      .array(z.string().regex(/^[0-9]{12}$/))
      .min(1)
      .max(7000)
      .optional()
      .describe("Account IDs to retrieve usage totals for."),
    ...listPaging,
  },
  ResetEncryptionKey: {
    resourceType: encryptionResourceTypeSchema,
    scanType: scanTypeSchema,
  },
  SearchVulnerabilities: {
    filterCriteria: z.object({
      vulnerabilityIds: z
        .array(z.string().max(128))
        .min(1)
        .max(1)
        .optional()
        .describe("IDs of the vulnerabilities to search for."),
    }),
    nextToken: nextTokenSchema.optional(),
  },
  UntagResource: {
    resourceArn: resourceArnSchema,
    tagKeys: z.array(z.string().max(128)).min(1).max(50).describe("Tag keys to remove."),
  },
  UpdateConfiguration: {
    ecrConfiguration: z.object({
      rescanDuration: z
        .enum(["LIFETIME", "DAYS_30", "DAYS_180"])
        .optional()
        .describe("How long an ECR image stays actively scanned."),
    }),
  },
  UpdateEc2DeepInspectionConfiguration: {
    activateDeepInspection: z
      .boolean()
      .optional()
      .describe("TRUE activates deep inspection, FALSE deactivates it."),
    packagePaths: z.array(z.string().max(1024)).max(5).optional().describe("Custom paths to inspect."),
  },
  UpdateEncryptionKey: {
    kmsKeyId: z.string().min(1).max(2048).describe("KMS key ARN or ID used for encryption."),
    resourceType: encryptionResourceTypeSchema,
    scanType: scanTypeSchema,
  },
  UpdateFilter: {
    filterArn: filterArnSchema,
    action: z.enum(["NONE", "SUPPRESS"]).optional(),
    description: z.string().min(1).max(512).optional(),
    filterCriteria: filterCriteriaSchema.optional(),
    name: z.string().min(1).max(128).optional(),
    reason: z.string().min(1).max(512).optional(),
  },
  UpdateOrgEc2DeepInspectionConfiguration: {
    orgPackagePaths: z
      .array(z.string().max(1024))
      .max(5)
      .describe("Custom paths configured for the organization."),
  },
  UpdateOrganizationConfiguration: { autoEnable: autoEnableSchema },
};

let sharedClient: Inspector2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Inspector2Client {
  if (sharedClient === null) {
    sharedClient = new Inspector2Client();
  }
  return sharedClient;
}

/** Calls the SDK method installed for one route row. */
function invoke(
  client: Inspector2Client,
  name: string,
  mode: string,
  input: JsonObject
): Promise<unknown> {
  const methods = client as unknown as Record<string, (arg?: unknown) => Promise<unknown>>;
  const method = methods[name];
  if (method === undefined) {
    throw new Error(`Unknown SDK method: ${name}`);
  }
  return mode === "n" ? method.call(client) : method.call(client, input);
}

/** Builds one MCP tool from its route row and its field table. */
function defineTool([name, method, path, mode]: Route): McpTool {
  const operationId = operationIdOf(name);
  const fields = TOOL_FIELDS[operationId];
  if (fields === undefined) {
    throw new Error(`Missing MCP input schema for ${operationId}`);
  }
  const inputSchema = z.object(fields);
  return {
    name: operationId,
    description: `${operationId} on the AWS Inspector2 API (${method} ${path}).`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: Inspector2Client): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = inputSchema.parse(input) as JsonObject;
      return invoke(client ?? getSharedClient(), name, mode, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTES.map(defineTool);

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
