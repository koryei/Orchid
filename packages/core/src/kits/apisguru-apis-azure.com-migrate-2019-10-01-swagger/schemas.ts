/**
 * Zod input schemas of the Azure Migrate V2 MCP server.
 *
 * Path parameters are declared once per name and reused by every operation
 * that mentions them; body schemas are declared once per resource kind.
 */
import { z } from "zod";

const name = (max: number, text: string): z.ZodString =>
  z.string().min(1).max(max).regex(/^[-\w.()]+$/).describe(text);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription Id in which project was created");

const resourceGroupNameSchema = name(90, "Name of the Azure Resource Group that project is part of");
const projectNameSchema = name(260, "Name of the Azure Migrate project");
const groupNameSchema = name(260, "Unique name of a group within a project");
const assessmentNameSchema = name(260, "Unique name of an assessment within a project");
const collectorNameSchema = name(260, "Unique name of a collector within a project");
const machineNameSchema = name(260, "Unique name of a machine in the private datacenter");
const assessedMachineNameSchema = name(260, "Unique name of an assessed machine evaluated as part of an assessment");
const assessmentOptionsNameSchema = name(260, "Name of the assessment options; the only accepted name is default");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2019-10-01)");

const acceptLanguageSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9,;=.\-* ]+$/)
  .optional()
  .describe("Standard request header used by the service to respond in the appropriate language");

/** Path parameter -> Zod schema, so tool input schemas are generated per row. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  projectName: projectNameSchema,
  groupName: groupNameSchema,
  assessmentName: assessmentNameSchema,
  hyperVCollectorName: collectorNameSchema,
  vmWareCollectorName: collectorNameSchema,
  machineName: machineNameSchema,
  assessedMachineName: assessedMachineNameSchema,
  assessmentOptionsName: assessmentOptionsNameSchema,
};

/** Optional query/header overrides accepted by every tool. */
export const OPTIONAL_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  apiVersion: apiVersionSchema,
  acceptLanguage: acceptLanguageSchema,
};

const vmUptimeSchema = z
  .object({
    daysPerMonth: z.number().optional().describe("Number of days in a month for VM uptime"),
    hoursPerDay: z.number().optional().describe("Number of hours per day for VM uptime"),
  })
  .strict();

const assessmentPropertiesSchema = z
  .object({
    azureDiskType: z.string().max(260).optional(),
    azureHybridUseBenefit: z.string().max(260).optional(),
    azureLocation: z.string().max(260).optional(),
    azureOfferCode: z.string().max(260).optional(),
    azurePricingTier: z.string().max(260).optional(),
    azureStorageRedundancy: z.string().max(260).optional(),
    azureVmFamilies: z.array(z.string().max(260)).max(512).optional(),
    discountPercentage: z.number().optional(),
    percentile: z.string().max(260).optional(),
    reservedInstance: z.string().max(260).optional(),
    scalingFactor: z.number().optional(),
    sizingCriterion: z.string().max(260).optional(),
    stage: z.string().max(260).optional(),
    timeRange: z.string().max(260).optional(),
    currency: z.string().max(260).optional(),
    vmUptime: vmUptimeSchema.optional(),
  })
  .strict();

export const assessmentBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: assessmentPropertiesSchema.optional(),
  })
  .strict();

export const groupBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: z
      .object({
        assessments: z.array(z.string().max(1_024)).max(512).optional(),
        machineCount: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const updateGroupBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: z
      .object({
        machines: z
          .array(z.string().max(1_024))
          .max(512)
          .optional()
          .describe("List of machine names that are part of this group"),
        operationType: z.enum(["Add", "Remove"]).optional().describe("Whether to add or remove the machines"),
      })
      .strict()
      .optional(),
  })
  .strict();

