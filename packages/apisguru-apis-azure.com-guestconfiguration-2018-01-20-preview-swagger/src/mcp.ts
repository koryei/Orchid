import { z } from "zod";
import {
  ApiError,
  GuestConfigurationClient,
  type GuestConfigurationAssignment,
  type GuestConfigurationAssignmentReport,
  type GuestConfigurationAssignmentReportList,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Guest Configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-guestconfiguration-2018-01-20-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ASSIGNMENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group name of the virtual machine.");
const vmNameSchema = z.string().min(1).describe("The name of the virtual machine.");
const assignmentNameSchema = z
  .string()
  .min(1)
  .describe("The guest configuration assignment name.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vmName: vmNameSchema,
  guestConfigurationAssignmentName: assignmentNameSchema,
};

const configurationParameterListSchema: z.ZodType<{
  value?: readonly { name?: string; value?: string }[];
}> = z
  .object({
    value: z
      .array(
        z
          .object({
            name: z.string().optional().describe("Name of the configuration parameter."),
            value: z.string().optional().describe("Value of the configuration parameter."),
          })
          .strict()
      )
      .optional()
      .describe("The configuration parameters."),
  })
  .strict();

const guestConfigurationNavigationSchema = z
  .object({
    configurationParameter: configurationParameterListSchema
      .optional()
      .describe("The configuration parameters of the guest configuration."),
    kind: z.string().optional().describe("Kind of the guest configuration, for example DSC."),
    name: z.string().optional().describe("Name of the guest configuration."),
    type: z.string().optional().describe("Type of the guest configuration."),
  })
  .strict();

const assignmentBodySchema: z.ZodType<GuestConfigurationAssignment> = z
  .object({
    id: z.string().optional().describe("ARM resource id of the guest configuration assignment."),
    location: z.string().optional().describe("Region where the VM is located."),
    name: z.string().optional().describe("Name of the guest configuration assignment."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        assignmentHash: z.string().optional().describe("Combined hash of package and parameters."),
        complianceReason: z.string().optional().describe("Reason for the compliance status."),
        complianceStatus: z.string().optional().describe("Compliance status of the assignment."),
        guestConfiguration: guestConfigurationNavigationSchema
          .optional()
          .describe("The guest configuration artifact details."),
        latestReportId: z.string().optional().describe("Id of the latest report."),
        location: z.string().optional().describe("Region where the VM is located."),
        provisioningState: z.string().optional().describe("The provisioning state."),
      })
      .strict()
      .optional()
      .describe("Properties of the guest configuration assignment object."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const assignmentScopeSchema = z.object(scopeShape).strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    body: assignmentBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const reportScopeSchema = z
  .object({
    ...scopeShape,
    reportId: z.string().min(1).describe("The GUID for the guest configuration assignment report."),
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
export function createMcpTools(client: GuestConfigurationClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available GuestConfiguration REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.GuestConfiguration/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "guest_configuration_assignments_get",
      description: "Get information about a guest configuration assignment.",
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "GuestConfigurationAssignments_Get",
      inputSchema: assignmentScopeSchema,
      handler: (input) =>
        run(
          assignmentScopeSchema,
          input,
          async (parsed): Promise<GuestConfigurationAssignment> => client.getAssignment(parsed)
        ),
    },
    {
      name: "guest_configuration_assignments_create_or_update",
      description: "Creates an association between a VM and guest configuration.",
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "GuestConfigurationAssignments_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<GuestConfigurationAssignment> =>
            client.createOrUpdateAssignment(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                vmName: parsed.vmName,
                guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "guest_configuration_assignment_reports_list",
      description: "List all reports for the guest configuration assignment, latest report first.",
      method: "GET",
      path: `${ASSIGNMENT_PATH}/reports`,
      operationId: "GuestConfigurationAssignmentReports_List",
      inputSchema: assignmentScopeSchema,
      handler: (input) =>
        run(
          assignmentScopeSchema,
          input,
          async (parsed): Promise<GuestConfigurationAssignmentReportList> => client.listReports(parsed)
        ),
    },
    {
      name: "guest_configuration_assignment_reports_get",
      description: "Get a report for the guest configuration assignment, by reportId.",
      method: "GET",
      path: `${ASSIGNMENT_PATH}/reports/{reportId}`,
      operationId: "GuestConfigurationAssignmentReports_Get",
      inputSchema: reportScopeSchema,
      handler: (input) =>
        run(
          reportScopeSchema,
          input,
          async (parsed): Promise<GuestConfigurationAssignmentReport> => client.getReport(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GuestConfigurationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GuestConfigurationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GuestConfigurationClient());
