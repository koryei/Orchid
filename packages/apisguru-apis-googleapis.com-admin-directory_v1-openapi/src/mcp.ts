/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Admin
 * SDK Directory API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DirectoryClient}.
 */
import { z } from "zod";
import { DirectoryClient } from "./client";

/** A single MCP tool exposing one Directory API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DirectoryClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DirectoryClient) => Promise<unknown>;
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
    handler: (args: unknown, client: DirectoryClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const id = (what: string): z.ZodString => z.string().min(1).max(512).describe(what);

const customerId = id("Google Workspace customer identifier or the `my_customer` alias");
const customer = id("Google Workspace customer identifier");
const customerKey = id("Customer key identifying the account");
const deviceId = id("Chrome OS device identifier");
const resourceId = id("Mobile device resource identifier");
const commandId = id("Chrome OS device command identifier");
const orgUnitPath = id("Organizational unit full path (minus the leading slash) or its unique ID");
const schemaKey = id("Schema name or immutable schema ID");
const domainAliasName = id("Domain alias name");
const domainName = id("Domain name");
const buildingId = id("Building identifier");
const calendarResourceId = id("Calendar resource identifier");
const featureKey = id("Feature identifier");
const oldName = id("Current feature identifier");
const roleAssignmentId = id("Role assignment identifier");
const roleId = id("Role identifier");
const groupKey = id("Group email address, alias, or unique ID");
const memberKey = id("Member primary email address, alias, or unique ID");
const alias = id("Alias email address");
const userKey = id("User primary email address, alias email address, or unique user ID");
const clientId = id("OAuth client ID of the application the token was issued to");
const codeId = z.number().int().describe("Unique ID of the application-specific password");
const name = id("Resource name, e.g. `customers/{customer.id}/printServers/{print_server.id}`");
const parent = id("Parent resource name, e.g. `customers/{customer.id}`");

const projection = z.enum(["BASIC", "FULL"]).describe("Restrict information to a set of selected fields");
const sortOrder = z.enum(["ASCENDING", "DESCENDING"]).describe("Result sort direction");
const coordinatesSource = z
  .enum(["CLIENT_SPECIFIED", "RESOLVED_FROM_ADDRESS", "SOURCE_UNSPECIFIED"])
  .describe("Source from which building coordinates are derived");

const jsonBody = <T extends string>(what: T): z.ZodRecord<z.ZodString, z.ZodUnknown> =>
  z.record(z.string(), z.unknown()).describe(`JSON request body: ${what}`);

const emptySchema = z.object({}).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "chromeos_devices_list",
    description: "Lists Chrome OS devices for a customer, with filtering, sorting and pagination.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos",
    inputSchema: z
      .object({
        customerId,
        includeChildOrgunits: z.boolean().optional(),
        maxResults: z.number().int().min(1).optional(),
        orderBy: z
          .enum(["annotatedLocation", "annotatedUser", "lastSync", "notes", "serialNumber", "status"])
          .optional(),
        orgUnitPath: z.string().optional(),
        pageToken: z.string().optional(),
        projection: projection.optional(),
        query: z.string().optional(),
        sortOrder: sortOrder.optional(),
      })
      .strict(),
    handler: (input, client) => client.chromeosList(input.customerId, input),
  }),
  defineTool({
    name: "chromeos_devices_move_to_ou",
    description: "Moves or inserts up to 50 Chrome OS devices into an organizational unit.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu",
    inputSchema: z
      .object({
        customerId,
        orgUnitPath: z.string().describe("Full path of the target organizational unit or its ID"),
        deviceIds: z.array(z.string().min(1)).max(50).describe("Chrome OS devices to move"),
      })
      .strict(),
    handler: (input, client) =>
      client.chromeosMoveDevicesToOu(input.customerId, input.orgUnitPath, { deviceIds: input.deviceIds }),
  }),
  defineTool({
    name: "chromeos_devices_get",
    description: "Retrieves the properties of a single Chrome OS device.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}",
    inputSchema: z.object({ customerId, deviceId, projection: projection.optional() }).strict(),
    handler: (input, client) => client.chromeosGet(input.customerId, input.deviceId, { projection: input.projection }),
  }),
  defineTool({
    name: "chromeos_devices_patch",
    description: "Patches updatable Chrome OS device properties such as annotatedUser or orgUnitPath.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}",
    inputSchema: z
      .object({ customerId, deviceId, projection: projection.optional(), body: jsonBody("ChromeOsDevice patch") })
      .strict(),
    handler: (input, client) =>
      client.chromeosPatch(input.customerId, input.deviceId, input.body, { projection: input.projection }),
  }),
  defineTool({
    name: "chromeos_devices_update",
    description: "Updates updatable Chrome OS device properties.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}",
    inputSchema: z
      .object({ customerId, deviceId, projection: projection.optional(), body: jsonBody("ChromeOsDevice update") })
      .strict(),
    handler: (input, client) =>
      client.chromeosUpdate(input.customerId, input.deviceId, input.body, { projection: input.projection }),
  }),
  defineTool({
    name: "chromeos_commands_get",
    description: "Gets data about a specific command issued to a Chrome OS device.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}/commands/{commandId}",
    inputSchema: z.object({ customerId, deviceId, commandId }).strict(),
    handler: (input, client) => client.commandsGet(input.customerId, input.deviceId, input.commandId),
  }),
  defineTool({
    name: "chromeos_issue_command",
    description: "Issues a command (reboot, screenshot, wipe users, capture logs, ...) for a device to execute.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}:issueCommand",
    inputSchema: z
      .object({
        customerId,
        deviceId,
        commandType: z
          .enum([
            "COMMAND_TYPE_UNSPECIFIED",
            "REBOOT",
            "TAKE_A_SCREENSHOT",
            "SET_VOLUME",
            "WIPE_USERS",
            "REMOTE_POWERWASH",
            "DEVICE_START_CRD_SESSION",
            "CAPTURE_LOGS",
            "FETCH_SUPPORT_PACKET",
          ])
          .optional(),
        payload: z.string().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.chromeosIssueCommand(input.customerId, input.deviceId, {
        commandType: input.commandType,
        payload: input.payload,
      }),
  }),
  defineTool({
    name: "chromeos_devices_action",
    description: "Takes an action that affects a Chrome OS device such as deprovision, disable or re-enable.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{resourceId}/action",
    inputSchema: z
      .object({
        customerId,
        resourceId,
        action: z.string().min(1).describe("Action to be taken on the Chrome OS device"),
        deprovisionReason: z.string().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.chromeosAction(input.customerId, input.resourceId, {
        action: input.action,
        deprovisionReason: input.deprovisionReason,
      }),
  }),
  defineTool({
    name: "chromeos_devices_batch_change_status",
    description: "Changes the status of a batch of ChromeOS devices (deprovision, disable, re-enable).",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/devices/chromeos:batchChangeStatus",
    inputSchema: z
      .object({
        customerId,
        changeChromeOsDeviceStatusAction: z.enum([
          "CHANGE_CHROME_OS_DEVICE_STATUS_ACTION_UNSPECIFIED",
          "CHANGE_CHROME_OS_DEVICE_STATUS_ACTION_DEPROVISION",
          "CHANGE_CHROME_OS_DEVICE_STATUS_ACTION_DISABLE",
          "CHANGE_CHROME_OS_DEVICE_STATUS_ACTION_REENABLE",
        ]),
        deprovisionReason: z.string().optional(),
        deviceIds: z.array(z.string().min(1)).max(50).describe("ChromeOS device IDs to change"),
      })
      .strict(),
    handler: (input, client) =>
      client.chromeosBatchChangeStatus(input.customerId, {
        changeChromeOsDeviceStatusAction: input.changeChromeOsDeviceStatusAction,
        deprovisionReason: input.deprovisionReason,
        deviceIds: input.deviceIds,
      }),
  }),
  defineTool({
    name: "mobile_devices_list",
    description: "Retrieves a paginated list of user-owned mobile devices for an account.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/devices/mobile",
    inputSchema: z
      .object({
        customerId,
        maxResults: z.number().int().min(1).max(100).optional(),
        orderBy: z
          .enum(["deviceId", "email", "lastSync", "model", "name", "os", "status", "type"])
          .optional(),
        pageToken: z.string().optional(),
        projection: projection.optional(),
        query: z.string().optional(),
        sortOrder: sortOrder.optional(),
      })
      .strict(),
    handler: (input, client) => client.mobiledevicesList(input.customerId, input),
  }),
  defineTool({
    name: "mobile_devices_delete",
    description: "Removes a mobile device.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}",
    inputSchema: z.object({ customerId, resourceId }).strict(),
    handler: (input, client) => client.mobiledevicesDelete(input.customerId, input.resourceId),
  }),
  defineTool({
    name: "mobile_devices_get",
    description: "Retrieves a mobile device's properties.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}",
    inputSchema: z.object({ customerId, resourceId, projection: projection.optional() }).strict(),
    handler: (input, client) =>
      client.mobiledevicesGet(input.customerId, input.resourceId, { projection: input.projection }),
  }),
  defineTool({
    name: "mobile_devices_action",
    description: "Takes an action that affects a mobile device, for example remotely wiping it.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}/action",
    inputSchema: z
      .object({ customerId, resourceId, action: z.string().min(1).describe("Action to perform on the device") })
      .strict(),
    handler: (input, client) =>
      client.mobiledevicesAction(input.customerId, input.resourceId, { action: input.action }),
  }),
  defineTool({
    name: "orgunits_list",
    description: "Retrieves a list of all organizational units for an account.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/orgunits",
    inputSchema: z
      .object({
        customerId,
        orgUnitPath: z.string().optional(),
        type: z.enum(["all", "children", "allIncludingParent"]).optional(),
      })
      .strict(),
    handler: (input, client) => client.orgunitsList(input.customerId, input),
  }),
  defineTool({
    name: "orgunits_insert",
    description: "Adds an organizational unit.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/orgunits",
    inputSchema: z.object({ customerId, body: jsonBody("OrgUnit") }).strict(),
    handler: (input, client) => client.orgunitsInsert(input.customerId, input.body),
  }),
  defineTool({
    name: "orgunits_delete",
    description: "Removes an organizational unit.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}",
    inputSchema: z.object({ customerId, orgUnitPath }).strict(),
    handler: (input, client) => client.orgunitsDelete(input.customerId, input.orgUnitPath),
  }),
  defineTool({
    name: "orgunits_get",
    description: "Retrieves an organizational unit.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}",
    inputSchema: z.object({ customerId, orgUnitPath }).strict(),
    handler: (input, client) => client.orgunitsGet(input.customerId, input.orgUnitPath),
  }),
  defineTool({
    name: "orgunits_patch",
    description: "Updates an organizational unit using patch semantics.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}",
    inputSchema: z.object({ customerId, orgUnitPath, body: jsonBody("OrgUnit patch") }).strict(),
    handler: (input, client) => client.orgunitsPatch(input.customerId, input.orgUnitPath, input.body),
  }),
  defineTool({
    name: "orgunits_update",
    description: "Updates an organizational unit.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}",
    inputSchema: z.object({ customerId, orgUnitPath, body: jsonBody("OrgUnit update") }).strict(),
    handler: (input, client) => client.orgunitsUpdate(input.customerId, input.orgUnitPath, input.body),
  }),
  defineTool({
    name: "schemas_list",
    description: "Retrieves all custom user schemas for a customer.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/schemas",
    inputSchema: z.object({ customerId }).strict(),
    handler: (input, client) => client.schemasList(input.customerId),
  }),
  defineTool({
    name: "schemas_insert",
    description: "Creates a custom user schema.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customerId}/schemas",
    inputSchema: z.object({ customerId, body: jsonBody("Schema") }).strict(),
    handler: (input, client) => client.schemasInsert(input.customerId, input.body),
  }),
  defineTool({
    name: "schemas_delete",
    description: "Deletes a custom user schema.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}",
    inputSchema: z.object({ customerId, schemaKey }).strict(),
    handler: (input, client) => client.schemasDelete(input.customerId, input.schemaKey),
  }),
  defineTool({
    name: "schemas_get",
    description: "Retrieves a custom user schema.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}",
    inputSchema: z.object({ customerId, schemaKey }).strict(),
    handler: (input, client) => client.schemasGet(input.customerId, input.schemaKey),
  }),
  defineTool({
    name: "schemas_patch",
    description: "Patches a custom user schema.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}",
    inputSchema: z.object({ customerId, schemaKey, body: jsonBody("Schema patch") }).strict(),
    handler: (input, client) => client.schemasPatch(input.customerId, input.schemaKey, input.body),
  }),
  defineTool({
    name: "schemas_update",
    description: "Updates a custom user schema.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}",
    inputSchema: z.object({ customerId, schemaKey, body: jsonBody("Schema update") }).strict(),
    handler: (input, client) => client.schemasUpdate(input.customerId, input.schemaKey, input.body),
  }),
  defineTool({
    name: "domain_aliases_list",
    description: "Lists the domain aliases of the customer, optionally scoped to a parent domain.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/domainaliases",
    inputSchema: z.object({ customer, parentDomainName: z.string().optional() }).strict(),
    handler: (input, client) => client.domainAliasesList(input.customer, { parentDomainName: input.parentDomainName }),
  }),
  defineTool({
    name: "domain_aliases_insert",
    description: "Inserts a domain alias for the customer.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/domainaliases",
    inputSchema: z.object({ customer, body: jsonBody("DomainAlias") }).strict(),
    handler: (input, client) => client.domainAliasesInsert(input.customer, input.body),
  }),
  defineTool({
    name: "domain_aliases_delete",
    description: "Deletes a domain alias of the customer.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}",
    inputSchema: z.object({ customer, domainAliasName }).strict(),
    handler: (input, client) => client.domainAliasesDelete(input.customer, input.domainAliasName),
  }),
  defineTool({
    name: "domain_aliases_get",
    description: "Retrieves a domain alias of the customer.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}",
    inputSchema: z.object({ customer, domainAliasName }).strict(),
    handler: (input, client) => client.domainAliasesGet(input.customer, input.domainAliasName),
  }),
  defineTool({
    name: "domains_list",
    description: "Lists the domains of the customer.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/domains",
    inputSchema: z.object({ customer }).strict(),
    handler: (input, client) => client.domainsList(input.customer),
  }),
  defineTool({
    name: "domains_insert",
    description: "Inserts a domain for the customer.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/domains",
    inputSchema: z.object({ customer, body: jsonBody("Domains") }).strict(),
    handler: (input, client) => client.domainsInsert(input.customer, input.body),
  }),
  defineTool({
    name: "domains_delete",
    description: "Deletes a domain of the customer.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/domains/{domainName}",
    inputSchema: z.object({ customer, domainName }).strict(),
    handler: (input, client) => client.domainsDelete(input.customer, input.domainName),
  }),
  defineTool({
    name: "domains_get",
    description: "Retrieves a domain of the customer.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/domains/{domainName}",
    inputSchema: z.object({ customer, domainName }).strict(),
    handler: (input, client) => client.domainsGet(input.customer, input.domainName),
  }),
  defineTool({
    name: "buildings_list",
    description: "Retrieves a list of buildings for an account.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings",
    inputSchema: z
      .object({ customer, maxResults: z.number().int().min(1).max(500).optional(), pageToken: z.string().optional() })
      .strict(),
    handler: (input, client) => client.buildingsList(input.customer, input),
  }),
  defineTool({
    name: "buildings_insert",
    description: "Inserts a building resource.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings",
    inputSchema: z
      .object({ customer, coordinatesSource: coordinatesSource.optional(), body: jsonBody("Building") })
      .strict(),
    handler: (input, client) =>
      client.buildingsInsert(input.customer, input.body, { coordinatesSource: input.coordinatesSource }),
  }),
  defineTool({
    name: "buildings_delete",
    description: "Deletes a building resource.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}",
    inputSchema: z.object({ customer, buildingId }).strict(),
    handler: (input, client) => client.buildingsDelete(input.customer, input.buildingId),
  }),
  defineTool({
    name: "buildings_get",
    description: "Retrieves a building resource.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}",
    inputSchema: z.object({ customer, buildingId }).strict(),
    handler: (input, client) => client.buildingsGet(input.customer, input.buildingId),
  }),
  defineTool({
    name: "buildings_patch",
    description: "Patches a building resource.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}",
    inputSchema: z
      .object({
        customer,
        buildingId,
        coordinatesSource: coordinatesSource.optional(),
        body: jsonBody("Building patch"),
      })
      .strict(),
    handler: (input, client) =>
      client.buildingsPatch(input.customer, input.buildingId, input.body, {
        coordinatesSource: input.coordinatesSource,
      }),
  }),
  defineTool({
    name: "buildings_update",
    description: "Updates a building resource.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}",
    inputSchema: z
      .object({
        customer,
        buildingId,
        coordinatesSource: coordinatesSource.optional(),
        body: jsonBody("Building update"),
      })
      .strict(),
    handler: (input, client) =>
      client.buildingsUpdate(input.customer, input.buildingId, input.body, {
        coordinatesSource: input.coordinatesSource,
      }),
  }),
  defineTool({
    name: "calendars_list",
    description: "Retrieves a list of calendar resources for an account.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars",
    inputSchema: z
      .object({
        customer,
        maxResults: z.number().int().min(1).max(500).optional(),
        orderBy: z.string().optional(),
        pageToken: z.string().optional(),
        query: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.calendarsList(input.customer, input),
  }),
  defineTool({
    name: "calendars_insert",
    description: "Inserts a calendar resource.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars",
    inputSchema: z.object({ customer, body: jsonBody("CalendarResource") }).strict(),
    handler: (input, client) => client.calendarsInsert(input.customer, input.body),
  }),
  defineTool({
    name: "calendars_delete",
    description: "Deletes a calendar resource.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
    inputSchema: z.object({ customer, calendarResourceId }).strict(),
    handler: (input, client) => client.calendarsDelete(input.customer, input.calendarResourceId),
  }),
  defineTool({
    name: "calendars_get",
    description: "Retrieves a calendar resource.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
    inputSchema: z.object({ customer, calendarResourceId }).strict(),
    handler: (input, client) => client.calendarsGet(input.customer, input.calendarResourceId),
  }),
  defineTool({
    name: "calendars_patch",
    description: "Patches a calendar resource.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
    inputSchema: z.object({ customer, calendarResourceId, body: jsonBody("CalendarResource patch") }).strict(),
    handler: (input, client) => client.calendarsPatch(input.customer, input.calendarResourceId, input.body),
  }),
  defineTool({
    name: "calendars_update",
    description: "Updates a calendar resource.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
    inputSchema: z.object({ customer, calendarResourceId, body: jsonBody("CalendarResource update") }).strict(),
    handler: (input, client) => client.calendarsUpdate(input.customer, input.calendarResourceId, input.body),
  }),
  defineTool({
    name: "features_list",
    description: "Retrieves a list of calendar resource features for an account.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/features",
    inputSchema: z
      .object({ customer, maxResults: z.number().int().min(1).max(500).optional(), pageToken: z.string().optional() })
      .strict(),
    handler: (input, client) => client.featuresList(input.customer, input),
  }),
  defineTool({
    name: "features_insert",
    description: "Inserts a calendar resource feature.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/resources/features",
    inputSchema: z.object({ customer, body: jsonBody("Feature") }).strict(),
    handler: (input, client) => client.featuresInsert(input.customer, input.body),
  }),
  defineTool({
    name: "features_delete",
    description: "Deletes a calendar resource feature.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}",
    inputSchema: z.object({ customer, featureKey }).strict(),
    handler: (input, client) => client.featuresDelete(input.customer, input.featureKey),
  }),
  defineTool({
    name: "features_get",
    description: "Retrieves a calendar resource feature.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}",
    inputSchema: z.object({ customer, featureKey }).strict(),
    handler: (input, client) => client.featuresGet(input.customer, input.featureKey),
  }),
  defineTool({
    name: "features_patch",
    description: "Patches a calendar resource feature.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}",
    inputSchema: z.object({ customer, featureKey, body: jsonBody("Feature patch") }).strict(),
    handler: (input, client) => client.featuresPatch(input.customer, input.featureKey, input.body),
  }),
  defineTool({
    name: "features_update",
    description: "Updates a calendar resource feature.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}",
    inputSchema: z.object({ customer, featureKey, body: jsonBody("Feature update") }).strict(),
    handler: (input, client) => client.featuresUpdate(input.customer, input.featureKey, input.body),
  }),
  defineTool({
    name: "features_rename",
    description: "Renames a calendar resource feature.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/resources/features/{oldName}/rename",
    inputSchema: z
      .object({ customer, oldName, newName: z.string().min(1).describe("New name of the feature") })
      .strict(),
    handler: (input, client) => client.featuresRename(input.customer, input.oldName, { newName: input.newName }),
  }),
  defineTool({
    name: "role_assignments_list",
    description: "Retrieves a paginated list of role assignments.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/roleassignments",
    inputSchema: z
      .object({
        customer,
        includeIndirectRoleAssignments: z.boolean().optional(),
        maxResults: z.number().int().min(1).max(200).optional(),
        pageToken: z.string().optional(),
        roleId: z.string().optional(),
        userKey: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.roleAssignmentsList(input.customer, input),
  }),
  defineTool({
    name: "role_assignments_insert",
    description: "Creates a role assignment.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/roleassignments",
    inputSchema: z.object({ customer, body: jsonBody("RoleAssignment") }).strict(),
    handler: (input, client) => client.roleAssignmentsInsert(input.customer, input.body),
  }),
  defineTool({
    name: "role_assignments_delete",
    description: "Deletes a role assignment.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}",
    inputSchema: z.object({ customer, roleAssignmentId }).strict(),
    handler: (input, client) => client.roleAssignmentsDelete(input.customer, input.roleAssignmentId),
  }),
  defineTool({
    name: "role_assignments_get",
    description: "Retrieves a role assignment.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}",
    inputSchema: z.object({ customer, roleAssignmentId }).strict(),
    handler: (input, client) => client.roleAssignmentsGet(input.customer, input.roleAssignmentId),
  }),
  defineTool({
    name: "roles_list",
    description: "Retrieves a paginated list of all the roles in a domain.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/roles",
    inputSchema: z
      .object({ customer, maxResults: z.number().int().min(1).max(100).optional(), pageToken: z.string().optional() })
      .strict(),
    handler: (input, client) => client.rolesList(input.customer, input),
  }),
  defineTool({
    name: "roles_insert",
    description: "Creates a role.",
    method: "POST",
    path: "/admin/directory/v1/customer/{customer}/roles",
    inputSchema: z.object({ customer, body: jsonBody("Role") }).strict(),
    handler: (input, client) => client.rolesInsert(input.customer, input.body),
  }),
  defineTool({
    name: "roles_delete",
    description: "Deletes a role.",
    method: "DELETE",
    path: "/admin/directory/v1/customer/{customer}/roles/{roleId}",
    inputSchema: z.object({ customer, roleId }).strict(),
    handler: (input, client) => client.rolesDelete(input.customer, input.roleId),
  }),
  defineTool({
    name: "roles_get",
    description: "Retrieves a role.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/roles/{roleId}",
    inputSchema: z.object({ customer, roleId }).strict(),
    handler: (input, client) => client.rolesGet(input.customer, input.roleId),
  }),
  defineTool({
    name: "roles_patch",
    description: "Patches a role.",
    method: "PATCH",
    path: "/admin/directory/v1/customer/{customer}/roles/{roleId}",
    inputSchema: z.object({ customer, roleId, body: jsonBody("Role patch") }).strict(),
    handler: (input, client) => client.rolesPatch(input.customer, input.roleId, input.body),
  }),
  defineTool({
    name: "roles_update",
    description: "Updates a role.",
    method: "PUT",
    path: "/admin/directory/v1/customer/{customer}/roles/{roleId}",
    inputSchema: z.object({ customer, roleId, body: jsonBody("Role update") }).strict(),
    handler: (input, client) => client.rolesUpdate(input.customer, input.roleId, input.body),
  }),
  defineTool({
    name: "privileges_list",
    description: "Retrieves a paginated list of all privileges for a customer.",
    method: "GET",
    path: "/admin/directory/v1/customer/{customer}/roles/ALL/privileges",
    inputSchema: z.object({ customer }).strict(),
    handler: (input, client) => client.privilegesList(input.customer),
  }),
  defineTool({
    name: "customers_get",
    description: "Retrieves a customer account.",
    method: "GET",
    path: "/admin/directory/v1/customers/{customerKey}",
    inputSchema: z.object({ customerKey }).strict(),
    handler: (input, client) => client.customersGet(input.customerKey),
  }),
  defineTool({
    name: "customers_patch",
    description: "Patches a customer account.",
    method: "PATCH",
    path: "/admin/directory/v1/customers/{customerKey}",
    inputSchema: z.object({ customerKey, body: jsonBody("Customer patch") }).strict(),
    handler: (input, client) => client.customersPatch(input.customerKey, input.body),
  }),
  defineTool({
    name: "customers_update",
    description: "Updates a customer account.",
    method: "PUT",
    path: "/admin/directory/v1/customers/{customerKey}",
    inputSchema: z.object({ customerKey, body: jsonBody("Customer update") }).strict(),
    handler: (input, client) => client.customersUpdate(input.customerKey, input.body),
  }),
  defineTool({
    name: "groups_list",
    description: "Retrieves all groups of a domain or of a user (paginated).",
    method: "GET",
    path: "/admin/directory/v1/groups",
    inputSchema: z
      .object({
        customer: z.string().optional(),
        domain: z.string().optional(),
        maxResults: z.number().int().min(1).optional(),
        orderBy: z.enum(["email"]).optional(),
        pageToken: z.string().optional(),
        query: z.string().optional(),
        sortOrder: sortOrder.optional(),
        userKey: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.groupsList(input),
  }),
  defineTool({
    name: "groups_insert",
    description: "Creates a group.",
    method: "POST",
    path: "/admin/directory/v1/groups",
    inputSchema: z.object({ body: jsonBody("Group") }).strict(),
    handler: (input, client) => client.groupsInsert(input.body),
  }),
  defineTool({
    name: "groups_delete",
    description: "Deletes a group.",
    method: "DELETE",
    path: "/admin/directory/v1/groups/{groupKey}",
    inputSchema: z.object({ groupKey }).strict(),
    handler: (input, client) => client.groupsDelete(input.groupKey),
  }),
  defineTool({
    name: "groups_get",
    description: "Retrieves a group's properties.",
    method: "GET",
    path: "/admin/directory/v1/groups/{groupKey}",
    inputSchema: z.object({ groupKey }).strict(),
    handler: (input, client) => client.groupsGet(input.groupKey),
  }),
  defineTool({
    name: "groups_patch",
    description: "Updates a group's properties using patch semantics.",
    method: "PATCH",
    path: "/admin/directory/v1/groups/{groupKey}",
    inputSchema: z.object({ groupKey, body: jsonBody("Group patch") }).strict(),
    handler: (input, client) => client.groupsPatch(input.groupKey, input.body),
  }),
  defineTool({
    name: "groups_update",
    description: "Updates a group's properties.",
    method: "PUT",
    path: "/admin/directory/v1/groups/{groupKey}",
    inputSchema: z.object({ groupKey, body: jsonBody("Group update") }).strict(),
    handler: (input, client) => client.groupsUpdate(input.groupKey, input.body),
  }),
  defineTool({
    name: "group_aliases_list",
    description: "Lists all aliases for a group.",
    method: "GET",
    path: "/admin/directory/v1/groups/{groupKey}/aliases",
    inputSchema: z.object({ groupKey }).strict(),
    handler: (input, client) => client.groupAliasesList(input.groupKey),
  }),
  defineTool({
    name: "group_aliases_insert",
    description: "Adds an alias for a group.",
    method: "POST",
    path: "/admin/directory/v1/groups/{groupKey}/aliases",
    inputSchema: z.object({ groupKey, body: jsonBody("Alias") }).strict(),
    handler: (input, client) => client.groupAliasesInsert(input.groupKey, input.body),
  }),
  defineTool({
    name: "group_aliases_delete",
    description: "Removes an alias from a group.",
    method: "DELETE",
    path: "/admin/directory/v1/groups/{groupKey}/aliases/{alias}",
    inputSchema: z.object({ groupKey, alias }).strict(),
    handler: (input, client) => client.groupAliasesDelete(input.groupKey, input.alias),
  }),
  defineTool({
    name: "members_has_member",
    description: "Checks whether the given user is a member of the group (direct or nested).",
    method: "GET",
    path: "/admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}",
    inputSchema: z.object({ groupKey, memberKey }).strict(),
    handler: (input, client) => client.membersHasMember(input.groupKey, input.memberKey),
  }),
  defineTool({
    name: "members_list",
    description: "Retrieves a paginated list of all members in a group.",
    method: "GET",
    path: "/admin/directory/v1/groups/{groupKey}/members",
    inputSchema: z
      .object({
        groupKey,
        includeDerivedMembership: z.boolean().optional(),
        maxResults: z.number().int().min(1).optional(),
        pageToken: z.string().optional(),
        roles: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.membersList(input.groupKey, input),
  }),
  defineTool({
    name: "members_insert",
    description: "Adds a user to the specified group.",
    method: "POST",
    path: "/admin/directory/v1/groups/{groupKey}/members",
    inputSchema: z.object({ groupKey, body: jsonBody("Member") }).strict(),
    handler: (input, client) => client.membersInsert(input.groupKey, input.body),
  }),
  defineTool({
    name: "members_delete",
    description: "Removes a member from a group.",
    method: "DELETE",
    path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}",
    inputSchema: z.object({ groupKey, memberKey }).strict(),
    handler: (input, client) => client.membersDelete(input.groupKey, input.memberKey),
  }),
  defineTool({
    name: "members_get",
    description: "Retrieves a group member's properties.",
    method: "GET",
    path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}",
    inputSchema: z.object({ groupKey, memberKey }).strict(),
    handler: (input, client) => client.membersGet(input.groupKey, input.memberKey),
  }),
  defineTool({
    name: "members_patch",
    description: "Updates the membership of a user in a group using patch semantics.",
    method: "PATCH",
    path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}",
    inputSchema: z.object({ groupKey, memberKey, body: jsonBody("Member patch") }).strict(),
    handler: (input, client) => client.membersPatch(input.groupKey, input.memberKey, input.body),
  }),
  defineTool({
    name: "members_update",
    description: "Updates the membership of a user in a group.",
    method: "PUT",
    path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}",
    inputSchema: z.object({ groupKey, memberKey, body: jsonBody("Member update") }).strict(),
    handler: (input, client) => client.membersUpdate(input.groupKey, input.memberKey, input.body),
  }),
  defineTool({
    name: "users_list",
    description: "Retrieves a paginated list of either deleted users or all users in a domain.",
    method: "GET",
    path: "/admin/directory/v1/users",
    inputSchema: z
      .object({
        customFieldMask: z.string().optional(),
        customer: z.string().optional(),
        domain: z.string().optional(),
        event: z.enum(["add", "delete", "makeAdmin", "undelete", "update"]).optional(),
        maxResults: z.number().int().min(1).max(500).optional(),
        orderBy: z.enum(["email", "familyName", "givenName"]).optional(),
        pageToken: z.string().optional(),
        projection: z.enum(["basic", "custom", "full"]).optional(),
        query: z.string().optional(),
        showDeleted: z.string().optional(),
        sortOrder: sortOrder.optional(),
        viewType: z.enum(["admin_view", "domain_public"]).optional(),
      })
      .strict(),
    handler: (input, client) => client.usersList(input),
  }),
  defineTool({
    name: "users_insert",
    description: "Creates a user account.",
    method: "POST",
    path: "/admin/directory/v1/users",
    inputSchema: z
      .object({ resolveConflictAccount: z.boolean().optional(), body: jsonBody("User") })
      .strict(),
    handler: (input, client) =>
      client.usersInsert(input.body, { resolveConflictAccount: input.resolveConflictAccount }),
  }),
  defineTool({
    name: "users_watch",
    description: "Watches for changes in the users list through a notification channel.",
    method: "POST",
    path: "/admin/directory/v1/users/watch",
    inputSchema: z
      .object({
        customFieldMask: z.string().optional(),
        customer: z.string().optional(),
        domain: z.string().optional(),
        event: z.enum(["add", "delete", "makeAdmin", "undelete", "update"]).optional(),
        maxResults: z.number().int().min(1).max(500).optional(),
        orderBy: z.enum(["email", "familyName", "givenName"]).optional(),
        pageToken: z.string().optional(),
        projection: z.enum(["basic", "custom", "full"]).optional(),
        query: z.string().optional(),
        showDeleted: z.string().optional(),
        sortOrder: sortOrder.optional(),
        viewType: z.enum(["admin_view", "domain_public"]).optional(),
        body: jsonBody("Channel"),
      })
      .strict(),
    handler: (input, client) => {
      const { body, ...query } = input;
      return client.usersWatch(body, query);
    },
  }),
  defineTool({
    name: "users_delete",
    description: "Deletes a user account.",
    method: "DELETE",
    path: "/admin/directory/v1/users/{userKey}",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.usersDelete(input.userKey),
  }),
  defineTool({
    name: "users_get",
    description: "Retrieves a user account.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}",
    inputSchema: z
      .object({ userKey, customFieldMask: z.string().optional(), projection: z.enum(["basic", "custom", "full"]).optional(), viewType: z.enum(["admin_view", "domain_public"]).optional() })
      .strict(),
    handler: (input, client) =>
      client.usersGet(input.userKey, {
        customFieldMask: input.customFieldMask,
        projection: input.projection,
        viewType: input.viewType,
      }),
  }),
  defineTool({
    name: "users_patch",
    description: "Updates a user using patch semantics.",
    method: "PATCH",
    path: "/admin/directory/v1/users/{userKey}",
    inputSchema: z.object({ userKey, body: jsonBody("User patch") }).strict(),
    handler: (input, client) => client.usersPatch(input.userKey, input.body),
  }),
  defineTool({
    name: "users_update",
    description: "Updates a user account.",
    method: "PUT",
    path: "/admin/directory/v1/users/{userKey}",
    inputSchema: z.object({ userKey, body: jsonBody("User update") }).strict(),
    handler: (input, client) => client.usersUpdate(input.userKey, input.body),
  }),
  defineTool({
    name: "user_aliases_list",
    description: "Lists all aliases for a user.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/aliases",
    inputSchema: z.object({ userKey, event: z.enum(["add", "delete"]).optional() }).strict(),
    handler: (input, client) => client.userAliasesList(input.userKey, { event: input.event }),
  }),
  defineTool({
    name: "user_aliases_insert",
    description: "Adds an alias for a user.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/aliases",
    inputSchema: z.object({ userKey, body: jsonBody("Alias") }).strict(),
    handler: (input, client) => client.userAliasesInsert(input.userKey, input.body),
  }),
  defineTool({
    name: "user_aliases_watch",
    description: "Watches for changes to a user's aliases through a notification channel.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/aliases/watch",
    inputSchema: z.object({ userKey, event: z.enum(["add", "delete"]).optional(), body: jsonBody("Channel") }).strict(),
    handler: (input, client) => client.userAliasesWatch(input.userKey, input.body, { event: input.event }),
  }),
  defineTool({
    name: "user_aliases_delete",
    description: "Removes an alias from a user.",
    method: "DELETE",
    path: "/admin/directory/v1/users/{userKey}/aliases/{alias}",
    inputSchema: z.object({ userKey, alias }).strict(),
    handler: (input, client) => client.userAliasesDelete(input.userKey, input.alias),
  }),
  defineTool({
    name: "asps_list",
    description: "Lists the application-specific passwords issued by a user.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/asps",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.aspsList(input.userKey),
  }),
  defineTool({
    name: "asps_delete",
    description: "Deletes an application-specific password issued by a user.",
    method: "DELETE",
    path: "/admin/directory/v1/users/{userKey}/asps/{codeId}",
    inputSchema: z.object({ userKey, codeId }).strict(),
    handler: (input, client) => client.aspsDelete(input.userKey, input.codeId),
  }),
  defineTool({
    name: "asps_get",
    description: "Gets information about an application-specific password.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/asps/{codeId}",
    inputSchema: z.object({ userKey, codeId }).strict(),
    handler: (input, client) => client.aspsGet(input.userKey, input.codeId),
  }),
  defineTool({
    name: "users_make_admin",
    description: "Makes a user a super administrator.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/makeAdmin",
    inputSchema: z.object({ userKey, status: z.boolean().describe("Whether the user is a super administrator") }).strict(),
    handler: (input, client) => client.usersMakeAdmin(input.userKey, { status: input.status }),
  }),
  defineTool({
    name: "users_photos_delete",
    description: "Removes the user's photo.",
    method: "DELETE",
    path: "/admin/directory/v1/users/{userKey}/photos/thumbnail",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.usersPhotosDelete(input.userKey),
  }),
  defineTool({
    name: "users_photos_get",
    description: "Retrieves the user's photo.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/photos/thumbnail",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.usersPhotosGet(input.userKey),
  }),
  defineTool({
    name: "users_photos_patch",
    description: "Adds a photo for the user using patch semantics.",
    method: "PATCH",
    path: "/admin/directory/v1/users/{userKey}/photos/thumbnail",
    inputSchema: z.object({ userKey, body: jsonBody("UserPhoto patch") }).strict(),
    handler: (input, client) => client.usersPhotosPatch(input.userKey, input.body),
  }),
  defineTool({
    name: "users_photos_update",
    description: "Adds a photo for the user.",
    method: "PUT",
    path: "/admin/directory/v1/users/{userKey}/photos/thumbnail",
    inputSchema: z.object({ userKey, body: jsonBody("UserPhoto update") }).strict(),
    handler: (input, client) => client.usersPhotosUpdate(input.userKey, input.body),
  }),
  defineTool({
    name: "users_sign_out",
    description: "Signs a user out of all web and device sessions and resets sign-in cookies.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/signOut",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.usersSignOut(input.userKey),
  }),
  defineTool({
    name: "tokens_list",
    description: "Returns the set of tokens a user has issued to third-party applications.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/tokens",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.tokensList(input.userKey),
  }),
  defineTool({
    name: "tokens_delete",
    description: "Deletes all access tokens issued by a user for an application.",
    method: "DELETE",
    path: "/admin/directory/v1/users/{userKey}/tokens/{clientId}",
    inputSchema: z.object({ userKey, clientId }).strict(),
    handler: (input, client) => client.tokensDelete(input.userKey, input.clientId),
  }),
  defineTool({
    name: "tokens_get",
    description: "Gets information about an access token issued by a user.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/tokens/{clientId}",
    inputSchema: z.object({ userKey, clientId }).strict(),
    handler: (input, client) => client.tokensGet(input.userKey, input.clientId),
  }),
  defineTool({
    name: "two_step_verification_turn_off",
    description: "Turns off 2-Step Verification for a user.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/twoStepVerification/turnOff",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.twoStepVerificationTurnOff(input.userKey),
  }),
  defineTool({
    name: "users_undelete",
    description: "Undeletes a deleted user, optionally restoring them into an organizational unit.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/undelete",
    inputSchema: z.object({ userKey, orgUnitPath: z.string().optional() }).strict(),
    handler: (input, client) => client.usersUndelete(input.userKey, { orgUnitPath: input.orgUnitPath }),
  }),
  defineTool({
    name: "verification_codes_list",
    description: "Returns the current set of valid backup verification codes for a user.",
    method: "GET",
    path: "/admin/directory/v1/users/{userKey}/verificationCodes",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.verificationCodesList(input.userKey),
  }),
  defineTool({
    name: "verification_codes_generate",
    description: "Generates new backup verification codes for a user.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/verificationCodes/generate",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.verificationCodesGenerate(input.userKey),
  }),
  defineTool({
    name: "verification_codes_invalidate",
    description: "Invalidates the current backup verification codes for a user.",
    method: "POST",
    path: "/admin/directory/v1/users/{userKey}/verificationCodes/invalidate",
    inputSchema: z.object({ userKey }).strict(),
    handler: (input, client) => client.verificationCodesInvalidate(input.userKey),
  }),
  defineTool({
    name: "print_servers_delete",
    description: "Deletes a print server.",
    method: "DELETE",
    path: "/admin/directory/v1/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.printServersDelete(input.name),
  }),
  defineTool({
    name: "print_servers_get",
    description: "Returns a print server's configuration.",
    method: "GET",
    path: "/admin/directory/v1/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.printServersGet(input.name),
  }),
  defineTool({
    name: "print_servers_patch",
    description: "Updates a print server's configuration.",
    method: "PATCH",
    path: "/admin/directory/v1/{name}",
    inputSchema: z
      .object({ name, updateMask: z.string().optional(), body: jsonBody("PrintServer patch") })
      .strict(),
    handler: (input, client) =>
      client.printServersPatch(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "print_servers_list",
    description: "Lists print server configurations under a customer.",
    method: "GET",
    path: "/admin/directory/v1/{parent}/chrome/printServers",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        orgUnitId: z.string().optional(),
        pageSize: z.number().int().optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.printServersList(input.parent, input),
  }),
  defineTool({
    name: "print_servers_create",
    description: "Creates a print server.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printServers",
    inputSchema: z.object({ parent, body: jsonBody("PrintServer") }).strict(),
    handler: (input, client) => client.printServersCreate(input.parent, input.body),
  }),
  defineTool({
    name: "print_servers_batch_create",
    description: "Creates multiple print servers in a single request.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers",
    inputSchema: z.object({ parent, body: jsonBody("BatchCreatePrintServersRequest") }).strict(),
    handler: (input, client) => client.printServersBatchCreate(input.parent, input.body),
  }),
  defineTool({
    name: "print_servers_batch_delete",
    description: "Deletes multiple print servers in a single request.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers",
    inputSchema: z.object({ parent, body: jsonBody("BatchDeletePrintServersRequest") }).strict(),
    handler: (input, client) => client.printServersBatchDelete(input.parent, input.body),
  }),
  defineTool({
    name: "printers_list",
    description: "Lists printer configurations under a customer.",
    method: "GET",
    path: "/admin/directory/v1/{parent}/chrome/printers",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        orgUnitId: z.string().optional(),
        pageSize: z.number().int().optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    handler: (input, client) => client.printersList(input.parent, input),
  }),
  defineTool({
    name: "printers_create",
    description: "Creates a printer under a given organizational unit.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printers",
    inputSchema: z.object({ parent, body: jsonBody("Printer") }).strict(),
    handler: (input, client) => client.printersCreate(input.parent, input.body),
  }),
  defineTool({
    name: "printers_batch_create",
    description: "Creates printers in batch.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters",
    inputSchema: z.object({ parent, body: jsonBody("BatchCreatePrintersRequest") }).strict(),
    handler: (input, client) => client.printersBatchCreate(input.parent, input.body),
  }),
  defineTool({
    name: "printers_batch_delete",
    description: "Deletes printers in batch.",
    method: "POST",
    path: "/admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters",
    inputSchema: z.object({ parent, body: jsonBody("BatchDeletePrintersRequest") }).strict(),
    handler: (input, client) => client.printersBatchDelete(input.parent, input.body),
  }),
  defineTool({
    name: "printers_list_printer_models",
    description: "Lists the printer models supported for configuration.",
    method: "GET",
    path: "/admin/directory/v1/{parent}/chrome/printers:listPrinterModels",
    inputSchema: z
      .object({ parent, filter: z.string().optional(), pageSize: z.number().int().optional(), pageToken: z.string().optional() })
      .strict(),
    handler: (input, client) => client.printersListPrinterModels(input.parent, input),
  }),
  defineTool({
    name: "channels_stop",
    description: "Stops watching resources through a notification channel.",
    method: "POST",
    path: "/admin/directory_v1/channels/stop",
    inputSchema: z.object({ body: jsonBody("Channel") }).strict(),
    handler: (input, client) => client.channelsStop(input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DirectoryClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
