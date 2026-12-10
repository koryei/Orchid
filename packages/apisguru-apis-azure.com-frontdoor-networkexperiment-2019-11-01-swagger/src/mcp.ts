import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Experiment,
  type ExperimentUpdateModel,
  type Profile,
  type ProfileUpdateModel,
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

/** Semantic MCP server exposing every operation of the Network Experiment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROFILE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}";
const EXPERIMENT_PATH = `${PROFILE_PATH}/Experiments/{experimentName}`;

const subscriptionParams = {
  subscriptionId: z.string().min(1).describe("Microsoft Azure subscription identifier"),
};

const resourceGroupParams = {
  ...subscriptionParams,
  resourceGroupName: z
    .string()
    .min(1)
    .max(80)
    .describe("Name of the resource group within the Azure subscription"),
};

const profileParams = {
  ...resourceGroupParams,
  profileName: z.string().min(1).describe("Network Experiment Profile name"),
};

const experimentParams = {
  ...profileParams,
  experimentName: z.string().min(1).describe("Experiment name inside the profile"),
};

const enabledState = z.enum(["Enabled", "Disabled"]);

const endpointSchema = z
  .object({
    endpoint: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const experimentBodySchema = z
  .object({
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        description: z.string().optional(),
        enabledState: enabledState.optional(),
        endpointA: endpointSchema.optional(),
        endpointB: endpointSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const experimentUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        description: z.string().optional(),
        enabledState: enabledState.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const profileBodySchema = z
  .object({
    etag: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        enabledState: enabledState.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const profileUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        enabledState: enabledState.optional(),
      })
      .strict()
      .optional(),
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
  const listProfilesSchema = z.object({ ...subscriptionParams }).strict();
  const listProfilesByGroupSchema = z.object({ ...resourceGroupParams }).strict();
  const getProfileSchema = z.object({ ...profileParams }).strict();
  const createProfileSchema = z
    .object({ ...profileParams, body: profileBodySchema })
    .strict();
  const updateProfileSchema = z
    .object({ ...profileParams, body: profileUpdateSchema })
    .strict();
  const deleteProfileSchema = z.object({ ...profileParams }).strict();
  const listExperimentsSchema = z.object({ ...profileParams }).strict();
  const getExperimentSchema = z.object({ ...experimentParams }).strict();
  const createExperimentSchema = z
    .object({ ...experimentParams, body: experimentBodySchema })
    .strict();
  const updateExperimentSchema = z
    .object({ ...experimentParams, body: experimentUpdateSchema })
    .strict();
  const deleteExperimentSchema = z.object({ ...experimentParams }).strict();
  const latencySchema = z
    .object({
      ...experimentParams,
      aggregationInterval: z.enum(["Daily", "Weekly", "Monthly"]),
      endDateTimeUTC: z.string().optional(),
      country: z.string().optional(),
    })
    .strict();
  const timeseriesSchema = z
    .object({
      ...experimentParams,
      startDateTimeUTC: z.string().min(1),
      endDateTimeUTC: z.string().min(1),
      aggregationInterval: z.enum(["Hourly", "Daily"]),
      timeseriesType: z.enum(["MeasurementCounts", "LatencyP50", "LatencyP75", "LatencyP95"]),
      endpoint: z.string().optional(),
      country: z.string().optional(),
    })
    .strict();
  const preconfiguredSchema = z.object({ ...profileParams }).strict();

  return [
    {
      name: "network_experiment_profiles_list",
      description:
        "Gets a list of Network Experiment Profiles under a subscription (NetworkExperimentProfiles_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/NetworkExperimentProfiles",
      operationId: "NetworkExperimentProfiles_List",
      inputSchema: listProfilesSchema,
      handler: (input) =>
        run(listProfilesSchema, input, async (p) =>
          client.listProfiles({ subscriptionId: p.subscriptionId })
        ),
    },
    {
      name: "network_experiment_profiles_list_by_resource_group",
      description:
        "Gets a list of Network Experiment Profiles within a resource group under a subscription (NetworkExperimentProfiles_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles",
      operationId: "NetworkExperimentProfiles_ListByResourceGroup",
      inputSchema: listProfilesByGroupSchema,
      handler: (input) =>
        run(listProfilesByGroupSchema, input, async (p) =>
          client.listProfilesByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
          })
        ),
    },
    {
      name: "network_experiment_profiles_get",
      description: "Gets a NetworkExperiment Profile by ProfileName (NetworkExperimentProfiles_Get).",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "NetworkExperimentProfiles_Get",
      inputSchema: getProfileSchema,
      handler: (input) =>
        run(getProfileSchema, input, async (p) =>
          client.getProfile({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
          })
        ),
    },
    {
      name: "network_experiment_profiles_create_or_update",
      description:
        "Creates an NetworkExperiment Profile in a resource group (NetworkExperimentProfiles_CreateOrUpdate).",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "NetworkExperimentProfiles_CreateOrUpdate",
      inputSchema: createProfileSchema,
      handler: (input) =>
        run(createProfileSchema, input, async (p) =>
          client.createOrUpdateProfile(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
            },
            p.body as Profile
          )
        ),
    },
    {
      name: "network_experiment_profiles_update",
      description: "Updates a NetworkExperiment Profile (NetworkExperimentProfiles_Update).",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "NetworkExperimentProfiles_Update",
      inputSchema: updateProfileSchema,
      handler: (input) =>
        run(updateProfileSchema, input, async (p) =>
          client.updateProfile(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
            },
            p.body as ProfileUpdateModel
          )
        ),
    },
    {
      name: "network_experiment_profiles_delete",
      description: "Deletes a NetworkExperiment Profile by ProfileName (NetworkExperimentProfiles_Delete).",
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "NetworkExperimentProfiles_Delete",
      inputSchema: deleteProfileSchema,
      handler: (input) =>
        run(deleteProfileSchema, input, async (p) => {
          await client.deleteProfile({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
          });
          return { deleted: p.profileName };
        }),
    },
    {
      name: "experiments_list_by_profile",
      description: "Gets a list of Experiments of a profile (Experiments_ListByProfile).",
      method: "GET",
      path: `${PROFILE_PATH}/Experiments`,
      operationId: "Experiments_ListByProfile",
      inputSchema: listExperimentsSchema,
      handler: (input) =>
        run(listExperimentsSchema, input, async (p) =>
          client.listExperiments({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
          })
        ),
    },
    {
      name: "experiments_get",
      description: "Gets an Experiment by ExperimentName (Experiments_Get).",
      method: "GET",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_Get",
      inputSchema: getExperimentSchema,
      handler: (input) =>
        run(getExperimentSchema, input, async (p) =>
          client.getExperiment({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
            experimentName: p.experimentName,
          })
        ),
    },
    {
      name: "experiments_create_or_update",
      description: "Creates or updates an Experiment (Experiments_CreateOrUpdate).",
      method: "PUT",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_CreateOrUpdate",
      inputSchema: createExperimentSchema,
      handler: (input) =>
        run(createExperimentSchema, input, async (p) =>
          client.createOrUpdateExperiment(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
              experimentName: p.experimentName,
            },
            p.body as Experiment
          )
        ),
    },
    {
      name: "experiments_update",
      description: "Updates an Experiment by Experiment id (Experiments_Update).",
      method: "PATCH",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_Update",
      inputSchema: updateExperimentSchema,
      handler: (input) =>
        run(updateExperimentSchema, input, async (p) =>
          client.updateExperiment(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
              experimentName: p.experimentName,
            },
            p.body as ExperimentUpdateModel
          )
        ),
    },
    {
      name: "experiments_delete",
      description: "Deletes an Experiment (Experiments_Delete).",
      method: "DELETE",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_Delete",
      inputSchema: deleteExperimentSchema,
      handler: (input) =>
        run(deleteExperimentSchema, input, async (p) => {
          await client.deleteExperiment({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
            experimentName: p.experimentName,
          });
          return { deleted: p.experimentName };
        }),
    },
    {
      name: "reports_get_latency_scorecards",
      description: "Gets a Latency Scorecard for a given Experiment (Reports_GetLatencyScorecards).",
      method: "GET",
      path: `${EXPERIMENT_PATH}/LatencyScorecard`,
      operationId: "Reports_GetLatencyScorecards",
      inputSchema: latencySchema,
      handler: (input) =>
        run(latencySchema, input, async (p) =>
          client.getLatencyScorecard(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
              experimentName: p.experimentName,
            },
            {
              aggregationInterval: p.aggregationInterval,
              endDateTimeUTC: p.endDateTimeUTC,
              country: p.country,
            }
          )
        ),
    },
    {
      name: "reports_get_timeseries",
      description: "Gets a Timeseries for a given Experiment (Reports_GetTimeseries).",
      method: "GET",
      path: `${EXPERIMENT_PATH}/Timeseries`,
      operationId: "Reports_GetTimeseries",
      inputSchema: timeseriesSchema,
      handler: (input) =>
        run(timeseriesSchema, input, async (p) =>
          client.getTimeseries(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              profileName: p.profileName,
              experimentName: p.experimentName,
            },
            {
              startDateTimeUTC: p.startDateTimeUTC,
              endDateTimeUTC: p.endDateTimeUTC,
              aggregationInterval: p.aggregationInterval,
              timeseriesType: p.timeseriesType,
              endpoint: p.endpoint,
              country: p.country,
            }
          )
        ),
    },
    {
      name: "preconfigured_endpoints_list",
      description: "Gets a list of Preconfigured Endpoints (PreconfiguredEndpoints_List).",
      method: "GET",
      path: `${PROFILE_PATH}/PreconfiguredEndpoints`,
      operationId: "PreconfiguredEndpoints_List",
      inputSchema: preconfiguredSchema,
      handler: (input) =>
        run(preconfiguredSchema, input, async (p) =>
          client.listPreconfiguredEndpoints({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            profileName: p.profileName,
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
