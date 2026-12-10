/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Guest
 * Configuration API (2018-06-30-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link GuestConfigurationClient}.
 */
import { z } from "zod";
import { GuestConfigurationClient } from "./client";

/** A single MCP tool exposing one guest configuration operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GuestConfigurationClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: GuestConfigurationClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: GuestConfigurationClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .default("2018-06-30-preview")
  .describe("Client Api Version.");

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .describe("Subscription ID which uniquely identify Microsoft Azure subscription.");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("The resource group name.");

const vmName = z.string().min(1).max(64).describe("The name of the virtual machine.");

const assignmentName = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the guest configuration assignment.");

const reportId = z.string().min(1).max(128).describe("The GUID for the guest configuration assignment report.");

const complianceStatus = z
  .enum(["Compliant", "NonCompliant", "Pending"])
  .describe("A value indicating compliance status of the virtual machine for the assigned guest configuration.");

const assignmentScope = {
  subscriptionId,
  resourceGroupName,
  vmName,
  apiVersion,
};

const assignmentScopeWithName = {
  ...assignmentScope,
  guestConfigurationAssignmentName: assignmentName,
};

const configurationParameterSchema = z
  .object({
    name: z.string().describe("Name of the configuration parameter."),
    value: z.string().describe("Value of the configuration parameter."),
  })
  .strict();

const configurationSettingSchema = z
  .object({
    actionAfterReboot: z.enum(["ContinueConfiguration", "StopConfiguration"]).optional(),
    allowModuleOverwrite: z.enum(["True", "False"]).optional(),
    configurationMode: z.enum(["ApplyOnly", "ApplyAndMonitor", "ApplyAndAutoCorrect"]).optional(),
    configurationModeFrequencyMins: z.number().optional(),
    rebootIfNeeded: z.enum(["True", "False"]).optional(),
    refreshFrequencyMins: z.number().optional(),
  })
  .strict();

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
  .strict();

const assignmentBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        context: z.string().optional().describe("The source which initiated the assignment. Ex: Azure Policy"),
        guestConfiguration: guestConfigurationNavigationSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update guest configuration assignment.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "operations_list",
    description: "Lists all of the available GuestConfiguration REST API operations.",
    method: "GET",
    path: "/providers/Microsoft.GuestConfiguration/operations",
    inputSchema: z.object({ apiVersion }).strict(),
    handler: (input, client) => client.listOperations(input.apiVersion),
  }),
  defineTool({
    name: "guest_configuration_assignments_list",
    description: "List all guest configuration assignments for a virtual machine.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments",
    inputSchema: z.object({ ...assignmentScope }).strict(),
    handler: (input, client) =>
      client.listAssignments(input.subscriptionId, input.resourceGroupName, input.vmName, input.apiVersion),
  }),
  defineTool({
    name: "guest_configuration_assignments_delete",
    description: "Delete a guest configuration assignment.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    inputSchema: z.object({ ...assignmentScopeWithName }).strict(),
    handler: (input, client) =>
      client.deleteAssignment(
        input.subscriptionId,
        input.resourceGroupName,
        input.vmName,
        input.guestConfigurationAssignmentName,
        input.apiVersion
      ),
  }),
  defineTool({
    name: "guest_configuration_assignments_get",
    description: "Get information about a guest configuration assignment.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    inputSchema: z.object({ ...assignmentScopeWithName }).strict(),
    handler: (input, client) =>
      client.getAssignment(
        input.subscriptionId,
        input.resourceGroupName,
        input.vmName,
        input.guestConfigurationAssignmentName,
        input.apiVersion
      ),
  }),
  defineTool({
    name: "guest_configuration_assignments_create_or_update",
    description: "Creates an association between a VM and guest configuration.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}",
    inputSchema: z.object({ ...assignmentScopeWithName, body: assignmentBodySchema }).strict(),
    handler: (input, client) =>
      client.createOrUpdateAssignment(
        input.subscriptionId,
        input.resourceGroupName,
        input.vmName,
        input.guestConfigurationAssignmentName,
        input.body,
        input.apiVersion
      ),
  }),
  defineTool({
    name: "guest_configuration_assignment_reports_list",
    description: "List all reports for the guest configuration assignment, latest report first.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports",
    inputSchema: z.object({ ...assignmentScopeWithName }).strict(),
    handler: (input, client) =>
      client.listReports(
        input.subscriptionId,
        input.resourceGroupName,
        input.vmName,
        input.guestConfigurationAssignmentName,
        input.apiVersion
      ),
  }),
  defineTool({
    name: "guest_configuration_assignment_reports_get",
    description: "Get a report for the guest configuration assignment, by reportId.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/{guestConfigurationAssignmentName}/reports/{reportId}",
    inputSchema: z.object({ ...assignmentScopeWithName, reportId }).strict(),
    handler: (input, client) =>
      client.getReport(
        input.subscriptionId,
        input.resourceGroupName,
        input.vmName,
        input.guestConfigurationAssignmentName,
        input.reportId,
        input.apiVersion
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: GuestConfigurationClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** Compliance status helper re-exported for MCP consumers. */
export const ComplianceStatusSchema = complianceStatus;
