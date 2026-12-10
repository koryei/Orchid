import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Assessment,
  type AssessmentOptionsResultList,
  type AssessmentResultList,
  type AssessedMachine,
  type AssessedMachineResultList,
  type CheckNameAvailabilityParameters,
  type CheckNameAvailabilityResult,
  type DownloadUrl,
  type Group,
  type GroupResultList,
  type Machine,
  type MachineResultList,
  type OperationResultList,
  type Project,
  type ProjectKey,
  type ProjectResultList,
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

/** Semantic MCP server exposing every operation of the Azure Migrate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrate-2018-02-02-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate";
const PROJECTS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects";
const PROJECT = `${PROJECTS_COLLECTION}/{projectName}`;
const PROJECT_ARM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}";
const GROUP = `${PROJECT_ARM}/groups/{groupName}`;
const ASSESSMENT = `${GROUP}/assessments/{assessmentName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription Id in which project was created");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-02-02)");

const acceptLanguageSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Standard request header used by the service to answer in the appropriate language");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Resource Group that project is part of");

const projectNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Migrate project");

const groupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of a group within a project");

const assessmentNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of an assessment within a project");

const machineNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of a machine in the private datacenter");

const assessedMachineNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique name of an assessed machine evaluated as part of an assessment");

const locationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("Azure region in which the project is created");

const tagsSchema = z.record(z.string()).describe("Tags provided by the Azure tagging service");

const projectPropertiesSchema = z
  .object({
    customerWorkspaceId: z.string().min(1).optional().describe("ARM ID of the Service Map workspace created by user"),
    customerWorkspaceLocation: z.string().min(1).optional().describe("Location of the Service Map workspace"),
    provisioningState: z
      .enum(["Accepted", "Creating", "Deleting", "Failed", "Moving", "Succeeded"])
      .optional()
      .describe("Provisioning state of the project"),
  })
  .strict();

const projectBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("Azure location in which project is created"),
    tags: tagsSchema.optional(),
    properties: projectPropertiesSchema.optional(),
  })
  .strict();

const groupBodySchema = z
  .object({
    properties: z
      .object({
        machines: z.array(z.string().min(1)).describe("List of machine names that are part of this group"),
      })
      .strict(),
  })
  .strict();

const assessmentBodySchema = z
  .object({
    properties: z
      .object({
        stage: z.enum(["InProgress", "UnderReview", "Approved"]).describe("Status of the assessment"),
        azureOfferCode: z.string().min(1).describe("Offer code used for cost estimation"),
        timeRange: z.enum(["Day", "Week", "Month"]).describe("Time range of performance data"),
        percentile: z
          .enum(["Percentile50", "Percentile90", "Percentile95", "Percentile99"])
          .describe("Percentile of performance data"),
        azureLocation: z.string().min(1).describe("Target Azure location"),
        azureStorageRedundancy: z
          .enum(["Unknown", "LocallyRedundant", "ZoneRedundant", "GeoRedundant", "ReadAccessGeoRedundant"])
          .describe("Storage redundancy type"),
        scalingFactor: z.number().min(1).max(1.9).describe("Scaling factor over utilization data"),
        azurePricingTier: z.enum(["Standard", "Basic"]).describe("Pricing tier for size evaluation"),
        currency: z.string().min(1).describe("Currency to report prices in"),
        azureHybridUseBenefit: z.enum(["Unknown", "Yes", "No"]).describe("AHUB discount on Windows VMs"),
        discountPercentage: z.number().min(0).max(100).describe("Custom discount percentage"),
        sizingCriterion: z
          .enum(["PerformanceBased", "AsOnPremises"])
          .describe("Assessment sizing criterion"),
      })
      .strict(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const locationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const projectSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const assessmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    assessmentName: assessmentNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const assessedMachineSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    assessmentName: assessmentNameSchema,
    assessedMachineName: assessedMachineNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const machineSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    machineName: machineNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    locationName: locationNameSchema,
    name: z.string().min(1).describe("The name to check for availability"),
    type: z.literal("Microsoft.Migrate/projects").describe("The resource type"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const projectBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    project: projectBodySchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const groupBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    group: groupBodySchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const assessmentBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    assessmentName: assessmentNameSchema,
    assessment: assessmentBodySchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const operationsOnlySchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function callOptions(parsed: {
  apiVersion?: string;
  acceptLanguage?: string;
}): { apiVersion?: string; acceptLanguage?: string } {
  return { apiVersion: parsed.apiVersion, acceptLanguage: parsed.acceptLanguage };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Get a list of REST APIs supported by the Microsoft.Migrate provider.",
      method: "GET",
      path: "/providers/Microsoft.Migrate/operations",
      operationId: "Operations_List",
      inputSchema: operationsOnlySchema,
      handler: (input) =>
        run(operationsOnlySchema, input, async (parsed): Promise<OperationResultList> =>
          client.listOperations(callOptions(parsed))
        ),
    },
    {
      name: "assessment_options_get",
      description: "Get the available options for the properties of an assessment in a region.",
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/assessmentOptions`,
      operationId: "AssessmentOptions_Get",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<AssessmentOptionsResultList> =>
          client.getAssessmentOptions(
            { subscriptionId: parsed.subscriptionId, locationName: parsed.locationName },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "location_check_name_availability",
      description: "Checks whether the project name is available in the specified region.",
      method: "POST",
      path: `${SUBSCRIPTION_PROVIDER}/locations/{locationName}/checkNameAvailability`,
      operationId: "Location_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailabilityParameters = { name: parsed.name, type: parsed.type };
          return client.checkNameAvailability(
            { subscriptionId: parsed.subscriptionId, locationName: parsed.locationName },
            body,
            callOptions(parsed)
          );
        }),
    },
    {
      name: "projects_list_by_subscription",
      description: "Get all the projects in the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/projects`,
      operationId: "Projects_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ProjectResultList> =>
          client.listProjectsBySubscription({ subscriptionId: parsed.subscriptionId }, callOptions(parsed))
        ),
    },
    {
      name: "assessments_list_by_project",
      description: "Get all assessments created in the project.",
      method: "GET",
      path: `${PROJECT_ARM}/assessments`,
      operationId: "Assessments_ListByProject",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<AssessmentResultList> =>
          client.listAssessmentsByProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "groups_list_by_project",
      description: "Get all groups created in the project.",
      method: "GET",
      path: `${PROJECT_ARM}/groups`,
      operationId: "Groups_ListByProject",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<GroupResultList> =>
          client.listGroupsByProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "groups_delete",
      description: "Delete the group from the project. The machines remain in the project.",
      method: "DELETE",
      path: GROUP,
      operationId: "Groups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<null> => {
          await client.deleteGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
            },
            callOptions(parsed)
          );
          return null;
        }),
    },
    {
      name: "groups_get",
      description: "Get information related to a specific group in the project.",
      method: "GET",
      path: GROUP,
      operationId: "Groups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<Group> =>
          client.getGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "groups_create",
      description: "Create a new group or update the existing group with the same name.",
      method: "PUT",
      path: GROUP,
      operationId: "Groups_Create",
      inputSchema: groupBodyInputSchema,
      handler: (input) =>
        run(groupBodyInputSchema, input, async (parsed): Promise<Group> =>
          client.createGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
            },
            parsed.group,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessments_list_by_group",
      description: "Get all assessments created for the specified group.",
      method: "GET",
      path: `${GROUP}/assessments`,
      operationId: "Assessments_ListByGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<AssessmentResultList> =>
          client.listAssessmentsByGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessments_delete",
      description: "Deletes an assessment from the project.",
      method: "DELETE",
      path: ASSESSMENT,
      operationId: "Assessments_Delete",
      inputSchema: assessmentSchema,
      handler: (input) =>
        run(assessmentSchema, input, async (parsed): Promise<null> => {
          await client.deleteAssessment(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
            },
            callOptions(parsed)
          );
          return null;
        }),
    },
    {
      name: "assessments_get",
      description: "Get an existing assessment with the specified name.",
      method: "GET",
      path: ASSESSMENT,
      operationId: "Assessments_Get",
      inputSchema: assessmentSchema,
      handler: (input) =>
        run(assessmentSchema, input, async (parsed): Promise<Assessment> =>
          client.getAssessment(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessments_create",
      description: "Create or update an assessment with the specified settings.",
      method: "PUT",
      path: ASSESSMENT,
      operationId: "Assessments_Create",
      inputSchema: assessmentBodyInputSchema,
      handler: (input) =>
        run(assessmentBodyInputSchema, input, async (parsed): Promise<Assessment> =>
          client.createAssessment(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
            },
            parsed.assessment,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessed_machines_list_by_assessment",
      description: "Get the list of machines assessed as part of the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT}/assessedMachines`,
      operationId: "AssessedMachines_ListByAssessment",
      inputSchema: assessmentSchema,
      handler: (input) =>
        run(assessmentSchema, input, async (parsed): Promise<AssessedMachineResultList> =>
          client.listAssessedMachines(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessed_machines_get",
      description: "Get an assessed machine with its size and cost estimate from the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT}/assessedMachines/{assessedMachineName}`,
      operationId: "AssessedMachines_Get",
      inputSchema: assessedMachineSchema,
      handler: (input) =>
        run(assessedMachineSchema, input, async (parsed): Promise<AssessedMachine> =>
          client.getAssessedMachine(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
              assessedMachineName: parsed.assessedMachineName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "assessments_get_report_download_url",
      description: "Get the URL for downloading the assessment report.",
      method: "POST",
      path: `${ASSESSMENT}/downloadUrl`,
      operationId: "Assessments_GetReportDownloadUrl",
      inputSchema: assessmentSchema,
      handler: (input) =>
        run(assessmentSchema, input, async (parsed): Promise<DownloadUrl> =>
          client.getReportDownloadUrl(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              groupName: parsed.groupName,
              assessmentName: parsed.assessmentName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "machines_list_by_project",
      description: "Get data of all the machines available in the project.",
      method: "GET",
      path: `${PROJECT_ARM}/machines`,
      operationId: "Machines_ListByProject",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<MachineResultList> =>
          client.listMachinesByProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "machines_get",
      description: "Get the machine with the specified name.",
      method: "GET",
      path: `${PROJECT_ARM}/machines/{machineName}`,
      operationId: "Machines_Get",
      inputSchema: machineSchema,
      handler: (input) =>
        run(machineSchema, input, async (parsed): Promise<Machine> =>
          client.getMachine(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
              machineName: parsed.machineName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "projects_list_by_resource_group",
      description: "Get all the projects in the resource group.",
      method: "GET",
      path: PROJECTS_COLLECTION,
      operationId: "Projects_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ProjectResultList> =>
          client.listProjectsByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "projects_delete",
      description: "Delete the project. Deleting a non-existent project is a no-operation.",
      method: "DELETE",
      path: PROJECT,
      operationId: "Projects_Delete",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<null> => {
          await client.deleteProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          );
          return null;
        }),
    },
    {
      name: "projects_get",
      description: "Get the project with the specified name.",
      method: "GET",
      path: PROJECT,
      operationId: "Projects_Get",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<Project> =>
          client.getProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "projects_update",
      description: "Update a project with the specified name. Supports partial updates.",
      method: "PATCH",
      path: PROJECT,
      operationId: "Projects_Update",
      inputSchema: projectBodyInputSchema,
      handler: (input) =>
        run(projectBodyInputSchema, input, async (parsed): Promise<Project> =>
          client.updateProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            parsed.project,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "projects_create",
      description: "Create a project with the specified name, or update it when it already exists.",
      method: "PUT",
      path: PROJECT,
      operationId: "Projects_Create",
      inputSchema: projectBodyInputSchema,
      handler: (input) =>
        run(projectBodyInputSchema, input, async (parsed): Promise<Project> =>
          client.createProject(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            parsed.project,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "projects_get_keys",
      description: "Gets the Log Analytics Workspace ID and Primary Key for the specified project.",
      method: "POST",
      path: `${PROJECT}/keys`,
      operationId: "Projects_GetKeys",
      inputSchema: projectSchema,
      handler: (input) =>
        run(projectSchema, input, async (parsed): Promise<ProjectKey> =>
          client.getProjectKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              projectName: parsed.projectName,
            },
            callOptions(parsed)
          )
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
