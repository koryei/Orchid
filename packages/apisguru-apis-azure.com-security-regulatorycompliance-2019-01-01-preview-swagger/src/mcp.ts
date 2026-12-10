import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type RegulatoryComplianceAssessment,
  type RegulatoryComplianceAssessmentList,
  type RegulatoryComplianceControl,
  type RegulatoryComplianceControlList,
  type RegulatoryComplianceStandard,
  type RegulatoryComplianceStandardList,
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

/** Semantic MCP server exposing every operation of the Regulatory Compliance RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-regulatorycompliance-2019-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const STANDARDS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Security/regulatoryComplianceStandards";
const STANDARD_PATH = `${STANDARDS_PATH}/{regulatoryComplianceStandardName}`;
const CONTROLS_PATH = `${STANDARD_PATH}/regulatoryComplianceControls`;
const CONTROL_PATH = `${CONTROLS_PATH}/{regulatoryComplianceControlName}`;
const ASSESSMENTS_PATH = `${CONTROL_PATH}/regulatoryComplianceAssessments`;
const ASSESSMENT_PATH = `${ASSESSMENTS_PATH}/{regulatoryComplianceAssessmentName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-01-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription ID (GUID) that uniquely identifies the subscription");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression, optional");

const standardNameSchema = z
  .string()
  .min(1)
  .describe("Name of the regulatory compliance standard object");

const controlNameSchema = z
  .string()
  .min(1)
  .describe("Name of the regulatory compliance control object");

const assessmentNameSchema = z
  .string()
  .min(1)
  .describe("Name of the regulatory compliance assessment object");

const standardsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const standardGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regulatoryComplianceStandardName: standardNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controlsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regulatoryComplianceStandardName: standardNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const controlGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regulatoryComplianceStandardName: standardNameSchema,
    regulatoryComplianceControlName: controlNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assessmentsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regulatoryComplianceStandardName: standardNameSchema,
    regulatoryComplianceControlName: controlNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assessmentGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regulatoryComplianceStandardName: standardNameSchema,
    regulatoryComplianceControlName: controlNameSchema,
    regulatoryComplianceAssessmentName: assessmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "regulatory_compliance_standards_list",
      description:
        "Supported regulatory compliance standards details and state from GET " + `${STANDARDS_PATH}.`,
      method: "GET",
      path: STANDARDS_PATH,
      operationId: "RegulatoryComplianceStandards_List",
      inputSchema: standardsListSchema,
      handler: (input) =>
        run(
          standardsListSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceStandardList> =>
            client.regulatoryComplianceStandardsList({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "regulatory_compliance_standards_get",
      description:
        "Supported regulatory compliance details state for the selected standard from GET " +
        `${STANDARD_PATH}.`,
      method: "GET",
      path: STANDARD_PATH,
      operationId: "RegulatoryComplianceStandards_Get",
      inputSchema: standardGetSchema,
      handler: (input) =>
        run(
          standardGetSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceStandard> =>
            client.regulatoryComplianceStandardsGet({
              subscriptionId: parsed.subscriptionId,
              regulatoryComplianceStandardName: parsed.regulatoryComplianceStandardName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "regulatory_compliance_controls_list",
      description:
        "All supported regulatory compliance controls details and state for the selected standard from GET " +
        `${CONTROLS_PATH}.`,
      method: "GET",
      path: CONTROLS_PATH,
      operationId: "RegulatoryComplianceControls_List",
      inputSchema: controlsListSchema,
      handler: (input) =>
        run(
          controlsListSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceControlList> =>
            client.regulatoryComplianceControlsList({
              subscriptionId: parsed.subscriptionId,
              regulatoryComplianceStandardName: parsed.regulatoryComplianceStandardName,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "regulatory_compliance_controls_get",
      description:
        "Selected regulatory compliance control details and state from GET " + `${CONTROL_PATH}.`,
      method: "GET",
      path: CONTROL_PATH,
      operationId: "RegulatoryComplianceControls_Get",
      inputSchema: controlGetSchema,
      handler: (input) =>
        run(
          controlGetSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceControl> =>
            client.regulatoryComplianceControlsGet({
              subscriptionId: parsed.subscriptionId,
              regulatoryComplianceStandardName: parsed.regulatoryComplianceStandardName,
              regulatoryComplianceControlName: parsed.regulatoryComplianceControlName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "regulatory_compliance_assessments_list",
      description:
        "Details and state of assessments mapped to the selected regulatory compliance control from GET " +
        `${ASSESSMENTS_PATH}.`,
      method: "GET",
      path: ASSESSMENTS_PATH,
      operationId: "RegulatoryComplianceAssessments_List",
      inputSchema: assessmentsListSchema,
      handler: (input) =>
        run(
          assessmentsListSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceAssessmentList> =>
            client.regulatoryComplianceAssessmentsList({
              subscriptionId: parsed.subscriptionId,
              regulatoryComplianceStandardName: parsed.regulatoryComplianceStandardName,
              regulatoryComplianceControlName: parsed.regulatoryComplianceControlName,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "regulatory_compliance_assessments_get",
      description:
        "Supported regulatory compliance details and state for the selected assessment from GET " +
        `${ASSESSMENT_PATH}.`,
      method: "GET",
      path: ASSESSMENT_PATH,
      operationId: "RegulatoryComplianceAssessments_Get",
      inputSchema: assessmentGetSchema,
      handler: (input) =>
        run(
          assessmentGetSchema,
          input,
          async (parsed): Promise<RegulatoryComplianceAssessment> =>
            client.regulatoryComplianceAssessmentsGet({
              subscriptionId: parsed.subscriptionId,
              regulatoryComplianceStandardName: parsed.regulatoryComplianceStandardName,
              regulatoryComplianceControlName: parsed.regulatoryComplianceControlName,
              regulatoryComplianceAssessmentName: parsed.regulatoryComplianceAssessmentName,
              apiVersion: parsed.apiVersion,
            })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
