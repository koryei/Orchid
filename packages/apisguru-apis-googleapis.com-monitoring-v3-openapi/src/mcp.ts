import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Monitoring API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-monitoring-v3-openapi";
const SERVER_VERSION = "v3";

/** JSON-safe object schema for free-form Google API payloads. */
const jsonObject = z.record(z.string(), z.unknown());

const resourceName = (label: string): z.ZodString =>
  z.string().min(1).describe(`${label}, e.g. projects/my-project`);

const pageSize = z.number().int().optional().describe("Maximum number of results in a single page.");
const pageToken = z.string().optional().describe("nextPageToken from a previous call.");
const filter = z.string().optional().describe("Filter expression (sorting-and-filtering syntax).");
const orderBy = z.string().optional().describe("Comma-separated list of fields to sort by.");
const view = z
  .enum(["VIEW_UNSPECIFIED", "FULL", "EXPLICIT"])
  .optional()
  .describe("View of the returned resources.");

/** `{ name, body }` schema shared by every write operation scoped to a resource. */
function bodySchema(resource: string, payload: string): z.ZodObject<{ name: z.ZodString; body: z.ZodType<JsonObject> }> {
  return z
    .object({
      name: resourceName(resource),
      body: jsonObject.describe(payload),
    })
    .strict();
}

const uptimeCheckIpsList = z.object({ pageSize, pageToken }).strict();

const sloDelete = z
  .object({
    name: resourceName("ServiceLevelObjective resource name"),
    force: z.boolean().optional().describe("Delete even when referenced by alert policies."),
  })
  .strict();

const sloGet = z.object({ name: resourceName("ServiceLevelObjective resource name"), view }).strict();

const sloPatch = z
  .object({
    name: resourceName("ServiceLevelObjective resource name"),
    updateMask: z.string().optional().describe("Field paths defining which fields to update."),
    body: jsonObject.describe("ServiceLevelObjective payload."),
  })
  .strict();

const groupUpdate = z
  .object({
    name: resourceName("Group resource name"),
    validateOnly: z.boolean().optional().describe("Validate the request without updating."),
    body: jsonObject.describe("Group payload."),
  })
  .strict();

const alertPoliciesList = z
  .object({ name: resourceName("Project resource name"), filter, orderBy, pageSize, pageToken })
  .strict();

const alertPolicyCreate = bodySchema("Project", "AlertPolicy payload.");
const collectdCreate = bodySchema("Project", "CreateCollectdTimeSeriesRequest payload.");

const groupsList = z
  .object({
    name: resourceName("Project resource name"),
    ancestorsOfGroup: z.string().optional().describe("Return ancestors of the given group."),
    childrenOfGroup: z.string().optional().describe("Return children of the given group."),
    descendantsOfGroup: z.string().optional().describe("Return descendants of the given group."),
    pageSize,
    pageToken,
  })
  .strict();

const groupsCreate = z
  .object({
    name: resourceName("Project resource name"),
    validateOnly: z.boolean().optional().describe("Validate the request without creating."),
    body: jsonObject.describe("Group payload."),
  })
  .strict();

const groupMembersList = z
  .object({
    name: resourceName("Group resource name"),
    filter,
    intervalEndTime: z.string().optional().describe("End of the time interval (RFC 3339)."),
    intervalStartTime: z.string().optional().describe("Start of the time interval (RFC 3339)."),
    pageSize,
    pageToken,
  })
  .strict();

const descriptorsList = z.object({ name: resourceName("Project resource name"), filter, pageSize, pageToken }).strict();

const metricDescriptorCreate = bodySchema("Project", "MetricDescriptor payload.");

const channelDescriptorsList = z.object({ name: resourceName("Project resource name"), pageSize, pageToken }).strict();

const channelsList = z
  .object({ name: resourceName("Project resource name"), filter, orderBy, pageSize, pageToken })
  .strict();

const channelCreate = bodySchema("Project", "NotificationChannel payload.");

