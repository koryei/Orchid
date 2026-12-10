import { z } from "zod";
import { ApiError, OrchidClient, type Assessment, type Group, type Project, type RequestOptions } from "./client";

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

/** Semantic MCP server exposing every operation of Azure Migrate. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrate-2017-11-11-preview-swagger";
const SERVER_VERSION = "2017-11-11-preview";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const RESOURCE_GROUP_LOWER = `${SUBSCRIPTION}/resourcegroups/{resourceGroupName}`;
const PROJECTS = `${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects`;
const PROJECTS_LOWER = `${RESOURCE_GROUP_LOWER}/providers/Microsoft.Migrate/projects`;
const PROJECT = `${PROJECTS}/{projectName}`;
const PROJECT_LOWER = `${PROJECTS_LOWER}/{projectName}`;
const GROUPS = `${PROJECT}/groups`;
const GROUP = `${GROUPS}/{groupName}`;
const GROUP_ASSESSMENTS = `${GROUP}/assessments`;
const ASSESSMENT = `${GROUP_ASSESSMENTS}/{assessmentName}`;

const subscriptionId = z.string().min(1).describe("Azure Subscription Id in which project was created.");
const resourceGroupName = z.string().min(1).describe("Name of the Azure Resource Group that project is part of.");
const projectName = z.string().min(1).describe("Name of the Azure Migrate project.");
const groupName = z.string().min(1).describe("Unique name of a group within a project.");
const assessmentName = z.string().min(1).describe("Unique name of an assessment within a project.");
const assessedMachineName = z
  .string()
  .min(1)
  .describe("Unique name of an assessed machine evaluated as part of an assessment.");
const machineName = z.string().min(1).describe("Unique name of a machine in private datacenter.");
const acceptLanguage = z
  .string()
  .min(1)
  .optional()
  .describe("Standard request header used by the service to respond in the appropriate language.");

const resourceGroupParams = z.object({ subscriptionId, resourceGroupName }).strict();
const projectParams = z.object({ subscriptionId, resourceGroupName, projectName, acceptLanguage }).strict();
const groupParams = z
  .object({ subscriptionId, resourceGroupName, projectName, groupName, acceptLanguage })
  .strict();
const assessmentParams = z
  .object({ subscriptionId, resourceGroupName, projectName, groupName, assessmentName, acceptLanguage })
  .strict();
const assessedMachineParams = z
  .object({
    subscriptionId,
    resourceGroupName,
    projectName,
    groupName,
    assessmentName,
    assessedMachineName,
    acceptLanguage,
  })
  .strict();
const machineParams = z
  .object({ subscriptionId, resourceGroupName, projectName, machineName, acceptLanguage })
  .strict();
const operationsParams = z.object({}).strict();

const groupProperties = z
  .object({
    machines: z.array(z.string()).describe("List of machine names that are part of this group."),
    assessments: z.array(z.string()).optional().describe("List of references to assessments on this group."),
    createdTimestamp: z.string().optional().describe("ISO-8601 creation time."),
    updatedTimestamp: z.string().optional().describe("ISO-8601 last update time."),
  })
  .strict();

const groupBody = z
  .object({
    properties: groupProperties,
    eTag: z.string().optional().describe("For optimistic concurrency control."),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const assessmentProperties = z
  .object({
    stage: z.string().min(1).describe("InProgress, UnderReview or Approved."),
    azureOfferCode: z.string().min(1).describe("Offer code according to which cost estimation is done."),
    timeRange: z.string().min(1).describe("Day, Week or Month."),
    percentile: z.string().min(1).describe("Percentile50, Percentile90, Percentile95 or Percentile99."),
    azureLocation: z.string().min(1).describe("Target Azure location."),
    azureStorageRedundancy: z.string().min(1).describe("Storage redundancy type offered by Azure."),
    scalingFactor: z.number().min(1).max(1.9).describe("Performance buffer scaling factor."),
    azurePricingTier: z.string().min(1).describe("Standard or Basic."),
    currency: z.string().min(1).describe("Currency to report prices in."),
    azureHybridUseBenefit: z.string().min(1).describe("AHUB discount on Windows virtual machines."),
    discountPercentage: z.number().min(0).max(100).describe("Custom discount applied on final costs."),
    monthlyBandwidthCost: z.number().optional(),
    monthlyComputeCost: z.number().optional(),
    monthlyStorageCost: z.number().optional(),
    numberOfMachines: z.number().int().optional(),
    status: z.string().optional(),
    createdTimestamp: z.string().optional(),
    updatedTimestamp: z.string().optional(),
    pricesTimestamp: z.string().optional(),
  })
  .strict();

const assessmentBody = z
  .object({
    properties: assessmentProperties,
    eTag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const projectProperties = z
  .object({
    createdTimestamp: z.string().optional(),
    updatedTimestamp: z.string().optional(),
    discoveryStatus: z.string().optional(),
    customerWorkspaceId: z.string().optional(),
    provisioningState: z.string().optional(),
    numberOfGroups: z.number().int().optional(),
    numberOfAssessments: z.number().int().optional(),
    numberOfMachines: z.number().int().optional(),
  })
  .strict();

const projectBody = z
  .object({
    properties: projectProperties.optional(),
    eTag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const groupCreateParams = groupParams.extend({ body: groupBody });
const assessmentCreateParams = assessmentParams.extend({ body: assessmentBody });
const projectBodyParams = projectParams.extend({ body: projectBody });

function requestOptions(input: { acceptLanguage?: string }): RequestOptions {
  return input.acceptLanguage === undefined ? {} : { acceptLanguage: input.acceptLanguage };
}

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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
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
      inputSchema: operationsParams,
      handler: (input) => run(operationsParams, input, () => client.operationsList()),
    },
    {
      name: "assessments_list_by_project",
      description: "Get all assessments created in the project as a JSON array of assessment objects.",
      method: "GET",
      path: `${PROJECT}/assessments`,
      operationId: "Assessments_ListByProject",
      inputSchema: projectParams,
      handler: (input) =>
        run(projectParams, input, (parsed) => client.assessmentsListByProject(parsed, requestOptions(parsed))),
    },
    {
      name: "groups_list_by_project",
      description: "Get all groups created in the project as a JSON array of group objects.",
      method: "GET",
      path: GROUPS,
      operationId: "Groups_ListByProject",
      inputSchema: projectParams,
      handler: (input) =>
        run(projectParams, input, (parsed) => client.groupsListByProject(parsed, requestOptions(parsed))),
    },
    {
      name: "groups_delete",
      description:
        "Delete a group from the project. Machines stay in the project; deleting a missing group is a no-op.",
      method: "DELETE",
      path: GROUP,
      operationId: "Groups_Delete",
      inputSchema: groupParams,
      handler: (input) =>
        run(groupParams, input, (parsed) => client.groupsDelete(parsed, requestOptions(parsed))),
    },
    {
      name: "groups_get",
      description: "Get information related to a specific group in the project.",
      method: "GET",
      path: GROUP,
      operationId: "Groups_Get",
      inputSchema: groupParams,
      handler: (input) => run(groupParams, input, (parsed) => client.groupsGet(parsed, requestOptions(parsed))),
    },
    {
      name: "groups_create",
      description: "Create a group with the specified settings, or update it when the name already exists.",
      method: "PUT",
      path: GROUP,
      operationId: "Groups_Create",
      inputSchema: groupCreateParams,
      handler: (input) =>
        run(groupCreateParams, input, (parsed) =>
          client.groupsCreate(parsed, parsed.body as Group, requestOptions(parsed))
        ),
    },
    {
      name: "assessments_list_by_group",
      description: "Get all assessments created for the specified group.",
      method: "GET",
      path: GROUP_ASSESSMENTS,
      operationId: "Assessments_ListByGroup",
      inputSchema: groupParams,
      handler: (input) =>
        run(groupParams, input, (parsed) => client.assessmentsListByGroup(parsed, requestOptions(parsed))),
    },
    {
      name: "assessments_delete",
      description: "Delete an assessment from the project when it is not under computation.",
      method: "DELETE",
      path: ASSESSMENT,
      operationId: "Assessments_Delete",
      inputSchema: assessmentParams,
      handler: (input) =>
        run(assessmentParams, input, (parsed) => client.assessmentsDelete(parsed, requestOptions(parsed))),
    },
    {
      name: "assessments_get",
      description: "Get an existing assessment with the specified name.",
      method: "GET",
      path: ASSESSMENT,
      operationId: "Assessments_Get",
      inputSchema: assessmentParams,
      handler: (input) =>
        run(assessmentParams, input, (parsed) => client.assessmentsGet(parsed, requestOptions(parsed))),
    },
    {
      name: "assessments_create",
      description: "Create or update an assessment with the given name and settings.",
      method: "PUT",
      path: ASSESSMENT,
      operationId: "Assessments_Create",
      inputSchema: assessmentCreateParams,
      handler: (input) =>
        run(assessmentCreateParams, input, (parsed) =>
          client.assessmentsCreate(parsed, parsed.body as Assessment, requestOptions(parsed))
        ),
    },
    {
      name: "assessed_machines_list_by_assessment",
      description: "Get the list of machines assessed as part of the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT}/assessedMachines`,
      operationId: "AssessedMachines_ListByAssessment",
      inputSchema: assessmentParams,
      handler: (input) =>
        run(assessmentParams, input, (parsed) =>
          client.assessedMachinesListByAssessment(parsed, requestOptions(parsed))
        ),
    },
    {
      name: "assessed_machines_get",
      description: "Get an assessed machine with its size and cost estimate from the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT}/assessedMachines/{assessedMachineName}`,
      operationId: "AssessedMachines_Get",
      inputSchema: assessedMachineParams,
      handler: (input) =>
        run(assessedMachineParams, input, (parsed) => client.assessedMachinesGet(parsed, requestOptions(parsed))),
    },
    {
      name: "assessments_get_report_download_url",
      description: "Get the URL for downloading the assessment report.",
      method: "POST",
      path: `${ASSESSMENT}/downloadUrl`,
      operationId: "Assessments_GetReportDownloadUrl",
      inputSchema: assessmentParams,
      handler: (input) =>
        run(assessmentParams, input, (parsed) =>
          client.assessmentsGetReportDownloadUrl(parsed, requestOptions(parsed))
        ),
    },
    {
      name: "machines_list_by_project",
      description: "Get data of all machines available in the project.",
      method: "GET",
      path: `${PROJECT}/machines`,
      operationId: "Machines_ListByProject",
      inputSchema: projectParams,
      handler: (input) =>
        run(projectParams, input, (parsed) => client.machinesListByProject(parsed, requestOptions(parsed))),
    },
    {
      name: "machines_get",
      description: "Get the machine with the specified name.",
      method: "GET",
      path: `${PROJECT}/machines/{machineName}`,
      operationId: "Machines_Get",
      inputSchema: machineParams,
      handler: (input) => run(machineParams, input, (parsed) => client.machinesGet(parsed, requestOptions(parsed))),
    },
    {
      name: "projects_list",
      description: "Get all the projects in the resource group.",
      method: "GET",
      path: PROJECTS_LOWER,
      operationId: "Projects_List",
      inputSchema: resourceGroupParams.extend({ acceptLanguage }).strict(),
      handler: (input) =>
        run(resourceGroupParams.extend({ acceptLanguage }).strict(), input, (parsed) =>
          client.projectsList(parsed, requestOptions(parsed))
        ),
    },
    {
      name: "projects_delete",
      description: "Delete the project. Deleting a non-existent project is a no-operation.",
      method: "DELETE",
      path: PROJECT_LOWER,
      operationId: "Projects_Delete",
      inputSchema: projectParams,
      handler: (input) =>
        run(projectParams, input, (parsed) => client.projectsDelete(parsed, requestOptions(parsed))),
    },
    {
      name: "projects_get",
      description: "Get the project with the specified name.",
      method: "GET",
      path: PROJECT_LOWER,
      operationId: "Projects_Get",
      inputSchema: projectParams,
      handler: (input) => run(projectParams, input, (parsed) => client.projectsGet(parsed, requestOptions(parsed))),
    },
    {
      name: "projects_update",
      description: "Update a project with the specified name, supporting partial updates such as tags.",
      method: "PATCH",
      path: PROJECT_LOWER,
      operationId: "Projects_Update",
      inputSchema: projectBodyParams,
      handler: (input) =>
        run(projectBodyParams, input, (parsed) =>
          client.projectsUpdate(parsed, parsed.body as Project, requestOptions(parsed))
        ),
    },
    {
      name: "projects_create",
      description: "Create a project with the specified name, or update it when it already exists.",
      method: "PUT",
      path: PROJECT_LOWER,
      operationId: "Projects_Create",
      inputSchema: projectBodyParams,
      handler: (input) =>
        run(projectBodyParams, input, (parsed) =>
          client.projectsCreate(parsed, parsed.body as Project, requestOptions(parsed))
        ),
    },
    {
      name: "projects_get_keys",
      description: "Get the Log Analytics Workspace ID and primary key for the specified project.",
      method: "POST",
      path: `${PROJECT_LOWER}/keys`,
      operationId: "Projects_GetKeys",
      inputSchema: projectParams,
      handler: (input) =>
        run(projectParams, input, (parsed) => client.projectsGetKeys(parsed, requestOptions(parsed))),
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
