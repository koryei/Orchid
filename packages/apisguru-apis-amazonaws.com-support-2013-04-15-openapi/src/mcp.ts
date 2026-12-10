/**
 * Semantic MCP server for AWS Support (API version 2013-04-15).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { SupportClient, TARGET_PATH, type JsonObject } from "./client";

const caseIdSchema = z
  .string()
  .min(1)
  .describe("The support case ID, for example case-12345678910-2013-c4c1d2bf33c5cf47.");

const languageSchema = z
  .string()
  .describe("The ISO 639-1 language code, for example en, zh, ja or ko.");

const serviceCodeSchema = z
  .string()
  .max(100)
  .describe("The AWS service code, as returned by DescribeServices.");

const categoryCodeSchema = z
  .string()
  .max(100)
  .describe("The category code for the support case, as returned by DescribeServices.");

const issueTypeSchema = z
  .string()
  .describe("The issue type: customer-service or technical.");

const communicationBodySchema = z
  .string()
  .min(1)
  .max(8000)
  .describe("The body of the communication to add to the support case.");

const attachmentSchema = z
  .object({
    fileName: z.string().describe("The name of the attachment file.").optional(),
    data: z
      .string()
      .describe("The base64-encoded contents of the attachment file.")
      .optional(),
  })
  .describe("An attachment to a case communication: file name and content.");

const attachmentsSchema = z
  .array(attachmentSchema)
  .describe("One or more attachments; up to three per set, 5 MB each.");

const attachmentSetIdSchema = z
  .string()
  .describe("The ID of an attachment set created by AddAttachmentsToSet.");

const attachmentIdSchema = z
  .string()
  .describe("The ID of the attachment to return.");

const ccEmailAddressListSchema = z
  .array(z.string().describe("An email address to copy on the case communication."))
  .max(10)
  .describe("Up to 10 email addresses to CC on the communication.");

const caseIdListSchema = z
  .array(caseIdSchema)
  .max(100)
  .describe("Up to 100 support case IDs to return.");

const nextTokenSchema = z
  .string()
  .describe("A resumption point for pagination returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(10)
  .max(100)
  .describe("The maximum number of results to return before paginating.");

const checkIdSchema = z
  .string()
  .describe("The unique identifier for the Trusted Advisor check.");

const checkIdListSchema = z
  .array(checkIdSchema)
  .describe("The IDs of the Trusted Advisor checks.");

const BooleanStringSchema = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .describe("A boolean flag, accepted as a boolean or the string true/false.");

const trustAdvLanguageSchema = z
  .string()
  .describe("The ISO 639-1 language code for check names and results, for example en.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SupportClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SupportClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: SupportClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SupportClient {
  if (sharedClient === null) {
    sharedClient = new SupportClient();
  }
  return sharedClient;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SupportClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddAttachmentsToSet",
    description:
      "Adds one or more attachments to an attachment set, creating the set when no ID is given.",
    inputSchema: z.object({
      attachmentSetId: attachmentSetIdSchema
        .describe("The ID of the set to add to; a new set is created when omitted.")
        .optional(),
      attachments: attachmentsSchema,
    }),
  }),
  defineTool({
    name: "AddCommunicationToCase",
    description: "Adds additional customer communication to an AWS Support case.",
    inputSchema: z.object({
      caseId: caseIdSchema.optional(),
      communicationBody: communicationBodySchema,
      ccEmailAddresses: ccEmailAddressListSchema.optional(),
      attachmentSetId: attachmentSetIdSchema
        .describe("The ID of a set of attachments for this communication.")
        .optional(),
    }),
  }),
  defineTool({
    name: "CreateCase",
    description: "Creates a case in the AWS Support Center and returns the case number.",
    inputSchema: z.object({
      subject: z.string().describe("The title of the support case."),
      serviceCode: serviceCodeSchema.optional(),
      severityCode: z
        .string()
        .describe("The urgency of the case, as returned by DescribeSeverityLevels.")
        .optional(),
      categoryCode: categoryCodeSchema.optional(),
      communicationBody: communicationBodySchema.describe("The text describing the issue."),
      ccEmailAddresses: ccEmailAddressListSchema
        .describe("Email addresses Support copies on case correspondence.")
        .optional(),
      language: languageSchema.optional(),
      issueType: issueTypeSchema.optional(),
      attachmentSetId: attachmentSetIdSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeAttachment",
    description: "Returns the attachment, content and file name, that has the specified ID.",
    inputSchema: z.object({
      attachmentId: attachmentIdSchema,
    }),
  }),
  defineTool({
    name: "DescribeCases",
    description:
      "Returns cases selected by case ID or by date range, with an optional nextToken.",
    inputSchema: z.object({
      caseIdList: caseIdListSchema.optional(),
      displayId: z.string().describe("The ID shown in the Support Center UI.").optional(),
      afterTime: z.string().describe("The start date for a filtered date search.").optional(),
      beforeTime: z.string().describe("The end date for a filtered date search.").optional(),
      includeResolvedCases: BooleanStringSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      language: languageSchema.optional(),
      includeCommunications: BooleanStringSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeCommunications",
    description: "Returns communications and attachments for one or more support cases.",
    inputSchema: z.object({
      caseId: caseIdSchema,
      beforeTime: z.string().describe("The end date for a filtered date search.").optional(),
      afterTime: z.string().describe("The start date for a filtered date search.").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeCreateCaseOptions",
    description:
      "Returns CreateCaseOption types with the supported hours and language availability.",
    inputSchema: z.object({
      issueType: issueTypeSchema,
      serviceCode: serviceCodeSchema,
      language: languageSchema,
      categoryCode: categoryCodeSchema,
    }),
  }),
  defineTool({
    name: "DescribeServices",
    description: "Returns the AWS services and the categories defined for each service.",
    inputSchema: z.object({
      serviceCodeList: z
        .array(z.string())
        .max(100)
        .describe("A list of service codes to describe.")
        .optional(),
      language: languageSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeSeverityLevels",
    description: "Returns the severity levels that can be assigned to a support case.",
    inputSchema: z.object({
      language: languageSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeSupportedLanguages",
    description:
      "Returns the supported languages for a category code, issue type and service code.",
    inputSchema: z.object({
      issueType: z
        .string()
        .min(9)
        .max(22)
        .describe("The issue type: customer-service or technical."),
      serviceCode: serviceCodeSchema,
      categoryCode: categoryCodeSchema,
    }),
  }),
  defineTool({
    name: "DescribeTrustedAdvisorCheckRefreshStatuses",
    description: "Returns the refresh status of the Trusted Advisor checks with the given IDs.",
    inputSchema: z.object({
      checkIds: checkIdListSchema,
    }),
  }),
  defineTool({
    name: "DescribeTrustedAdvisorCheckResult",
    description: "Returns the results of the Trusted Advisor check with the specified ID.",
    inputSchema: z.object({
      checkId: checkIdSchema,
      language: trustAdvLanguageSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeTrustedAdvisorCheckSummaries",
    description: "Returns the Trusted Advisor check summaries for the specified check IDs.",
    inputSchema: z.object({
      checkIds: checkIdListSchema,
    }),
  }),
  defineTool({
    name: "DescribeTrustedAdvisorChecks",
    description: "Returns information about all available Trusted Advisor checks.",
    inputSchema: z.object({
      language: trustAdvLanguageSchema,
    }),
  }),
  defineTool({
    name: "RefreshTrustedAdvisorCheck",
    description: "Refreshes the Trusted Advisor check with the specified ID.",
    inputSchema: z.object({
      checkId: checkIdSchema,
    }),
  }),
  defineTool({
    name: "ResolveCase",
    description: "Resolves a support case and returns its initial and final status.",
    inputSchema: z.object({
      caseId: caseIdSchema.optional(),
    }),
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
  client?: SupportClient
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
