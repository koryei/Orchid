import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Chrome Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-chromemanagement-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for the fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota-tracking identity for server-side use"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media or multipart)"),
} as const;

const customerSchema = z.string().min(1).describe("Customer id, or \"my_customer\" for the calling account");
const parentSchema = z.string().min(1).describe("Parent resource name, e.g. customers/my_customer");
const nameSchema = z.string().min(1).describe("Full resource name of the target resource");

const countAppRequestsSchema = z
  .object({
    customer: customerSchema,
    orderBy: z.string().min(1).optional().describe("Order field: request_count or latest_request_time"),
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    pageSize: z.number().int().positive().max(50).optional().describe("Page size, max 50"),
    pageToken: z.string().min(1).optional().describe("Token for the page to return"),
    ...commonFields,
  })
  .strict();

const browsersNeedingAttentionSchema = z
  .object({
    customer: customerSchema,
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    ...commonFields,
  })
  .strict();

const autoExpirationSchema = z
  .object({
    customer: customerSchema,
    maxAueDate: z.string().min(1).optional().describe("Maximum auto-update-expiration date, yyyy-mm-dd"),
    minAueDate: z.string().min(1).optional().describe("Minimum auto-update-expiration date, yyyy-mm-dd"),
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    ...commonFields,
  })
  .strict();

const devicesThatNeedAttentionSchema = z
  .object({
    customer: customerSchema,
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    readMask: z.string().min(1).optional().describe("Mask of the fields to populate in the report"),
    ...commonFields,
  })
  .strict();

const hardwareFleetSchema = z
  .object({
    customer: customerSchema,
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    readMask: z.string().min(1).optional().describe("Mask of the fields to populate in the report"),
    ...commonFields,
  })
  .strict();

const countVersionsSchema = z
  .object({
    customer: customerSchema,
    filter: z.string().min(1).optional().describe("EBNF filter, supported field: last_active_date"),
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    pageSize: z.number().int().positive().max(100).optional().describe("Page size, max 100"),
    pageToken: z.string().min(1).optional().describe("Token for the page to return"),
    ...commonFields,
  })
  .strict();

const countInstalledAppsSchema = z
  .object({
    customer: customerSchema,
    filter: z.string().min(1).optional().describe("EBNF filter over app_name, app_type, install_type and more"),
    orderBy: z.string().min(1).optional().describe("Order field such as app_name or total_install_count"),
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    pageSize: z.number().int().positive().max(100).optional().describe("Page size, max 100"),
    pageToken: z.string().min(1).optional().describe("Token for the page to return"),
    ...commonFields,
  })
  .strict();

const printingSummaryFields = {
  filter: z.string().min(1).optional().describe("EBNF filter, only >= and <= on complete_time are supported"),
  orderBy: z.string().min(1).optional().describe("Order field for the printed report"),
  pageSize: z.number().int().positive().max(100).optional().describe("Page size, max 100"),
  pageToken: z.string().min(1).optional().describe("Token for the page to return"),
  printerOrgUnitId: z.string().min(1).optional().describe("Organizational unit ID restricting printers"),
} as const;

const countPrintJobsByPrinterSchema = z
  .object({ customer: customerSchema, ...printingSummaryFields, ...commonFields })
  .strict();

const countPrintJobsByUserSchema = z
  .object({ customer: customerSchema, ...printingSummaryFields, ...commonFields })
  .strict();

const enumeratePrintJobsSchema = z
  .object({ customer: customerSchema, ...printingSummaryFields, ...commonFields })
  .strict();

const findInstalledAppDevicesSchema = z
  .object({
    customer: customerSchema,
    appId: z.string().min(1).optional().describe("32-character Chrome app id or Android package name"),
    appType: z
      .enum(["APP_TYPE_UNSPECIFIED", "EXTENSION", "APP", "THEME", "HOSTED_APP", "ANDROID_APP"])
      .optional()
      .describe("Type of the app"),
    filter: z.string().min(1).optional().describe("EBNF filter, supported field: last_active_date"),
    orderBy: z.string().min(1).optional().describe("Order field: machine or device_id"),
    orgUnitId: z.string().min(1).optional().describe("The organizational unit ID"),
    pageSize: z.number().int().positive().max(100).optional().describe("Page size, max 100"),
    pageToken: z.string().min(1).optional().describe("Token for the page to return"),
    ...commonFields,
  })
  .strict();

