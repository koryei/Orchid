import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  stripUnsafeKeys,
  type Assessment,
  type AssessmentOptions,
  type AssessmentOptionsResultList,
  type AssessmentResultList,
  type AssessedMachine,
  type AssessedMachineResultList,
  type ClientOptions,
  type DownloadUrl,
  type Group,
  type GroupResultList,
  type HyperVCollector,
  type HyperVCollectorList,
  type Machine,
  type MachineResultList,
  type OperationResultList,
  type Project,
  type ProjectResultList,
  type RequestOptions,
  type UpdateGroupBody,
  type VMwareCollector,
  type VMwareCollectorList,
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

/** Semantic MCP server exposing every operation of the Azure Migrate V2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrate-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum serialized size of one tool input, in characters. */
export const MAX_TOOL_INPUT_CHARS = 1_000_000;
/** Maximum object nesting accepted from a tool input. */
export const MAX_TOOL_INPUT_DEPTH = 32;

const PROJECTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects";
const PROJECT_PATH = `${PROJECTS_PATH}/{projectName}`;
const GROUP_PATH = `${PROJECT_PATH}/groups/{groupName}`;
const ASSESSMENT_PATH = `${GROUP_PATH}/assessments/{assessmentName}`;
const LOWER_PROJECTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects";
const LOWER_PROJECT_PATH = `${LOWER_PROJECTS_PATH}/{projectName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription Id in which project was created");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Resource Group that project is part of");

const projectNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Azure Migrate project");

const groupNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of a group within a project");

const assessmentNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of an assessment within a project");

const collectorNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of a collector within a project");

const machineNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of a machine in the private datacenter");

const assessedMachineNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Unique name of an assessed machine evaluated as part of an assessment");

const assessmentOptionsNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the assessment options; the only accepted name is default");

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

const subscriptionScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const resourceGroupScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const projectScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const groupScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const assessmentScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    groupName: groupNameSchema,
    assessmentName: assessmentNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const hyperVCollectorScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    hyperVCollectorName: collectorNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const vmWareCollectorScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    vmWareCollectorName: collectorNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const machineScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    machineName: machineNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

const assessedMachineScope = assessmentScope
  .extend({ assessedMachineName: assessedMachineNameSchema })
  .strict();

const assessmentOptionsScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    projectName: projectNameSchema,
    assessmentOptionsName: assessmentOptionsNameSchema,
    apiVersion: apiVersionSchema,
    acceptLanguage: acceptLanguageSchema,
  })
  .strict();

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

const assessmentBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: assessmentPropertiesSchema.optional(),
  })
  .strict();

const groupPropertiesSchema = z
  .object({
    assessments: z.array(z.string().max(1_024)).max(512).optional(),
    machineCount: z.number().optional(),
  })
  .strict();

const groupBodySchema = z
  .object({
    eTag: z.string().max(1_024).optional(),
    properties: groupPropertiesSchema.optional(),
  })
  .strict();

const updateGroupBodySchema = z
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

const projectBodySchema = z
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

const collectorBodySchema = z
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

function requestOptions(input: { apiVersion?: string; acceptLanguage?: string }): RequestOptions {
  return { apiVersion: input.apiVersion, acceptLanguage: input.acceptLanguage };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Depth of the deepest value reachable from `value`. */
function measureDepth(value: unknown, depth = 0): number {
  if (depth > MAX_TOOL_INPUT_DEPTH) {
    return depth;
  }
  if (value === null || typeof value !== "object") {
    return depth;
  }
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const entry of value) {
      deepest = Math.max(deepest, measureDepth(entry, depth + 1));
    }
    return deepest;
  }
  let deepest = depth;
  for (const key of Object.keys(value)) {
    deepest = Math.max(deepest, measureDepth((value as Record<string, unknown>)[key], depth + 1));
  }
  return deepest;
}

/**
 * Reject oversized or deeply nested payloads, then drop prototype-pollution
 * keys before the strict Zod schemas ever inspect the value.
 */
function sanitizeInput(input: unknown): unknown {
  const cleaned = stripUnsafeKeys(input);
  if (measureDepth(cleaned) > MAX_TOOL_INPUT_DEPTH) {
    throw new Error("Tool input exceeds maximum nesting depth");
  }
  const serialized = JSON.stringify(cleaned ?? null);
  if (serialized !== undefined && serialized.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error("Tool input exceeds maximum size");
  }
  return cleaned;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(sanitizeInput(input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolConfig<Schema extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(config: ToolConfig<Schema, Out>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Get a list of REST APIs supported by the Microsoft.Migrate provider.",
      method: "GET",
      path: "/providers/Microsoft.Migrate/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema, acceptLanguage: acceptLanguageSchema }).strict(),
      execute: (parsed): Promise<OperationResultList> => client.listOperations(requestOptions(parsed)),
    }),
    defineTool({
      name: "projects_list_by_subscription",
      description: "Get all the assessment projects in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate/assessmentProjects",
      operationId: "Projects_ListBySubscription",
      inputSchema: subscriptionScope,
      execute: (parsed): Promise<ProjectResultList> => client.listProjectsBySubscription(requestOptions(parsed)),
    }),
    defineTool({
      name: "assessments_list_by_project",
      description: "Get all assessments created in the project.",
      method: "GET",
      path: `${PROJECT_PATH}/assessments`,
      operationId: "Assessments_ListByProject",
      inputSchema: projectScope,
      execute: (parsed): Promise<AssessmentResultList> =>
        client.listAssessmentsByProject(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "groups_list_by_project",
      description: "Get all groups created in the project.",
      method: "GET",
      path: `${PROJECT_PATH}/groups`,
      operationId: "Groups_ListByProject",
      inputSchema: projectScope,
      execute: (parsed): Promise<GroupResultList> =>
        client.listGroups(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "groups_delete",
      description: "Delete the group from the project; machines remain in the project.",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "Groups_Delete",
      inputSchema: groupScope,
      execute: async (parsed): Promise<null> => {
        await client.deleteGroup(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
          },
          requestOptions(parsed)
        );
        return null;
      },
    }),
    defineTool({
      name: "groups_get",
      description: "Get information related to a specific group in the project.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "Groups_Get",
      inputSchema: groupScope,
      execute: (parsed): Promise<Group> =>
        client.getGroup(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "groups_create",
      description: "Create a new group, or update an existing group, with the specified settings.",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "Groups_Create",
      inputSchema: groupScope.extend({ group: groupBodySchema }).strict(),
      execute: (parsed): Promise<Group> =>
        client.createGroup(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
          },
          parsed.group,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessments_list_by_group",
      description: "Get all assessments created for the specified group.",
      method: "GET",
      path: `${GROUP_PATH}/assessments`,
      operationId: "Assessments_ListByGroup",
      inputSchema: groupScope,
      execute: (parsed): Promise<AssessmentResultList> =>
        client.listAssessmentsByGroup(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessments_delete",
      description: "Delete an assessment from the project; machines remain in the assessment.",
      method: "DELETE",
      path: ASSESSMENT_PATH,
      operationId: "Assessments_Delete",
      inputSchema: assessmentScope,
      execute: async (parsed): Promise<null> => {
        await client.deleteAssessment(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
          },
          requestOptions(parsed)
        );
        return null;
      },
    }),
    defineTool({
      name: "assessments_get",
      description: "Get an existing assessment with the specified name.",
      method: "GET",
      path: ASSESSMENT_PATH,
      operationId: "Assessments_Get",
      inputSchema: assessmentScope,
      execute: (parsed): Promise<Assessment> =>
        client.getAssessment(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessments_create",
      description: "Create a new assessment or update an existing assessment with the given settings.",
      method: "PUT",
      path: ASSESSMENT_PATH,
      operationId: "Assessments_Create",
      inputSchema: assessmentScope.extend({ assessment: assessmentBodySchema }).strict(),
      execute: (parsed): Promise<Assessment> =>
        client.createAssessment(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
          },
          parsed.assessment,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessed_machines_list_by_assessment",
      description: "Get the list of machines assessed as part of the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT_PATH}/assessedMachines`,
      operationId: "AssessedMachines_ListByAssessment",
      inputSchema: assessmentScope,
      execute: (parsed): Promise<AssessedMachineResultList> =>
        client.listAssessedMachines(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessed_machines_get",
      description: "Get an assessed machine with its size and cost estimate from the specified assessment.",
      method: "GET",
      path: `${ASSESSMENT_PATH}/assessedMachines/{assessedMachineName}`,
      operationId: "AssessedMachines_Get",
      inputSchema: assessedMachineScope,
      execute: (parsed): Promise<AssessedMachine> =>
        client.getAssessedMachine(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
            assessedMachineName: parsed.assessedMachineName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "assessments_get_report_download_url",
      description: "Get the URL for downloading the assessment in a report format.",
      method: "POST",
      path: `${ASSESSMENT_PATH}/downloadUrl`,
      operationId: "Assessments_GetReportDownloadUrl",
      inputSchema: assessmentScope,
      execute: (parsed): Promise<DownloadUrl> =>
        client.getAssessmentReportDownloadUrl(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
            assessmentName: parsed.assessmentName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "groups_update_machines",
      description: "Update machines in a group by adding or removing machines.",
      method: "POST",
      path: `${GROUP_PATH}/updateMachines`,
      operationId: "Groups_UpdateMachines",
      inputSchema: groupScope.extend({ updateGroupBody: updateGroupBodySchema }).strict(),
      execute: (parsed): Promise<Group> => {
        const body: UpdateGroupBody = parsed.updateGroupBody;
        return client.updateGroupMachines(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            groupName: parsed.groupName,
          },
          body,
          requestOptions(parsed)
        );
      },
    }),
    defineTool({
      name: "hyper_v_collectors_list_by_project",
      description: "Get a list of Hyper-V collectors.",
      method: "GET",
      path: `${PROJECT_PATH}/hypervcollectors`,
      operationId: "HyperVCollectors_ListByProject",
      inputSchema: projectScope,
      execute: (parsed): Promise<HyperVCollectorList> =>
        client.listHyperVCollectors(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "hyper_v_collectors_delete",
      description: "Delete a Hyper-V collector from the project.",
      method: "DELETE",
      path: `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      operationId: "HyperVCollectors_Delete",
      inputSchema: hyperVCollectorScope,
      execute: async (parsed): Promise<null> => {
        await client.deleteHyperVCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            hyperVCollectorName: parsed.hyperVCollectorName,
          },
          requestOptions(parsed)
        );
        return null;
      },
    }),
    defineTool({
      name: "hyper_v_collectors_get",
      description: "Get a Hyper-V collector.",
      method: "GET",
      path: `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      operationId: "HyperVCollectors_Get",
      inputSchema: hyperVCollectorScope,
      execute: (parsed): Promise<HyperVCollector> =>
        client.getHyperVCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            hyperVCollectorName: parsed.hyperVCollectorName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "hyper_v_collectors_create",
      description: "Create or update a Hyper-V collector.",
      method: "PUT",
      path: `${PROJECT_PATH}/hypervcollectors/{hyperVCollectorName}`,
      operationId: "HyperVCollectors_Create",
      inputSchema: hyperVCollectorScope.extend({ collector: collectorBodySchema }).strict(),
      execute: (parsed): Promise<HyperVCollector> =>
        client.createHyperVCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            hyperVCollectorName: parsed.hyperVCollectorName,
          },
          parsed.collector,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "machines_list_by_project",
      description: "Get data of all the machines available in the project.",
      method: "GET",
      path: `${PROJECT_PATH}/machines`,
      operationId: "Machines_ListByProject",
      inputSchema: projectScope,
      execute: (parsed): Promise<MachineResultList> =>
        client.listMachines(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "machines_get",
      description: "Get the machine with the specified name.",
      method: "GET",
      path: `${PROJECT_PATH}/machines/{machineName}`,
      operationId: "Machines_Get",
      inputSchema: machineScope,
      execute: (parsed): Promise<Machine> =>
        client.getMachine(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            machineName: parsed.machineName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "vmware_collectors_list_by_project",
      description: "Get a list of VMware collectors.",
      method: "GET",
      path: `${PROJECT_PATH}/vmwarecollectors`,
      operationId: "VMwareCollectors_ListByProject",
      inputSchema: projectScope,
      execute: (parsed): Promise<VMwareCollectorList> =>
        client.listVMwareCollectors(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "vmware_collectors_delete",
      description: "Delete a VMware collector from the project.",
      method: "DELETE",
      path: `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      operationId: "VMwareCollectors_Delete",
      inputSchema: vmWareCollectorScope,
      execute: async (parsed): Promise<null> => {
        await client.deleteVMwareCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            vmWareCollectorName: parsed.vmWareCollectorName,
          },
          requestOptions(parsed)
        );
        return null;
      },
    }),
    defineTool({
      name: "vmware_collectors_get",
      description: "Get a VMware collector.",
      method: "GET",
      path: `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      operationId: "VMwareCollectors_Get",
      inputSchema: vmWareCollectorScope,
      execute: (parsed): Promise<VMwareCollector> =>
        client.getVMwareCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            vmWareCollectorName: parsed.vmWareCollectorName,
          },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "vmware_collectors_create",
      description: "Create or update a VMware collector.",
      method: "PUT",
      path: `${PROJECT_PATH}/vmwarecollectors/{vmWareCollectorName}`,
      operationId: "VMwareCollectors_Create",
      inputSchema: vmWareCollectorScope.extend({ collector: collectorBodySchema }).strict(),
      execute: (parsed): Promise<VMwareCollector> =>
        client.createVMwareCollector(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            vmWareCollectorName: parsed.vmWareCollectorName,
          },
          parsed.collector,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "projects_list",
      description: "Get all the projects in the resource group.",
      method: "GET",
      path: LOWER_PROJECTS_PATH,
      operationId: "Projects_List",
      inputSchema: resourceGroupScope,
      execute: (parsed): Promise<ProjectResultList> =>
        client.listProjects({ resourceGroupName: parsed.resourceGroupName }, requestOptions(parsed)),
    }),
    defineTool({
      name: "projects_delete",
      description: "Delete the project; deleting a non-existent project is a no-operation.",
      method: "DELETE",
      path: LOWER_PROJECT_PATH,
      operationId: "Projects_Delete",
      inputSchema: projectScope,
      execute: async (parsed): Promise<null> => {
        await client.deleteProject(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        );
        return null;
      },
    }),
    defineTool({
      name: "projects_get",
      description: "Get the project with the specified name.",
      method: "GET",
      path: LOWER_PROJECT_PATH,
      operationId: "Projects_Get",
      inputSchema: projectScope,
      execute: (parsed): Promise<Project> =>
        client.getProject(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "projects_update",
      description: "Update a project with the specified name, supporting partial updates.",
      method: "PATCH",
      path: LOWER_PROJECT_PATH,
      operationId: "Projects_Update",
      inputSchema: projectScope.extend({ project: projectBodySchema }).strict(),
      execute: (parsed): Promise<Project> =>
        client.updateProject(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          parsed.project,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "projects_create",
      description: "Create a project with the specified name; updates it when it already exists.",
      method: "PUT",
      path: LOWER_PROJECT_PATH,
      operationId: "Projects_Create",
      inputSchema: projectScope.extend({ project: projectBodySchema }).strict(),
      execute: (parsed): Promise<Project> =>
        client.createProject(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          parsed.project,
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "project_assessment_options_list",
      description: "Gets the list of all available options for the properties of an assessment on a project.",
      method: "GET",
      path: `${LOWER_PROJECT_PATH}/assessmentOptions`,
      operationId: "Project_AssessmentOptionsList",
      inputSchema: projectScope,
      execute: (parsed): Promise<AssessmentOptionsResultList> =>
        client.listAssessmentOptions(
          { resourceGroupName: parsed.resourceGroupName, projectName: parsed.projectName },
          requestOptions(parsed)
        ),
    }),
    defineTool({
      name: "project_assessment_options",
      description: "Get all available options for the properties of an assessment on a project.",
      method: "GET",
      path: `${LOWER_PROJECT_PATH}/assessmentOptions/{assessmentOptionsName}`,
      operationId: "Project_AssessmentOptions",
      inputSchema: assessmentOptionsScope,
      execute: (parsed): Promise<AssessmentOptions> =>
        client.getAssessmentOptions(
          {
            resourceGroupName: parsed.resourceGroupName,
            projectName: parsed.projectName,
            assessmentOptionsName: parsed.assessmentOptionsName,
          },
          requestOptions(parsed)
        ),
    }),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
