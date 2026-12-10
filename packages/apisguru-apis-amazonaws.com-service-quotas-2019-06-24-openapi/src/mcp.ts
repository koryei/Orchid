/**
 * Semantic MCP server for the AWS Service Quotas API (2019-06-24).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ServiceQuotasClient,
  targetPath,
  type AssociateServiceQuotaTemplateRequest,
  type DeleteServiceQuotaIncreaseRequestFromTemplateRequest,
  type DisassociateServiceQuotaTemplateRequest,
  type GetAWSDefaultServiceQuotaRequest,
  type GetAssociationForServiceQuotaTemplateRequest,
  type GetRequestedServiceQuotaChangeRequest,
  type GetServiceQuotaIncreaseRequestFromTemplateRequest,
  type GetServiceQuotaRequest,
  type JsonObject,
  type ListAWSDefaultServiceQuotasRequest,
  type ListRequestedServiceQuotaChangeHistoryByQuotaRequest,
  type ListRequestedServiceQuotaChangeHistoryRequest,
  type ListServiceQuotaIncreaseRequestsInTemplateRequest,
  type ListServiceQuotasRequest,
  type ListServicesRequest,
  type ListTagsForResourceRequest,
  type PutServiceQuotaIncreaseRequestIntoTemplateRequest,
  type RequestServiceQuotaIncreaseRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
} from "./client";

const serviceCodeSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]{1,63}$/)
  .describe("The service identifier, for example ec2.");

const quotaCodeSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]{1,128}$/)
  .describe("The quota identifier, for example L-1216C47A.");

const awsRegionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z][a-zA-Z0-9-]{1,128}$/)
  .describe("The AWS region code, for example us-east-1.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws(-[\w]+)*:*:.+:[0-9]{12}:.+$/)
  .describe("The Amazon Resource Name (ARN) of the applied quota.");

const requestIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[0-9a-zA-Z][a-zA-Z0-9-]{1,128}$/)
  .describe("The ID of the quota increase request.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .regex(/^[a-zA-Z0-9/+]*={0,2}$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results per page, between 1 and 100.");

const requestStatusSchema = z
  .enum(["PENDING", "CASE_OPENED", "APPROVED", "DENIED", "CASE_CLOSED"])
  .describe("Status of the quota increase request.");

const quotaValueSchema = z
  .number()
  .min(0)
  .max(10000000000)
  .describe("The new, increased value for the quota.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Tag key: letters, digits, spaces and _ . : / = + - @.");

const tagValueSchema = z
  .string()
  .max(256)
  .describe("Optional tag value: letters, digits, spaces and _ . : / = + - @.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema })
  .strict()
  .describe("A tag key and value pair.");

const inputTagsSchema = z.array(tagSchema).min(1).describe("Tags to add to the resource.");

const inputTagKeysSchema = z
  .array(tagKeySchema)
  .min(1)
  .describe("The keys of the tags to remove from the resource.");

const optionalTagsContextSchema = z
  .array(tagSchema)
  .optional()
  .describe("Optional tag context forwarded with the request payload.");

const paginationSchema = {
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ServiceQuotasClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ServiceQuotasClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ServiceQuotasClient) => Promise<unknown>;
}

let sharedClient: ServiceQuotasClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ServiceQuotasClient {
  if (sharedClient === null) {
    sharedClient = new ServiceQuotasClient();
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
    handler: (input: unknown, client?: ServiceQuotasClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateServiceQuotaTemplate",
    description:
      "Associates your quota request template with your organization so new accounts inherit its quota increase requests.",
    method: "POST",
    path: targetPath("AssociateServiceQuotaTemplate"),
    inputSchema: z.object({ Tags: optionalTagsContextSchema }).strict(),
    handler: (input, client) =>
      client.associateServiceQuotaTemplate(input as AssociateServiceQuotaTemplateRequest),
  }),
  defineTool({
    name: "DeleteServiceQuotaIncreaseRequestFromTemplate",
    description:
      "Deletes the quota increase request for the specified quota from your quota request template.",
    method: "POST",
    path: targetPath("DeleteServiceQuotaIncreaseRequestFromTemplate"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema,
        QuotaCode: quotaCodeSchema,
        AwsRegion: awsRegionSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.deleteServiceQuotaIncreaseRequestFromTemplate(
        input as DeleteServiceQuotaIncreaseRequestFromTemplateRequest
      ),
  }),
  defineTool({
    name: "DisassociateServiceQuotaTemplate",
    description:
      "Disables your quota request template so its quota increase requests are no longer applied to new accounts.",
    method: "POST",
    path: targetPath("DisassociateServiceQuotaTemplate"),
    inputSchema: z.object({ Tags: optionalTagsContextSchema }).strict(),
    handler: (input, client) =>
      client.disassociateServiceQuotaTemplate(input as DisassociateServiceQuotaTemplateRequest),
  }),
  defineTool({
    name: "GetAWSDefaultServiceQuota",
    description:
      "Retrieves the default value for the specified quota. The default value does not reflect any quota increases.",
    method: "POST",
    path: targetPath("GetAWSDefaultServiceQuota"),
    inputSchema: z
      .object({ ServiceCode: serviceCodeSchema, QuotaCode: quotaCodeSchema })
      .strict(),
    handler: (input, client) =>
      client.getAWSDefaultServiceQuota(input as GetAWSDefaultServiceQuotaRequest),
  }),
  defineTool({
    name: "GetAssociationForServiceQuotaTemplate",
    description: "Retrieves the status of the association for the quota request template.",
    method: "POST",
    path: targetPath("GetAssociationForServiceQuotaTemplate"),
    inputSchema: z.object({ Tags: optionalTagsContextSchema }).strict(),
    handler: (input, client) =>
      client.getAssociationForServiceQuotaTemplate(
        input as GetAssociationForServiceQuotaTemplateRequest
      ),
  }),
  defineTool({
    name: "GetRequestedServiceQuotaChange",
    description: "Retrieves information about the specified quota increase request.",
    method: "POST",
    path: targetPath("GetRequestedServiceQuotaChange"),
    inputSchema: z.object({ RequestId: requestIdSchema }).strict(),
    handler: (input, client) =>
      client.getRequestedServiceQuotaChange(input as GetRequestedServiceQuotaChangeRequest),
  }),
  defineTool({
    name: "GetServiceQuota",
    description:
      "Retrieves the applied quota value for the specified quota. If only a default value is available, the quota is not retrieved.",
    method: "POST",
    path: targetPath("GetServiceQuota"),
    inputSchema: z
      .object({ ServiceCode: serviceCodeSchema, QuotaCode: quotaCodeSchema })
      .strict(),
    handler: (input, client) => client.getServiceQuota(input as GetServiceQuotaRequest),
  }),
  defineTool({
    name: "GetServiceQuotaIncreaseRequestFromTemplate",
    description:
      "Retrieves information about the specified quota increase request in your quota request template.",
    method: "POST",
    path: targetPath("GetServiceQuotaIncreaseRequestFromTemplate"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema,
        QuotaCode: quotaCodeSchema,
        AwsRegion: awsRegionSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.getServiceQuotaIncreaseRequestFromTemplate(
        input as GetServiceQuotaIncreaseRequestFromTemplateRequest
      ),
  }),
  defineTool({
    name: "ListAWSDefaultServiceQuotas",
    description:
      "Lists the default values for the quotas for the specified AWS service. Default values do not reflect quota increases.",
    method: "POST",
    path: targetPath("ListAWSDefaultServiceQuotas"),
    inputSchema: z.object({ ServiceCode: serviceCodeSchema, ...paginationSchema }).strict(),
    handler: (input, client) =>
      client.listAWSDefaultServiceQuotas(input as ListAWSDefaultServiceQuotasRequest),
  }),
  defineTool({
    name: "ListRequestedServiceQuotaChangeHistory",
    description: "Retrieves the quota increase requests for the specified service.",
    method: "POST",
    path: targetPath("ListRequestedServiceQuotaChangeHistory"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema.optional(),
        Status: requestStatusSchema.optional(),
        ...paginationSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.listRequestedServiceQuotaChangeHistory(
        input as ListRequestedServiceQuotaChangeHistoryRequest
      ),
  }),
  defineTool({
    name: "ListRequestedServiceQuotaChangeHistoryByQuota",
    description: "Retrieves the quota increase requests for the specified quota.",
    method: "POST",
    path: targetPath("ListRequestedServiceQuotaChangeHistoryByQuota"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema,
        QuotaCode: quotaCodeSchema,
        Status: requestStatusSchema.optional(),
        ...paginationSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.listRequestedServiceQuotaChangeHistoryByQuota(
        input as ListRequestedServiceQuotaChangeHistoryByQuotaRequest
      ),
  }),
  defineTool({
    name: "ListServiceQuotaIncreaseRequestsInTemplate",
    description: "Lists the quota increase requests in the specified quota request template.",
    method: "POST",
    path: targetPath("ListServiceQuotaIncreaseRequestsInTemplate"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema.optional(),
        AwsRegion: awsRegionSchema.optional(),
        ...paginationSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.listServiceQuotaIncreaseRequestsInTemplate(
        input as ListServiceQuotaIncreaseRequestsInTemplateRequest
      ),
  }),
  defineTool({
    name: "ListServiceQuotas",
    description:
      "Lists the applied quota values for the specified AWS service. Quotas without an applied value are not retrieved.",
    method: "POST",
    path: targetPath("ListServiceQuotas"),
    inputSchema: z.object({ ServiceCode: serviceCodeSchema, ...paginationSchema }).strict(),
    handler: (input, client) => client.listServiceQuotas(input as ListServiceQuotasRequest),
  }),
  defineTool({
    name: "ListServices",
    description: "Lists the names and codes for the services integrated with Service Quotas.",
    method: "POST",
    path: targetPath("ListServices"),
    inputSchema: z.object({ ...paginationSchema }).strict(),
    handler: (input, client) => client.listServices(input as ListServicesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of the tags assigned to the specified applied quota.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ ResourceARN: resourceArnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "PutServiceQuotaIncreaseRequestIntoTemplate",
    description: "Adds a quota increase request to your quota request template.",
    method: "POST",
    path: targetPath("PutServiceQuotaIncreaseRequestIntoTemplate"),
    inputSchema: z
      .object({
        QuotaCode: quotaCodeSchema,
        ServiceCode: serviceCodeSchema,
        AwsRegion: awsRegionSchema,
        DesiredValue: quotaValueSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.putServiceQuotaIncreaseRequestIntoTemplate(
        input as PutServiceQuotaIncreaseRequestIntoTemplateRequest
      ),
  }),
  defineTool({
    name: "RequestServiceQuotaIncrease",
    description: "Submits a quota increase request for the specified quota.",
    method: "POST",
    path: targetPath("RequestServiceQuotaIncrease"),
    inputSchema: z
      .object({
        ServiceCode: serviceCodeSchema,
        QuotaCode: quotaCodeSchema,
        DesiredValue: quotaValueSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.requestServiceQuotaIncrease(input as RequestServiceQuotaIncreaseRequest),
  }),
  defineTool({
    name: "TagResource",
    description:
      "Adds tags to the specified applied quota. You can include one or more tags to add to the quota.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({ ResourceARN: resourceArnSchema, Tags: inputTagsSchema }).strict(),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description:
      "Removes tags from the specified applied quota. You can specify one or more tags to remove.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({ ResourceARN: resourceArnSchema, TagKeys: inputTagKeysSchema }).strict(),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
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
  client?: ServiceQuotasClient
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