const notificationConfigDeleteSchema = z
  .object({ name: nameSchema, ...commonFields })
  .strict();

const telemetryUserGetSchema = z
  .object({
    name: nameSchema,
    readMask: z.string().min(1).optional().describe("Mask of the fields to return"),
    ...commonFields,
  })
  .strict();

const telemetryDevicesListSchema = z
  .object({
    parent: parentSchema,
    filter: z.string().min(1).optional().describe("Filter over org_unit_id, serial_number, device_id, reports_timestamp"),
    pageSize: z.number().int().positive().max(1000).optional().describe("Page size, max 1000"),
    pageToken: z.string().min(1).optional().describe("Token for the next page"),
    readMask: z.string().min(1).optional().describe("Mask of the fields to return"),
    ...commonFields,
  })
  .strict();

const telemetryEventsListSchema = z
  .object({
    parent: parentSchema,
    filter: z.string().min(1).optional().describe("Filter over device_id, user_id, org unit ids, timestamp, event_type"),
    pageSize: z.number().int().positive().max(1000).optional().describe("Page size, max 1000"),
    pageToken: z.string().min(1).optional().describe("Token for the next page"),
    readMask: z.string().min(1).optional().describe("Mask of the fields to return"),
    ...commonFields,
  })
  .strict();

const notificationConfigsListSchema = z
  .object({
    parent: parentSchema,
    pageSize: z.number().int().positive().max(100).optional().describe("Page size, max 100"),
    pageToken: z.string().min(1).optional().describe("Token for the next page"),
    ...commonFields,
  })
  .strict();