const timeSeriesList = z
  .object({
    name: resourceName("Project, organization or folder resource name"),
    filter: z.string().optional().describe("Monitoring filter selecting the time series."),
    intervalEndTime: z.string().optional().describe("End of the time interval (RFC 3339)."),
    intervalStartTime: z.string().optional().describe("Start of the time interval (RFC 3339)."),
    aggregationAlignmentPeriod: z.string().optional().describe("Aggregation alignment period."),
    aggregationCrossSeriesReducer: z.string().optional().describe("Aggregation cross-series reducer."),
    aggregationGroupByFields: z.array(z.string()).optional().describe("Aggregation group-by fields."),
    aggregationPerSeriesAligner: z.string().optional().describe("Aggregation per-series aligner."),
    secondaryAggregationAlignmentPeriod: z.string().optional().describe("Secondary alignment period."),
    secondaryAggregationCrossSeriesReducer: z.string().optional().describe("Secondary reducer."),
    secondaryAggregationGroupByFields: z.array(z.string()).optional().describe("Secondary group-by fields."),
    secondaryAggregationPerSeriesAligner: z.string().optional().describe("Secondary aligner."),
    orderBy,
    pageSize,
    pageToken,
    view: z.enum(["FULL", "HEADERS"]).optional().describe("Which time series information to return."),
  })
  .strict();

const timeSeriesCreate = bodySchema("Project", "CreateTimeSeriesRequest payload.");
const timeSeriesCreateService = bodySchema("Project", "CreateTimeSeriesRequest payload.");
const timeSeriesQuery = bodySchema("Project", "QueryTimeSeriesRequest payload.");

const getVerificationCode = z
  .object({
    name: resourceName("NotificationChannel resource name"),
    expireTime: z.string().optional().describe("Desired expiration time (RFC 3339)."),
  })
  .strict();

const nameOnly = z.object({ name: resourceName("NotificationChannel resource name") }).strict();

const verifyChannel = z
  .object({
    name: resourceName("NotificationChannel resource name"),
    code: z.string().min(1).describe("Verification code delivered to the channel."),
  })
  .strict();

const slosList = z
  .object({ parent: resourceName("Parent Service or workspace resource name"), filter, pageSize, pageToken, view })
  .strict();

const slosCreate = z
  .object({
    parent: resourceName("Parent Service resource name"),
    serviceLevelObjectiveId: z.string().optional().describe("Optional SLO id to use."),
    body: jsonObject.describe("ServiceLevelObjective payload."),
  })
  .strict();

const servicesList = z
  .object({ parent: resourceName("Project or workspace resource name"), filter, pageSize, pageToken })
  .strict();

const servicesCreate = z
  .object({
    parent: resourceName("Parent Metrics Scope resource name"),
    serviceId: z.string().optional().describe("Optional Service id to use."),
    body: jsonObject.describe("Service payload."),
  })
  .strict();

const snoozesList = z
  .object({ parent: resourceName("Project resource name"), filter, pageSize, pageToken })
  .strict();

const snoozesCreate = z
  .object({ parent: resourceName("Project resource name"), body: jsonObject.describe("Snooze payload.") })
  .strict();

const uptimeConfigsList = z
  .object({ parent: resourceName("Project resource name"), filter, pageSize, pageToken })
  .strict();

