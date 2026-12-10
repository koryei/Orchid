import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GuestConfigurationAssignment,
  type GuestConfigurationAssignmentList,
  type GuestConfigurationAssignmentReport,
  type GuestConfigurationAssignmentReportList,
  type OperationList,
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

/** Semantic MCP server exposing every operation of the GuestConfiguration RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-guestconfiguration-2018-11-20-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.GuestConfiguration/operations";
const VM_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Compute/virtualMachines/{vmName}" +
  "/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments";
const ASSIGNMENT_PATH = `${VM_SCOPE}/{guestConfigurationAssignmentName}`;
const REPORTS_PATH = `${ASSIGNMENT_PATH}/reports`;
const REPORT_PATH = `${REPORTS_PATH}/{reportId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-20");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription ID which uniquely identifies the Microsoft Azure subscription. Forms part of the URI for every service call."
  );

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "Resource group names match ^[-\\w\\._]+$")
  .describe("The resource group name");

const vmNameSchema = z.string().min(1).describe("The name of the virtual machine");

const assignmentNameSchema = z.string().min(1).describe("Name of the guest configuration assignment");

const reportIdSchema = z.string().min(1).describe("The GUID for the guest configuration assignment report");

const configurationParameterSchema = z
  .object({
    name: z.string().optional(),
    value: z.string().optional(),
  })
  .strict()
  .describe("Represents a configuration parameter");

const configurationSettingSchema = z
  .object({
    actionAfterReboot: z.enum(["ContinueConfiguration", "StopConfiguration"]).optional(),
    allowModuleOverwrite: z.enum(["True", "False"]).optional(),
    configurationMode: z.enum(["ApplyOnly", "ApplyAndMonitor", "ApplyAndAutoCorrect"]).optional(),
    configurationModeFrequencyMins: z.number().optional(),
    rebootIfNeeded: z.enum(["True", "False"]).optional(),
    refreshFrequencyMins: z.number().optional(),
  })
  .strict()
  .describe("Configuration setting of LCM (Local Configuration Manager)");

const guestConfigurationNavigationSchema = z
  .object({
    configurationParameter: z.array(configurationParameterSchema).optional(),
    configurationSetting: configurationSettingSchema.optional(),
    contentHash: z.string().optional(),
    contentUri: z.string().optional(),
    kind: z.enum(["DSC"]).optional(),
    name: z.string().optional(),
    version: z.string().optional(),
  })
  .strict()
  .describe("Guest configuration artifact encapsulating a DSC configuration and its dependencies");

const assignmentPropertiesSchema = z
  .object({
    assignmentHash: z.string().nullable().optional(),
    complianceStatus: z.enum(["Compliant", "NonCompliant", "Pending"]).optional(),
    context: z.string().optional(),
    guestConfiguration: guestConfigurationNavigationSchema.optional(),
    lastComplianceStatusChecked: z.string().nullable().optional(),
    latestReportId: z.string().nullable().optional(),
    provisioningState: z.enum(["Succeeded", "Failed", "Canceled", "Created"]).nullable().optional(),
  })
  .strict()
  .describe("Guest configuration assignment properties");

const assignmentBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: assignmentPropertiesSchema.optional(),
  })
  .strict()
  .describe("Guest configuration assignment to create or update");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const vmScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: vmNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: vmNameSchema,
    guestConfigurationAssignmentName: assignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: vmNameSchema,
    guestConfigurationAssignmentName: assignmentNameSchema,
    apiVersion: apiVersionSchema,
    body: assignmentBodySchema,
  })
  .strict();

const reportGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: vmNameSchema,
    guestConfigurationAssignmentName: assignmentNameSchema,
    reportId: reportIdSchema,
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
      name: "operations_list",
      description:
        "Lists all of the available GuestConfiguration REST API operations from GET " + `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "guest_configuration_assignments_list",
      description:
        "List all guest configuration assignments for a virtual machine from GET " + `${VM_SCOPE}.`,
      method: "GET",
      path: VM_SCOPE,
      operationId: "GuestConfigurationAssignments_List",
      inputSchema: vmScopeSchema,
      handler: (input) =>
        run(vmScopeSchema, input, async (parsed): Promise<GuestConfigurationAssignmentList> =>
          client.guestConfigurationAssignmentsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "guest_configuration_assignments_delete",
      description: "Delete a guest configuration assignment from DELETE " + `${ASSIGNMENT_PATH}.`,
      method: "DELETE",
      path: ASSIGNMENT_PATH,
      operationId: "GuestConfigurationAssignments_Delete",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<undefined> =>
          client.guestConfigurationAssignmentsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "guest_configuration_assignments_get",
      description: "Get information about a guest configuration assignment from GET " + `${ASSIGNMENT_PATH}.`,
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "GuestConfigurationAssignments_Get",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<GuestConfigurationAssignment> =>
          client.guestConfigurationAssignmentsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "guest_configuration_assignments_create_or_update",
      description: "Creates an association between a VM and guest configuration via PUT " + `${ASSIGNMENT_PATH}.`,
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "GuestConfigurationAssignments_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<GuestConfigurationAssignment> =>
          client.guestConfigurationAssignmentsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "guest_configuration_assignment_reports_list",
      description:
        "List all reports for the guest configuration assignment, latest report first, from GET " +
        `${REPORTS_PATH}.`,
      method: "GET",
      path: REPORTS_PATH,
      operationId: "GuestConfigurationAssignmentReports_List",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<GuestConfigurationAssignmentReportList> =>
          client.guestConfigurationAssignmentReportsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "guest_configuration_assignment_reports_get",
      description: "Get a report for the guest configuration assignment, by reportId, from GET " + `${REPORT_PATH}.`,
      method: "GET",
      path: REPORT_PATH,
      operationId: "GuestConfigurationAssignmentReports_Get",
      inputSchema: reportGetSchema,
      handler: (input) =>
        run(reportGetSchema, input, async (parsed): Promise<GuestConfigurationAssignmentReport> =>
          client.guestConfigurationAssignmentReportsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            guestConfigurationAssignmentName: parsed.guestConfigurationAssignmentName,
            reportId: parsed.reportId,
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

export type { ClientOptions };
