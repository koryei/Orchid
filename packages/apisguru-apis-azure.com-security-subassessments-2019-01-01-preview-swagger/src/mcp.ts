import { z } from "zod";
import {
  ApiError,
  SubAssessmentsClient,
  type AssessedResourceType,
  type SecuritySubAssessment,
  type SecuritySubAssessmentList,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every sub-assessment operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-subassessments-2019-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query: a subscription (/subscriptions/<id>) or a management group (/providers/Microsoft.Management/managementGroups/<name>)."
  );
const assessmentNameSchema = z.string().min(1).describe("The assessment key - unique key for the assessment type.");
const subAssessmentNameSchema = z
  .string()
  .min(1)
  .describe("The sub-assessment key - unique key for the sub-assessment type.");

const listSchema = z
  .object({
    scope: scopeSchema,
    assessmentName: assessmentNameSchema,
  })
  .strict();

const getSchema = z
  .object({
    scope: scopeSchema,
    assessmentName: assessmentNameSchema,
    subAssessmentName: subAssessmentNameSchema,
  })
  .strict();

const listAllSchema = z.object({ scope: scopeSchema }).strict();

const assessedResourceTypeSchema: z.ZodType<AssessedResourceType> = z.enum([
  "SqlServerVulnerability",
  "ContainerRegistryVulnerability",
  "ServerVulnerability",
]);

const cveSchema = z
  .object({
    link: z.string().optional().describe("Link url."),
    title: z.string().optional().describe("CVE title."),
  })
  .strict();

const cvssSchema = z
  .object({
    base: z.number().optional().describe("CVSS base."),
  })
  .strict();

const vendorReferenceSchema = z
  .object({
    link: z.string().optional().describe("Link url."),
    title: z.string().optional().describe("Link title."),
  })
  .strict();

const additionalDataSchema = z
  .object({
    assessedResourceType: assessedResourceTypeSchema.describe("Sub-assessment resource type."),
    cve: z.array(cveSchema).optional().describe("List of CVEs."),
    cvss: z.record(cvssSchema).optional().describe("Dictionary from cvss version to cvss details object."),
    imageDigest: z.string().optional().describe("Digest of the vulnerable image."),
    patchable: z.boolean().optional().describe("Indicates whether a patch is available or not."),
    publishedTime: z.string().optional().describe("Published time."),
    repositoryName: z.string().optional().describe("Name of the repository which the vulnerable image belongs to."),
    threat: z.string().optional().describe("Threat name."),
    type: z.string().optional().describe("Vulnerability type."),
    query: z.string().optional().describe("The T-SQL query that performs the particular check."),
    vendorReferences: z.array(vendorReferenceSchema).optional().describe("Vendor references."),
  })
  .strict();

const resourceDetailsSchema = z
  .object({
    id: z.string().optional().describe("Azure resource ID."),
    source: z.enum(["Azure", "OnPremise"]).describe("The platform where the assessed resource resides."),
  })
  .strict();

const subAssessmentStatusSchema = z
  .object({
    cause: z.string().optional().describe("Programmatic code for the cause of the assessment status."),
    code: z.enum(["Healthy", "Unhealthy", "NotApplicable"]).optional().describe("Status code."),
    description: z.string().optional().describe("Human readable description of the assessment status."),
    severity: z.enum(["Low", "Medium", "High"]).optional().describe("The sub-assessment severity level."),
  })
  .strict();

const subAssessmentPropertiesSchema = z
  .object({
    additionalData: additionalDataSchema.optional().describe("Details of the sub-assessment."),
    category: z.string().optional().describe("Category of the sub-assessment."),
    description: z.string().optional().describe("Human readable description of the assessment status."),
    displayName: z.string().optional().describe("User friendly display name of the sub-assessment."),
    id: z.string().optional().describe("Vulnerability ID."),
    impact: z.string().optional().describe("Description of the impact of this sub-assessment."),
    remediation: z.string().optional().describe("Information on how to remediate this sub-assessment."),
    resourceDetails: resourceDetailsSchema.optional().describe("Details of the resource that was assessed."),
    status: subAssessmentStatusSchema.optional().describe("Status of the sub-assessment."),
    timeGenerated: z.string().optional().describe("Date and time the sub-assessment was generated."),
  })
  .strict();

const securitySubAssessmentSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: subAssessmentPropertiesSchema.optional().describe("Properties of the sub-assessment."),
  })
  .strict();

const securitySubAssessmentListSchema = z
  .object({
    nextLink: z.string().optional().describe("The URI to fetch the next page."),
    value: z.array(securitySubAssessmentSchema).optional().describe("List of security sub-assessments."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SubAssessmentsClient): readonly McpTool[] {
  return [
    {
      name: "sub_assessments_list",
      description:
        "Get security sub-assessments on all your scanned resources inside a scope for a given assessment.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/assessments/{assessmentName}/subAssessments",
      operationId: "SubAssessments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<SecuritySubAssessmentList> => client.list(parsed.scope, parsed.assessmentName)
        ),
    },
    {
      name: "sub_assessments_get",
      description: "Get a security sub-assessment on your scanned resource.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/assessments/{assessmentName}/subAssessments/{subAssessmentName}",
      operationId: "SubAssessments_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<SecuritySubAssessment> =>
            client.get(parsed.scope, parsed.assessmentName, parsed.subAssessmentName)
        ),
    },
    {
      name: "sub_assessments_list_all",
      description: "Get security sub-assessments on all your scanned resources inside a subscription scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/subAssessments",
      operationId: "SubAssessments_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<SecuritySubAssessmentList> => client.listAll(parsed.scope)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SubAssessmentsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SubAssessmentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SubAssessmentsClient());