const uptimeConfigsCreate = z
  .object({
    parent: resourceName("Project resource name"),
    body: jsonObject.describe("UptimeCheckConfig payload."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "uptime_check_ips_list",
      description: "Returns the list of IP addresses that uptime checkers run from (GET /v3/uptimeCheckIps).",
      method: "GET",
      path: "/v3/uptimeCheckIps",
      operationId: "monitoring.uptimeCheckIps.list",
      inputSchema: uptimeCheckIpsList,
      handler: (input) =>
        run(uptimeCheckIpsList, input, (p) => client.listUptimeCheckIps({ pageSize: p.pageSize, pageToken: p.pageToken })),
    },
    {
      name: "service_level_objectives_delete",
      description: "Delete the given ServiceLevelObjective (DELETE /v3/{name}).",
      method: "DELETE",
      path: "/v3/{name}",
      operationId: "monitoring.services.serviceLevelObjectives.delete",
      inputSchema: sloDelete,
      handler: (input) =>
        run(sloDelete, input, (p) => client.deleteServiceLevelObjective(p.name, { force: p.force })),
    },
    {
      name: "service_level_objectives_get",
      description: "Get a ServiceLevelObjective by name (GET /v3/{name}).",
      method: "GET",
      path: "/v3/{name}",
      operationId: "monitoring.services.serviceLevelObjectives.get",
      inputSchema: sloGet,
      handler: (input) => run(sloGet, input, (p) => client.getServiceLevelObjective(p.name, { view: p.view })),
    },
    {
      name: "service_level_objectives_patch",
      description: "Update the given ServiceLevelObjective (PATCH /v3/{name}).",
      method: "PATCH",
      path: "/v3/{name}",
      operationId: "monitoring.services.serviceLevelObjectives.patch",
      inputSchema: sloPatch,
      handler: (input) =>
        run(sloPatch, input, (p) =>
          client.patchServiceLevelObjective(p.name, p.body, { updateMask: p.updateMask })
        ),
    },
    {
      name: "groups_update",
      description: "Updates an existing group (PUT /v3/{name}).",
      method: "PUT",
      path: "/v3/{name}",
      operationId: "monitoring.projects.groups.update",
      inputSchema: groupUpdate,
      handler: (input) =>
        run(groupUpdate, input, (p) => client.updateGroup(p.name, p.body, { validateOnly: p.validateOnly })),
    },
    {
      name: "alert_policies_list",
      description: "Lists the existing alerting policies for the workspace (GET /v3/{name}/alertPolicies).",
      method: "GET",
      path: "/v3/{name}/alertPolicies",
      operationId: "monitoring.projects.alertPolicies.list",
      inputSchema: alertPoliciesList,
      handler: (input) =>
        run(alertPoliciesList, input, (p) =>
          client.listAlertPolicies(p.name, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "alert_policies_create",
      description: "Creates a new alerting policy (POST /v3/{name}/alertPolicies).",
      method: "POST",
      path: "/v3/{name}/alertPolicies",
      operationId: "monitoring.projects.alertPolicies.create",
      inputSchema: alertPolicyCreate,
      handler: (input) => run(alertPolicyCreate, input, (p) => client.createAlertPolicy(p.name, p.body)),
    },
    {
      name: "collectd_time_series_create",
      description: "Cloud Monitoring Agent only: creates a new time series (POST /v3/{name}/collectdTimeSeries).",
      method: "POST",
      path: "/v3/{name}/collectdTimeSeries",
      operationId: "monitoring.projects.collectdTimeSeries.create",
      inputSchema: collectdCreate,
      handler: (input) => run(collectdCreate, input, (p) => client.createCollectdTimeSeries(p.name, p.body)),
    },
    {
      name: "groups_list",
      description: "Lists the existing groups (GET /v3/{name}/groups).",
      method: "GET",
      path: "/v3/{name}/groups",
      operationId: "monitoring.projects.groups.list",
      inputSchema: groupsList,
      handler: (input) =>
        run(groupsList, input, (p) =>
          client.listGroups(p.name, {
            ancestorsOfGroup: p.ancestorsOfGroup,
            childrenOfGroup: p.childrenOfGroup,
            descendantsOfGroup: p.descendantsOfGroup,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "groups_create",
      description: "Creates a new group (POST /v3/{name}/groups).",
      method: "POST",
      path: "/v3/{name}/groups",
      operationId: "monitoring.projects.groups.create",
      inputSchema: groupsCreate,
      handler: (input) =>
        run(groupsCreate, input, (p) => client.createGroup(p.name, p.body, { validateOnly: p.validateOnly })),
    },
    {
      name: "group_members_list",
      description: "Lists the monitored resources that are members of a group (GET /v3/{name}/members).",
      method: "GET",
      path: "/v3/{name}/members",
      operationId: "monitoring.projects.groups.members.list",
      inputSchema: groupMembersList,
      handler: (input) =>
        run(groupMembersList, input, (p) =>
          client.listGroupMembers(p.name, {
            filter: p.filter,
            intervalEndTime: p.intervalEndTime,
            intervalStartTime: p.intervalStartTime,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "metric_descriptors_list",
      description: "Lists metric descriptors that match a filter (GET /v3/{name}/metricDescriptors).",
      method: "GET",
      path: "/v3/{name}/metricDescriptors",
      operationId: "monitoring.projects.metricDescriptors.list",
      inputSchema: descriptorsList,
      handler: (input) =>
        run(descriptorsList, input, (p) =>
          client.listMetricDescriptors(p.name, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "metric_descriptors_create",
      description: "Creates a new metric descriptor (POST /v3/{name}/metricDescriptors).",
      method: "POST",
      path: "/v3/{name}/metricDescriptors",
      operationId: "monitoring.projects.metricDescriptors.create",
      inputSchema: metricDescriptorCreate,
      handler: (input) =>
        run(metricDescriptorCreate, input, (p) => client.createMetricDescriptor(p.name, p.body)),
    },
    {
      name: "monitored_resource_descriptors_list",
      description:
        "Lists monitored resource descriptors that match a filter (GET /v3/{name}/monitoredResourceDescriptors).",
      method: "GET",
      path: "/v3/{name}/monitoredResourceDescriptors",
      operationId: "monitoring.projects.monitoredResourceDescriptors.list",
      inputSchema: descriptorsList,
      handler: (input) =>
        run(descriptorsList, input, (p) =>
          client.listMonitoredResourceDescriptors(p.name, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "notification_channel_descriptors_list",
      description:
        "Lists the descriptors for supported channel types (GET /v3/{name}/notificationChannelDescriptors).",
      method: "GET",
      path: "/v3/{name}/notificationChannelDescriptors",
      operationId: "monitoring.projects.notificationChannelDescriptors.list",
      inputSchema: channelDescriptorsList,
      handler: (input) =>
        run(channelDescriptorsList, input, (p) =>
          client.listNotificationChannelDescriptors(p.name, { pageSize: p.pageSize, pageToken: p.pageToken })
        ),
    },
    {
      name: "notification_channels_list",
      description:
        "Lists the notification channels that have been created for the project (GET /v3/{name}/notificationChannels).",
      method: "GET",
      path: "/v3/{name}/notificationChannels",
      operationId: "monitoring.projects.notificationChannels.list",
      inputSchema: channelsList,
      handler: (input) =>
        run(channelsList, input, (p) =>
          client.listNotificationChannels(p.name, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "notification_channels_create",
      description: "Creates a new notification channel (POST /v3/{name}/notificationChannels).",
      method: "POST",
      path: "/v3/{name}/notificationChannels",
      operationId: "monitoring.projects.notificationChannels.create",
      inputSchema: channelCreate,
      handler: (input) => run(channelCreate, input, (p) => client.createNotificationChannel(p.name, p.body)),
    },
    {
      name: "time_series_list",
      description: "Lists time series that match a filter (GET /v3/{name}/timeSeries).",
      method: "GET",
      path: "/v3/{name}/timeSeries",
      operationId: "monitoring.projects.timeSeries.list",
      inputSchema: timeSeriesList,
      handler: (input) =>
        run(timeSeriesList, input, (p) =>
          client.listTimeSeries(p.name, {
            filter: p.filter,
            intervalEndTime: p.intervalEndTime,
            intervalStartTime: p.intervalStartTime,
            aggregationAlignmentPeriod: p.aggregationAlignmentPeriod,
            aggregationCrossSeriesReducer: p.aggregationCrossSeriesReducer,
            aggregationGroupByFields: p.aggregationGroupByFields,
            aggregationPerSeriesAligner: p.aggregationPerSeriesAligner,
            secondaryAggregationAlignmentPeriod: p.secondaryAggregationAlignmentPeriod,
            secondaryAggregationCrossSeriesReducer: p.secondaryAggregationCrossSeriesReducer,
            secondaryAggregationGroupByFields: p.secondaryAggregationGroupByFields,
            secondaryAggregationPerSeriesAligner: p.secondaryAggregationPerSeriesAligner,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "time_series_create",
      description: "Creates or adds data to one or more time series (POST /v3/{name}/timeSeries).",
      method: "POST",
      path: "/v3/{name}/timeSeries",
      operationId: "monitoring.projects.timeSeries.create",
      inputSchema: timeSeriesCreate,
      handler: (input) => run(timeSeriesCreate, input, (p) => client.createTimeSeries(p.name, p.body)),
    },
    {
      name: "time_series_create_service",
      description:
        "Creates or adds data to one or more service time series (POST /v3/{name}/timeSeries:createService).",
      method: "POST",
      path: "/v3/{name}/timeSeries:createService",
      operationId: "monitoring.projects.timeSeries.createService",
      inputSchema: timeSeriesCreateService,
      handler: (input) => run(timeSeriesCreateService, input, (p) => client.createServiceTimeSeries(p.name, p.body)),
    },
    {
      name: "time_series_query",
      description: "Queries time series using Monitoring Query Language (POST /v3/{name}/timeSeries:query).",
      method: "POST",
      path: "/v3/{name}/timeSeries:query",
      operationId: "monitoring.projects.timeSeries.query",
      inputSchema: timeSeriesQuery,
      handler: (input) => run(timeSeriesQuery, input, (p) => client.queryTimeSeries(p.name, p.body)),
    },
    {
      name: "notification_channels_get_verification_code",
      description:
        "Requests a verification code for an already verified channel (POST /v3/{name}:getVerificationCode).",
      method: "POST",
      path: "/v3/{name}:getVerificationCode",
      operationId: "monitoring.projects.notificationChannels.getVerificationCode",
      inputSchema: getVerificationCode,
      handler: (input) =>
        run(getVerificationCode, input, (p) =>
          client.getNotificationChannelVerificationCode(
            p.name,
            p.expireTime === undefined ? {} : { expireTime: p.expireTime }
          )
        ),
    },
    {
      name: "notification_channels_send_verification_code",
      description: "Causes a verification code to be delivered to the channel (POST /v3/{name}:sendVerificationCode).",
      method: "POST",
      path: "/v3/{name}:sendVerificationCode",
      operationId: "monitoring.projects.notificationChannels.sendVerificationCode",
      inputSchema: nameOnly,
      handler: (input) =>
        run(nameOnly, input, (p) => client.sendNotificationChannelVerificationCode(p.name)),
    },
    {
      name: "notification_channels_verify",
      description: "Verifies a NotificationChannel by proving receipt of the code (POST /v3/{name}:verify).",
      method: "POST",
      path: "/v3/{name}:verify",
      operationId: "monitoring.projects.notificationChannels.verify",
      inputSchema: verifyChannel,
      handler: (input) =>
        run(verifyChannel, input, (p) => client.verifyNotificationChannel(p.name, { code: p.code })),
    },
    {
      name: "service_level_objectives_list",
      description: "List the ServiceLevelObjectives for the given Service (GET /v3/{parent}/serviceLevelObjectives).",
      method: "GET",
      path: "/v3/{parent}/serviceLevelObjectives",
      operationId: "monitoring.services.serviceLevelObjectives.list",
      inputSchema: slosList,
      handler: (input) =>
        run(slosList, input, (p) =>
          client.listServiceLevelObjectives(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            view: p.view,
          })
        ),
    },
    {
      name: "service_level_objectives_create",
      description: "Create a ServiceLevelObjective for the given Service (POST /v3/{parent}/serviceLevelObjectives).",
      method: "POST",
      path: "/v3/{parent}/serviceLevelObjectives",
      operationId: "monitoring.services.serviceLevelObjectives.create",
      inputSchema: slosCreate,
      handler: (input) =>
        run(slosCreate, input, (p) =>
          client.createServiceLevelObjective(p.parent, p.body, {
            serviceLevelObjectiveId: p.serviceLevelObjectiveId,
          })
        ),
    },
    {
      name: "services_list",
      description: "List Services for this Metrics Scope (GET /v3/{parent}/services).",
      method: "GET",
      path: "/v3/{parent}/services",
      operationId: "monitoring.services.list",
      inputSchema: servicesList,
      handler: (input) =>
        run(servicesList, input, (p) =>
          client.listServices(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "services_create",
      description: "Create a Service (POST /v3/{parent}/services).",
      method: "POST",
      path: "/v3/{parent}/services",
      operationId: "monitoring.services.create",
      inputSchema: servicesCreate,
      handler: (input) =>
        run(servicesCreate, input, (p) => client.createService(p.parent, p.body, { serviceId: p.serviceId })),
    },
    {
      name: "snoozes_list",
      description: "Lists the Snoozes associated with a project (GET /v3/{parent}/snoozes).",
      method: "GET",
      path: "/v3/{parent}/snoozes",
      operationId: "monitoring.projects.snoozes.list",
      inputSchema: snoozesList,
      handler: (input) =>
        run(snoozesList, input, (p) =>
          client.listSnoozes(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "snoozes_create",
      description: "Creates a Snooze that prevents matching alerts from being opened (POST /v3/{parent}/snoozes).",
      method: "POST",
      path: "/v3/{parent}/snoozes",
      operationId: "monitoring.projects.snoozes.create",
      inputSchema: snoozesCreate,
      handler: (input) => run(snoozesCreate, input, (p) => client.createSnooze(p.parent, p.body)),
    },
    {
      name: "uptime_check_configs_list",
      description:
        "Lists the existing valid Uptime check configurations for the project (GET /v3/{parent}/uptimeCheckConfigs).",
      method: "GET",
      path: "/v3/{parent}/uptimeCheckConfigs",
      operationId: "monitoring.projects.uptimeCheckConfigs.list",
      inputSchema: uptimeConfigsList,
      handler: (input) =>
        run(uptimeConfigsList, input, (p) =>
          client.listUptimeCheckConfigs(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
          })
        ),
    },
    {
      name: "uptime_check_configs_create",
      description: "Creates a new Uptime check configuration (POST /v3/{parent}/uptimeCheckConfigs).",
      method: "POST",
      path: "/v3/{parent}/uptimeCheckConfigs",
      operationId: "monitoring.projects.uptimeCheckConfigs.create",
      inputSchema: uptimeConfigsCreate,
      handler: (input) =>
        run(uptimeConfigsCreate, input, (p) => client.createUptimeCheckConfig(p.parent, p.body)),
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
