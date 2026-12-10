import { z } from "zod";
import {
  ApiError,
  SecurityAssessmentsClient,
  type SecurityAssessment,
  type SecurityAssessmentList,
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

/** Semantic MCP server exposing every operation of the assessments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-assessments-2019-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const resourceIdSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, e.g. subscriptions/{subscriptionId}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmss}."
  );
const assessmentNameSchema = z
  .string()
  .min(1)
  .describe("The Assessment Key - unique key for the assessment type.");
const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Scope of the query: a subscription (/subscriptions/{id}) or management group (/providers/Microsoft.Management/managementGroups/{name})."
  );

const assessmentStatusSchema = z
  .object({
    cause: z.string().optional().describe("Programmatic code for the cause of the assessment status."),
    code: z
      .string()
      .min(1)
      .describe("Programmatic code for the status of the assessment (Healthy, Unhealthy, NotApplicable)."),
    description: z.string().optional().describe("Human readable description of the assessment status."),
  })
  .strict();

const assessmentLinksSchema = z
  .object({
    azurePortalUri: z.string().optional().describe("Link to assessment in Azure Portal."),
  })
  .strict();

const resourceDetailsSchema = z
  .object({
    source: z
      .string()
      .min(1)
      .describe("The platform where the assessed resource resides (Azure or OnPremise)."),
  })
  .passthrough();

const securityAssessmentPropertiesSchema = z
  .object({
    additionalData: z
      .record(z.string())
      .optional()
      .describe("Additional data regarding the assessment."),
    displayName: z.string().optional().describe("User friendly display name of the assessment."),
    links: assessmentLinksSchema.optional().describe("Links relevant to the assessment."),
    resourceDetails: resourceDetailsSchema.describe("Details of the resource that was assessed."),
    status: assessmentStatusSchema.describe("The result of the assessment."),
  })
  .passthrough();

const securityAssessmentSchema: z.ZodType<SecurityAssessment> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: securityAssessmentPropertiesSchema
      .optional()
      .describe("Describes properties of an assessment."),
  })
  .strict();

const assessmentKeySchema = z
  .object({
    resourceId: resourceIdSchema,
    assessmentName: assessmentNameSchema,
  })
  .strict();

const getAssessmentSchema = z
  .object({
    resourceId: resourceIdSchema,
    assessmentName: assessmentNameSchema,
    expand: z
      .enum(["links", "metadata"])
      .optional()
      .describe("OData expand. Optional."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceId: resourceIdSchema,
    assessmentName: assessmentNameSchema,
    body: securityAssessmentSchema.describe("Calculated assessment on a pre-defined assessment metadata."),
  })
  .strict();

const listAssessmentsSchema = z.object({ scope: scopeSchema }).strict();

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
export function createMcpTools(client: SecurityAssessmentsClient): readonly McpTool[] {
  return [
    {
      name: "assessments_delete",
      description:
        "Deletes a security assessment on a resource. The assessment metadata must be predefined with the same name.",
      method: "DELETE",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_Delete",
      inputSchema: assessmentKeySchema,
      handler: (input) =>
        run(assessmentKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAssessment(parsed.resourceId, parsed.assessmentName);
          return null;
        }),
    },
    {
      name: "assessments_get",
      description: "Gets a security assessment on a scanned resource, optionally expanding links or metadata.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_Get",
      inputSchema: getAssessmentSchema,
      handler: (input) =>
        run(
          getAssessmentSchema,
          input,
          async (parsed): Promise<SecurityAssessment> =>
            client.getAssessment(parsed.resourceId, parsed.assessmentName, { expand: parsed.expand })
        ),
    },
    {
      name: "assessments_create_or_update",
      description:
        "Creates or updates a security assessment on a resource. The assessment metadata must be predefined with the same name.",
      method: "PUT",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<SecurityAssessment> =>
            client.createOrUpdateAssessment(parsed.resourceId, parsed.assessmentName, parsed.body)
        ),
    },
    {
      name: "assessments_list",
      description: "Gets security assessments on all scanned resources inside a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/assessments",
      operationId: "Assessments_List",
      inputSchema: listAssessmentsSchema,
      handler: (input) =>
        run(
          listAssessmentsSchema,
          input,
          async (parsed): Promise<SecurityAssessmentList> => client.listAssessments(parsed.scope)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityAssessmentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityAssessmentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityAssessmentsClient());