export const projectBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    location: z.string().max(260).optional().describe("Azure location in which project is created"),
    tags: z.record(z.unknown()).optional().describe("Tags provided by Azure Tagging service"),
    properties: z
      .object({
        assessmentSolutionId: z.string().max(1_024).optional(),
        customerWorkspaceId: z.string().max(1_024).optional(),
        customerWorkspaceLocation: z.string().max(260).optional(),
        projectStatus: z.enum(["Active", "Inactive"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const collectorBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: z
      .object({
        discoverySiteId: z.string().max(1_024).optional().describe("The ARM id of the discovery service site"),
        agentProperties: z
          .object({
            spnDetails: z
              .object({
                applicationId: z.string().max(260).optional(),
                audience: z.string().max(1_024).optional(),
                authority: z.string().max(1_024).optional(),
                objectId: z.string().max(260).optional(),
                tenantId: z.string().max(260).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** One MCP tool row: snake_case tool name, description, body schema, body field. */
export type ToolRow = readonly [tool: string, description: string, body: z.ZodTypeAny | null, bodyField: string];

/** Tool name, description and body schema of every operation, by operationId. */
export const TOOL_ROWS: Readonly<Record<string, ToolRow>> = {
  Operations_List: [
    "operations_list",
    "Get a list of REST APIs supported by the Microsoft.Migrate provider.",
    null,
    "",
  ],
  Projects_ListBySubscription: [
    "projects_list_by_subscription",
    "Get all the assessment projects in the subscription.",
    null,
    "",
  ],
  Assessments_ListByProject: ["assessments_list_by_project", "Get all assessments created in the project.", null, ""],
  Groups_ListByProject: ["groups_list_by_project", "Get all groups created in the project.", null, ""],
  Groups_Delete: ["groups_delete", "Delete the group from the project; machines remain in the project.", null, ""],
  Groups_Get: ["groups_get", "Get information related to a specific group in the project.", null, ""],
  Groups_Create: [
    "groups_create",
    "Create a new group, or update an existing group, with the specified settings.",
    groupBodySchema,
    "group",
  ],
  Assessments_ListByGroup: [
    "assessments_list_by_group",
    "Get all assessments created for the specified group.",
    null,
    "",
  ],
  Assessments_Delete: [
    "assessments_delete",
    "Delete an assessment from the project; machines remain in the assessment.",
    null,
    "",
  ],
  Assessments_Get: ["assessments_get", "Get an existing assessment with the specified name.", null, ""],
  Assessments_Create: [
    "assessments_create",
    "Create a new assessment or update an existing assessment with the given settings.",
    assessmentBodySchema,
    "assessment",
  ],
  AssessedMachines_ListByAssessment: [
    "assessed_machines_list_by_assessment",
    "Get the list of machines assessed as part of the specified assessment.",
    null,
    "",
  ],
  AssessedMachines_Get: [
    "assessed_machines_get",
    "Get an assessed machine with its size and cost estimate from the specified assessment.",
    null,
    "",
  ],
  Assessments_GetReportDownloadUrl: [
    "assessments_get_report_download_url",
    "Get the URL for downloading the assessment in a report format.",
    null,
    "",
  ],
  Groups_UpdateMachines: [
    "groups_update_machines",
    "Update machines in a group by adding or removing machines.",
    updateGroupBodySchema,
    "updateGroupBody",
  ],
  HyperVCollectors_ListByProject: ["hyper_v_collectors_list_by_project", "Get a list of Hyper-V collectors.", null, ""],
  HyperVCollectors_Delete: ["hyper_v_collectors_delete", "Delete a Hyper-V collector from the project.", null, ""],
  HyperVCollectors_Get: ["hyper_v_collectors_get", "Get a Hyper-V collector.", null, ""],
  HyperVCollectors_Create: [
    "hyper_v_collectors_create",
    "Create or update a Hyper-V collector.",
    collectorBodySchema,
    "collector",
  ],
  Machines_ListByProject: [
    "machines_list_by_project",
    "Get data of all the machines available in the project.",
    null,
    "",
  ],
  Machines_Get: ["machines_get", "Get the machine with the specified name.", null, ""],
  VMwareCollectors_ListByProject: ["vmware_collectors_list_by_project", "Get a list of VMware collectors.", null, ""],
  VMwareCollectors_Delete: ["vmware_collectors_delete", "Delete a VMware collector from the project.", null, ""],
  VMwareCollectors_Get: ["vmware_collectors_get", "Get a VMware collector.", null, ""],
  VMwareCollectors_Create: [
    "vmware_collectors_create",
    "Create or update a VMware collector.",
    collectorBodySchema,
    "collector",
  ],
  Projects_List: ["projects_list", "Get all the projects in the resource group.", null, ""],
  Projects_Delete: [
    "projects_delete",
    "Delete the project; deleting a non-existent project is a no-operation.",
    null,
    "",
  ],
  Projects_Get: ["projects_get", "Get the project with the specified name.", null, ""],
  Projects_Update: [
    "projects_update",
    "Update a project with the specified name, supporting partial updates.",
    projectBodySchema,
    "project",
  ],
  Projects_Create: [
    "projects_create",
    "Create a project with the specified name; updates it when it already exists.",
    projectBodySchema,
    "project",
  ],
  Project_AssessmentOptionsList: [
    "project_assessment_options_list",
    "Gets the list of all available options for the properties of an assessment on a project.",
    null,
    "",
  ],
  Project_AssessmentOptions: [
    "project_assessment_options",
    "Get all available options for the properties of an assessment on a project.",
    null,
    "",
  ],
};
