/**
 * Semantic MCP server for the AWS Resource Groups Tagging API (2017-01-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ResourceGroupsTaggingClient,
  SERVICE_TARGET_PREFIX,
  type DescribeReportCreationInput,
  type GetComplianceSummaryInput,
  type GetResourcesInput,
  type GetTagKeysInput,
  type GetTagValuesInput,
  type JsonObject,
  type StartReportCreationInput,
  type TagResourcesInput,
  type UntagResourcesInput,
} from "./client";

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe(
    "Amazon Resource Name identifying a resource, e.g. arn:aws:ec2:us-east-1:123456789012:instance/i-0123456789abcdef0."
  );

const tagKeySchema = z.string().min(1).max(128).describe("Tag key.");

const tagValueSchema = z.string().max(256).describe("Tag value; may be empty.");

const paginationTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token returned by a previous call.");

const regionSchema = z.string().min(1).max(256).describe("AWS region name, e.g. us-east-1.");

const resourceTypeSchema = z
  .string()
  .max(256)
  .describe("Resource type in service[:resourceType] form, e.g. ec2:instance or s3.");

const tagFilterSchema = z
  .object({
    Key: tagKeySchema.optional(),
    Values: z
      .array(tagValueSchema)
      .max(20)
      .optional()
      .describe("Allowed values for the key; omit to match any value."),
  })
  .describe("Restricts the output to resources carrying matching tags.");

const groupBySchema = z
  .enum(["TARGET_ID", "REGION", "RESOURCE_TYPE"])
  .describe("Attribute used to group noncompliant resource counts.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ResourceGroupsTaggingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ResourceGroupsTaggingClient) => Promise<unknown>;
}

let sharedClient: ResourceGroupsTaggingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ResourceGroupsTaggingClient {
  if (sharedClient === null) {
    sharedClient = new ResourceGroupsTaggingClient();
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
    handler: (input: unknown, client?: ResourceGroupsTaggingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeReportCreation",
    description:
      "Describes the status of the StartReportCreation operation and where the report was stored.",
    method: "POST",
    path: targetPath("DescribeReportCreation"),
    inputSchema: z
      .object({})
      .describe("This operation takes no input parameters."),
    handler: (input, client) => client.describeReportCreation(input as DescribeReportCreationInput),
  }),
  defineTool({
    name: "GetComplianceSummary",
    description:
      "Returns a table that shows counts of resources that are noncompliant with their tag policies.",
    method: "POST",
    path: targetPath("GetComplianceSummary"),
    inputSchema: z
      .object({
        TargetIdFilters: z
          .array(z.string().min(6).max(68))
          .min(1)
          .max(100)
          .optional()
          .describe("Target identifiers, usually account IDs, to limit the output by."),
        RegionFilters: z
          .array(regionSchema)
          .min(1)
          .max(100)
          .optional()
          .describe("Regions to limit the output to."),
        ResourceTypeFilters: z
          .array(resourceTypeSchema)
          .optional()
          .describe("Resource types to include in the counts."),
        TagKeyFilters: z
          .array(tagKeySchema)
          .min(1)
          .max(50)
          .optional()
          .describe("Only count resources that carry these tag keys."),
        GroupBy: z
          .array(groupBySchema)
          .optional()
          .describe("Attributes to group the noncompliant counts by."),
        MaxResults: z
          .number()
          .int()
          .min(1)
          .max(1000)
          .optional()
          .describe("Maximum number of results per page."),
        PaginationToken: paginationTokenSchema.optional(),
      })
      .describe("Filters, grouping and pagination for the compliance summary."),
    handler: (input, client) => client.getComplianceSummary(input as GetComplianceSummaryInput),
  }),
  defineTool({
    name: "GetResources",
    description:
      "Returns all the tagged or previously tagged resources in the specified region, optionally filtered by tag, resource type or ARN.",
    method: "POST",
    path: targetPath("GetResources"),
    inputSchema: z
      .object({
        PaginationToken: paginationTokenSchema.optional(),
        TagFilters: z
          .array(tagFilterSchema)
          .max(50)
          .optional()
          .describe("Only return resources matching every supplied tag filter."),
        ResourcesPerPage: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe("Maximum number of resources per page."),
        TagsPerPage: z
          .number()
          .int()
          .min(100)
          .max(500)
          .optional()
          .describe("Limit on the number of tags returned per page."),
        ResourceTypeFilters: z
          .array(resourceTypeSchema)
          .max(100)
          .optional()
          .describe("Resource types to include in the response."),
        IncludeComplianceDetails: z
          .boolean()
          .optional()
          .describe("Include tag policy compliance details for each resource."),
        ExcludeCompliantResources: z
          .boolean()
          .optional()
          .describe("Exclude resources that are compliant with the tag policy."),
        ResourceARNList: z
          .array(resourceArnSchema)
          .min(1)
          .max(100)
          .optional()
          .describe("ARNs of resources whose tag data you want to retrieve."),
      })
      .describe("Filters and pagination for resource tag mappings."),
    handler: (input, client) => client.getResources(input as GetResourcesInput),
  }),
  defineTool({
    name: "GetTagKeys",
    description: "Returns all tag keys currently in use in the specified region for the account.",
    method: "POST",
    path: targetPath("GetTagKeys"),
    inputSchema: z
      .object({ PaginationToken: paginationTokenSchema.optional() })
      .describe("Pagination token from a previous GetTagKeys response."),
    handler: (input, client) => client.getTagKeys(input as GetTagKeysInput),
  }),
  defineTool({
    name: "GetTagValues",
    description:
      "Returns all tag values for the specified key that are used in the specified region for the account.",
    method: "POST",
    path: targetPath("GetTagValues"),
    inputSchema: z
      .object({
        PaginationToken: paginationTokenSchema.optional(),
        Key: tagKeySchema.describe("Tag key whose values you want to list."),
      })
      .describe("Tag key to expand, with optional pagination."),
    handler: (input, client) => client.getTagValues(input as GetTagValuesInput),
  }),
  defineTool({
    name: "StartReportCreation",
    description:
      "Generates a report listing all tagged resources across the organization and their tag policy compliance.",
    method: "POST",
    path: targetPath("StartReportCreation"),
    inputSchema: z
      .object({
        S3Bucket: z
          .string()
          .min(3)
          .max(63)
          .regex(/^[a-z0-9.-]*$/)
          .describe("Name of the Amazon S3 bucket where the report will be stored."),
      })
      .describe("Destination bucket for the generated compliance report."),
    handler: (input, client) => client.startReportCreation(input as StartReportCreationInput),
  }),
  defineTool({
    name: "TagResources",
    description: "Applies one or more tags to the specified resources.",
    method: "POST",
    path: targetPath("TagResources"),
    inputSchema: z
      .object({
        ResourceARNList: z
          .array(resourceArnSchema)
          .min(1)
          .max(20)
          .describe("ARNs of the resources that you want to apply tags to."),
        Tags: z
          .record(tagValueSchema)
          .describe("Tags to add, as a map of tag key to tag value."),
      })
      .describe("Resources to tag and the tags to apply."),
    handler: (input, client) => client.tagResources(input as TagResourcesInput),
  }),
  defineTool({
    name: "UntagResources",
    description: "Removes the specified tags from the specified resources.",
    method: "POST",
    path: targetPath("UntagResources"),
    inputSchema: z
      .object({
        ResourceARNList: z
          .array(resourceArnSchema)
          .min(1)
          .max(20)
          .describe("ARNs of the resources that you want to remove tags from."),
        TagKeys: z
          .array(tagKeySchema)
          .min(1)
          .max(50)
          .describe("Tag keys that you want to remove from the specified resources."),
      })
      .describe("Resources to untag and the tag keys to remove."),
    handler: (input, client) => client.untagResources(input as UntagResourcesInput),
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
  client?: ResourceGroupsTaggingClient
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