const notificationConfigBodySchema = z
  .object({
    googleCloudPubsubTopic: z.string().min(1).optional().describe("Pub/Sub topic receiving the notifications"),
    filter: z
      .object({
        deviceId: z.string().min(1).optional().describe("Only notify for this device"),
        deviceOrgUnitId: z.string().min(1).optional().describe("Only notify for devices in this org unit"),
        userEmail: z.string().min(1).optional().describe("Only notify for devices owned by this user"),
        userOrgUnitId: z.string().min(1).optional().describe("Only notify for users in this org unit"),
        telemetryEventNotificationFilter: z
          .object({
            eventTypes: z
              .array(
                z.enum([
                  "EVENT_TYPE_UNSPECIFIED",
                  "AUDIO_SEVERE_UNDERRUN",
                  "NETWORK_STATE_CHANGE",
                  "USB_ADDED",
                  "USB_REMOVED",
                  "NETWORK_HTTPS_LATENCY_CHANGE",
                  "WIFI_SIGNAL_STRENGTH_LOW",
                  "WIFI_SIGNAL_STRENGTH_RECOVERED",
                  "VPN_CONNECTION_STATE_CHANGE",
                ])
              )
              .min(1)
              .describe("Event types to notify about"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const notificationConfigsCreateSchema = z
  .object({
    parent: parentSchema,
    body: notificationConfigBodySchema,
    ...commonFields,
  })
  .strict();

const telemetryUsersListSchema = z
  .object({
    parent: parentSchema,
    filter: z.string().min(1).optional().describe("Filter over user_id and user_org_unit_id"),
    pageSize: z.number().int().positive().max(1000).optional().describe("Page size, max 1000"),
    pageToken: z.string().min(1).optional().describe("Token for the next page"),
    readMask: z.string().min(1).optional().describe("Mask of the fields to return"),
    ...commonFields,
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
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(issues));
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
      name: "apps_count_chrome_app_requests",
      description: "Generate a summary of Chrome app installation requests for a customer.",
      method: "GET",
      path: "/v1/{customer}/apps:countChromeAppRequests",
      operationId: "chromemanagement.customers.apps.countChromeAppRequests",
      inputSchema: countAppRequestsSchema,
      handler: (input) =>
        run(countAppRequestsSchema, input, (p) =>
          client.appsCountChromeAppRequests(p.customer, {
            orderBy: p.orderBy,
            orgUnitId: p.orgUnitId,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_chrome_browsers_needing_attention",
      description: "Count Chrome browsers recently enrolled, awaiting policy sync, or inactive.",
      method: "GET",
      path: "/v1/{customer}/reports:countChromeBrowsersNeedingAttention",
      operationId: "chromemanagement.customers.reports.countChromeBrowsersNeedingAttention",
      inputSchema: browsersNeedingAttentionSchema,
      handler: (input) =>
        run(browsersNeedingAttentionSchema, input, (p) =>
          client.reportsCountChromeBrowsersNeedingAttention(p.customer, {
            orgUnitId: p.orgUnitId,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_chrome_devices_reaching_auto_expiration_date",
      description: "Report the number of devices expiring in each month of a selected time frame.",
      method: "GET",
      path: "/v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate",
      operationId: "chromemanagement.customers.reports.countChromeDevicesReachingAutoExpirationDate",
      inputSchema: autoExpirationSchema,
      handler: (input) =>
        run(autoExpirationSchema, input, (p) =>
          client.reportsCountChromeDevicesReachingAutoExpirationDate(p.customer, {
            maxAueDate: p.maxAueDate,
            minAueDate: p.minAueDate,
            orgUnitId: p.orgUnitId,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_chrome_devices_that_need_attention",
      description: "Count ChromeOS devices without recent policy sync, user activity, updates, or compliance.",
      method: "GET",
      path: "/v1/{customer}/reports:countChromeDevicesThatNeedAttention",
      operationId: "chromemanagement.customers.reports.countChromeDevicesThatNeedAttention",
      inputSchema: devicesThatNeedAttentionSchema,
      handler: (input) =>
        run(devicesThatNeedAttentionSchema, input, (p) =>
          client.reportsCountChromeDevicesThatNeedAttention(p.customer, {
            orgUnitId: p.orgUnitId,
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_chrome_hardware_fleet_devices",
      description: "Count devices per hardware specification (CPU, memory, model, storage).",
      method: "GET",
      path: "/v1/{customer}/reports:countChromeHardwareFleetDevices",
      operationId: "chromemanagement.customers.reports.countChromeHardwareFleetDevices",
      inputSchema: hardwareFleetSchema,
      handler: (input) =>
        run(hardwareFleetSchema, input, (p) =>
          client.reportsCountChromeHardwareFleetDevices(p.customer, {
            orgUnitId: p.orgUnitId,
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_chrome_versions",
      description: "Generate a report of installed Chrome versions and their install counts.",
      method: "GET",
      path: "/v1/{customer}/reports:countChromeVersions",
      operationId: "chromemanagement.customers.reports.countChromeVersions",
      inputSchema: countVersionsSchema,
      handler: (input) =>
        run(countVersionsSchema, input, (p) =>
          client.reportsCountChromeVersions(p.customer, {
            filter: p.filter,
            orgUnitId: p.orgUnitId,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_installed_apps",
      description: "Generate a report of installed apps across managed browsers and devices.",
      method: "GET",
      path: "/v1/{customer}/reports:countInstalledApps",
      operationId: "chromemanagement.customers.reports.countInstalledApps",
      inputSchema: countInstalledAppsSchema,
      handler: (input) =>
        run(countInstalledAppsSchema, input, (p) =>
          client.reportsCountInstalledApps(p.customer, {
            filter: p.filter,
            orderBy: p.orderBy,
            orgUnitId: p.orgUnitId,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_print_jobs_by_printer",
      description: "Summarize printing done by each printer in an organizational unit.",
      method: "GET",
      path: "/v1/{customer}/reports:countPrintJobsByPrinter",
      operationId: "chromemanagement.customers.reports.countPrintJobsByPrinter",
      inputSchema: countPrintJobsByPrinterSchema,
      handler: (input) =>
        run(countPrintJobsByPrinterSchema, input, (p) =>
          client.reportsCountPrintJobsByPrinter(p.customer, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            printerOrgUnitId: p.printerOrgUnitId,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_count_print_jobs_by_user",
      description: "Summarize printing done by each user in an organizational unit.",
      method: "GET",
      path: "/v1/{customer}/reports:countPrintJobsByUser",
      operationId: "chromemanagement.customers.reports.countPrintJobsByUser",
      inputSchema: countPrintJobsByUserSchema,
      handler: (input) =>
        run(countPrintJobsByUserSchema, input, (p) =>
          client.reportsCountPrintJobsByUser(p.customer, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            printerOrgUnitId: p.printerOrgUnitId,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_enumerate_print_jobs",
      description: "List print jobs, optionally filtered by completion time, printer, or user.",
      method: "GET",
      path: "/v1/{customer}/reports:enumeratePrintJobs",
      operationId: "chromemanagement.customers.reports.enumeratePrintJobs",
      inputSchema: enumeratePrintJobsSchema,
      handler: (input) =>
        run(enumeratePrintJobsSchema, input, (p) =>
          client.reportsEnumeratePrintJobs(p.customer, {
            filter: p.filter,
            orderBy: p.orderBy,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            printerOrgUnitId: p.printerOrgUnitId,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "reports_find_installed_app_devices",
      description: "Report managed Chrome browser devices that have a specified app installed.",
      method: "GET",
      path: "/v1/{customer}/reports:findInstalledAppDevices",
      operationId: "chromemanagement.customers.reports.findInstalledAppDevices",
      inputSchema: findInstalledAppDevicesSchema,
      handler: (input) =>
        run(findInstalledAppDevicesSchema, input, (p) =>
          client.reportsFindInstalledAppDevices(p.customer, {
            appId: p.appId,
            appType: p.appType,
            filter: p.filter,
            orderBy: p.orderBy,
            orgUnitId: p.orgUnitId,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_notification_configs_delete",
      description: "Delete a telemetry notification config by resource name.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "chromemanagement.customers.telemetry.notificationConfigs.delete",
      inputSchema: notificationConfigDeleteSchema,
      handler: (input) =>
        run(notificationConfigDeleteSchema, input, (p) =>
          client.notificationConfigsDelete(p.name, {
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_users_get",
      description: "Get a single telemetry user by resource name.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "chromemanagement.customers.telemetry.users.get",
      inputSchema: telemetryUserGetSchema,
      handler: (input) =>
        run(telemetryUserGetSchema, input, (p) =>
          client.telemetryUsersGet(p.name, {
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_devices_list",
      description: "List telemetry devices for a customer with optional filtering and field masks.",
      method: "GET",
      path: "/v1/{parent}/telemetry/devices",
      operationId: "chromemanagement.customers.telemetry.devices.list",
      inputSchema: telemetryDevicesListSchema,
      handler: (input) =>
        run(telemetryDevicesListSchema, input, (p) =>
          client.telemetryDevicesList(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_events_list",
      description: "List telemetry events for a customer, filterable by device, user, org unit, and event type.",
      method: "GET",
      path: "/v1/{parent}/telemetry/events",
      operationId: "chromemanagement.customers.telemetry.events.list",
      inputSchema: telemetryEventsListSchema,
      handler: (input) =>
        run(telemetryEventsListSchema, input, (p) =>
          client.telemetryEventsList(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_notification_configs_list",
      description: "List all telemetry notification configs owned by a parent resource.",
      method: "GET",
      path: "/v1/{parent}/telemetry/notificationConfigs",
      operationId: "chromemanagement.customers.telemetry.notificationConfigs.list",
      inputSchema: notificationConfigsListSchema,
      handler: (input) =>
        run(notificationConfigsListSchema, input, (p) =>
          client.notificationConfigsList(p.parent, {
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_notification_configs_create",
      description: "Create a telemetry notification config publishing matching events to Pub/Sub.",
      method: "POST",
      path: "/v1/{parent}/telemetry/notificationConfigs",
      operationId: "chromemanagement.customers.telemetry.notificationConfigs.create",
      inputSchema: notificationConfigsCreateSchema,
      handler: (input) =>
        run(notificationConfigsCreateSchema, input, (p) =>
          client.notificationConfigsCreate(p.parent, p.body, {
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
          })
        ),
    },
    {
      name: "telemetry_users_list",
      description: "List telemetry users for a customer with optional filtering and field masks.",
      method: "GET",
      path: "/v1/{parent}/telemetry/users",
      operationId: "chromemanagement.customers.telemetry.users.list",
      inputSchema: telemetryUsersListSchema,
      handler: (input) =>
        run(telemetryUsersListSchema, input, (p) =>
          client.telemetryUsersList(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            readMask: p.readMask,
            key: p.key,
            accessToken: p.accessToken,
            alt: p.alt,
            fields: p.fields,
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

export type { ClientOptions };
