import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-security-assessments-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const resourceId = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, e.g. subscriptions/{sub}/resourceGroups/myRg/providers/Microsoft.Compute/virtualMachineScaleSets/vmss2"
  );
const scope = z
  .string()
  .min(1)
  .describe("Scope of the query: a subscription or a management group path");
const assessmentName = z.string().min(1).describe("The assessment key - unique key for the assessment type");
const expand = z
  .enum(["links", "metadata"])
  .optional()
  .describe("OData expand. Optional. 'links' adds portal links, 'metadata' adds assessment metadata");

const assessmentStatus = z
  .object({
    cause: z.string().optional().describe("Programmatic code for the cause of the assessment status"),
    code: z
      .enum(["Healthy", "Unhealthy", "NotApplicable"])
      .describe("Programmatic code for the status of the assessment"),
    description: z.string().optional().describe("Human readable description of the assessment status"),
  })
  .strict();

const resourceDetails = z
  .object({
    source: z.enum(["Azure", "OnPremise"]).describe("The platform where the assessed resource resides"),
  })
  .describe("Details of the resource that was assessed")
  .passthrough();

const assessmentMetadata = z
  .object({
    assessmentType: z.enum(["BuiltIn", "CustomPolicy", "CustomerManaged", "VerifiedPartner"]).optional(),
    category: z.array(z.enum(["Compute", "Networking", "Data", "IdentityAndAccess", "IoT"])).optional(),
    description: z.string().optional(),
    displayName: z.string().min(1),
    implementationEffort: z.enum(["Low", "Moderate", "High"]).optional(),
    partnerData: z
      .object({
        partnerName: z.string().optional(),
        productName: z.string().optional(),
        secret: z.string().optional(),
      })
      .strict()
      .optional(),
    policyDefinitionId: z.string().optional(),
    preview: z.boolean().optional(),
    remediationDescription: z.string().optional(),
    severity: z.enum(["Low", "Medium", "High"]),
    threats: z
      .array(
        z.enum([
          "accountBreach",
          "dataExfiltration",
          "dataSpillage",
          "maliciousInsider",
          "elevationOfPrivilege",
          "threatResistance",
          "missingCoverage",
          "denialOfService",
        ])
      )
      .optional(),
    userImpact: z.enum(["Low", "Moderate", "High"]).optional(),
  })
  .strict();

const securityAssessment = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        additionalData: z.record(z.string()).optional().describe("Additional data regarding the assessment"),
        displayName: z.string().optional().describe("User friendly display name of the assessment"),
        links: z.object({ azurePortalUri: z.string().optional() }).strict().optional(),
        metadata: assessmentMetadata.optional(),
        partnersData: z.object({ secret: z.string().optional() }).strict().optional(),
        resourceDetails,
        status: assessmentStatus,
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Calculated assessment on a pre-defined assessment metadata");

const resourceIdAssessmentSchema = z.object({ resourceId, assessmentName }).strict();
const getAssessmentSchema = z.object({ resourceId, assessmentName, expand }).strict();
const createOrUpdateSchema = z
  .object({ resourceId, assessmentName, body: securityAssessment })
  .strict();
const listAssessmentsSchema = z.object({ scope }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "assessments_delete",
      description:
        "Delete a security assessment on your resource. The assessment metadata must be predefined with the same name before inserting the assessment result.",
      method: "DELETE",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_Delete",
      inputSchema: resourceIdAssessmentSchema,
      handler: (input) =>
        run(resourceIdAssessmentSchema, input, async (parsed): Promise<void> => {
          await client.deleteAssessment({ resourceId: parsed.resourceId, assessmentName: parsed.assessmentName });
        }),
    },
    {
      name: "assessments_get",
      description:
        "Get a security assessment on your scanned resource, optionally expanding links or metadata.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_Get",
      inputSchema: getAssessmentSchema,
      handler: (input) =>
        run(getAssessmentSchema, input, async (parsed): Promise<SecurityAssessment> =>
          client.getAssessment({
            resourceId: parsed.resourceId,
            assessmentName: parsed.assessmentName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "assessments_create_or_update",
      description:
        "Create a security assessment on your resource. The assessment metadata must be predefined with the same name before inserting the assessment result.",
      method: "PUT",
      path: "/{resourceId}/providers/Microsoft.Security/assessments/{assessmentName}",
      operationId: "Assessments_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SecurityAssessment> =>
          client.createOrUpdateAssessment({
            resourceId: parsed.resourceId,
            assessmentName: parsed.assessmentName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "assessments_list",
      description: "Get security assessments on all your scanned resources inside a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Security/assessments",
      operationId: "Assessments_List",
      inputSchema: listAssessmentsSchema,
      handler: (input) =>
        run(listAssessmentsSchema, input, async (parsed): Promise<SecurityAssessmentList> =>
          client.listAssessments({ scope: parsed.scope })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
