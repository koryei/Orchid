/**
 * Directory API v1 operation surface: one typed method per OpenAPI operation,
 * layered on the hardened transport in `./client`.
 *
 * Every method is a one-line delegation to the shared transport, which keeps
 * the request pipeline (origin lock, retries, timeouts, auth) in one place.
 */
import type {
  Alias,
  Aliases,
  Asp,
  Asps,
  BatchChangeChromeOsDeviceStatusRequest,
  BatchChangeChromeOsDeviceStatusResponse,
  BatchCreatePrintersRequest,
  BatchCreatePrintersResponse,
  BatchCreatePrintServersRequest,
  BatchCreatePrintServersResponse,
  BatchDeletePrintersRequest,
  BatchDeletePrintersResponse,
  BatchDeletePrintServersRequest,
  BatchDeletePrintServersResponse,
  Building,
  Buildings,
  CalendarResource,
  CalendarResources,
  Channel,
  ChromeOsDevice,
  ChromeOsDeviceAction,
  ChromeOsDevices,
  ChromeOsMoveDevicesToOu,
  Customer,
  DirectoryChromeosdevicesCommand,
  DirectoryChromeosdevicesIssueCommandRequest,
  DirectoryChromeosdevicesIssueCommandResponse,
  DomainAlias,
  DomainAliases,
  Domains,
  Domains2,
  Empty,
  Feature,
  FeatureRename,
  Features,
  Group,
  Groups,
  ListPrinterModelsResponse,
  ListPrintersResponse,
  ListPrintServersResponse,
  Member,
  Members,
  MembersHasMember,
  MobileDevice,
  MobileDeviceAction,
  MobileDevices,
  OrgUnit,
  OrgUnits,
  PrintServer,
  Printer,
  Privileges,
  Role,
  RoleAssignment,
  RoleAssignments,
  Roles,
  Schema,
  Schemas,
  Token,
  Tokens,
  User,
  UserMakeAdmin,
  UserPhoto,
  UserUndelete,
  Users,
  VerificationCodes,
} from "./types";
import { DirectoryClient as DirectoryTransport, type PathParams, type QueryParams, type SdkEndpoint } from "./client";

/** Shared path prefixes: each Directory resource root is written once. */
const P = {
  v1: "/admin/directory/v1",
  cid: "/admin/directory/v1/customer/{customerId}",
  c: "/admin/directory/v1/customer/{customer}",
  ck: "/admin/directory/v1/customers/{customerKey}",
  g: "/admin/directory/v1/groups",
  gk: "/admin/directory/v1/groups/{groupKey}",
  u: "/admin/directory/v1/users",
  uk: "/admin/directory/v1/users/{userKey}",
  pc: "/admin/directory/v1/{parent}/chrome",
  n: "/admin/directory/v1/{name}",
} as const;

/**
 * Typed client for the Google Admin SDK Directory API v1.
 *
 * ```ts
 * const client = new DirectoryClient({ token: process.env.GOOGLE_TOKEN });
 * const { users } = await client.usersList({ domain: "example.com" });
 * ```
 */
export class DirectoryClient extends DirectoryTransport {
  /** Positional shorthand used by every generated operation method. */
  private call<T>(m: string, p: string, pp?: PathParams, qy?: QueryParams, b?: unknown): Promise<T> {
    return this.request<T>(m, p, { pathParams: pp, query: qy, body: b });
  }

  // ---- chromeosdevices ----------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/devices/chromeos` - Retrieves a paginated list of Chrome OS devices. */
  chromeosList(
    customerId: string,
    query: {
      includeChildOrgunits?: boolean;
      maxResults?: number;
      orderBy?: string;
      orgUnitPath?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      sortOrder?: string;
    } = {}
  ): Promise<ChromeOsDevices> {
    return this.call("GET", `${P.cid}/devices/chromeos`, { customerId }, query);
  }

  /** `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu` - Moves devices to an organizational unit. */
  chromeosMoveDevicesToOu(
    customerId: string,
    orgUnitPath: string,
    body: ChromeOsMoveDevicesToOu
  ): Promise<void> {
    return this.call("POST", `${P.cid}/devices/chromeos/moveDevicesToOu`, { customerId }, { orgUnitPath }, body);
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Retrieves a Chrome OS device. */
  chromeosGet(customerId: string, deviceId: string, query: { projection?: string } = {}): Promise<ChromeOsDevice> {
    return this.call("GET", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query);
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Patches a device. */
  chromeosPatch(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.call("PATCH", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Updates a device. */
  chromeosUpdate(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.call("PUT", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query, body);
  }

  /** `GET .../chromeos/{deviceId}/commands/{commandId}` - Gets command data issued to a device. */
  commandsGet(customerId: string, deviceId: string, commandId: string): Promise<DirectoryChromeosdevicesCommand> {
    return this.call("GET", `${P.cid}/devices/chromeos/{deviceId}/commands/{commandId}`, {
      customerId,
      deviceId,
      commandId,
    });
  }

  /** `POST .../chromeos/{deviceId}:issueCommand` - Issues a command for the device to execute. */
  chromeosIssueCommand(
    customerId: string,
    deviceId: string,
    body: DirectoryChromeosdevicesIssueCommandRequest
  ): Promise<DirectoryChromeosdevicesIssueCommandResponse> {
    return this.call(
      "POST",
      `${P.cid}/devices/chromeos/{deviceId}:issueCommand`,
      { customerId, deviceId },
      undefined,
      body
    );
  }

  /** `POST .../chromeos/{resourceId}/action` - Takes an action that affects a Chrome OS device. */
  chromeosAction(customerId: string, resourceId: string, body: ChromeOsDeviceAction): Promise<void> {
    return this.call(
      "POST",
      `${P.cid}/devices/chromeos/{resourceId}/action`,
      { customerId, resourceId },
      undefined,
      body
    );
  }

  /** `POST .../chromeos:batchChangeStatus` - Changes the status of a batch of ChromeOS devices. */
  chromeosBatchChangeStatus(
    customerId: string,
    body: BatchChangeChromeOsDeviceStatusRequest
  ): Promise<BatchChangeChromeOsDeviceStatusResponse> {
    return this.call("POST", `${P.cid}/devices/chromeos:batchChangeStatus`, { customerId }, undefined, body);
  }

  // ---- mobiledevices ------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/devices/mobile` - Retrieves a paginated list of mobile devices. */
  mobiledevicesList(
    customerId: string,
    query: {
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      sortOrder?: string;
    } = {}
  ): Promise<MobileDevices> {
    return this.call("GET", `${P.cid}/devices/mobile`, { customerId }, query);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Removes a mobile device. */
  mobiledevicesDelete(customerId: string, resourceId: string): Promise<void> {
    return this.call("DELETE", `${P.cid}/devices/mobile/{resourceId}`, { customerId, resourceId });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Retrieves a mobile device. */
  mobiledevicesGet(
    customerId: string,
    resourceId: string,
    query: { projection?: string } = {}
  ): Promise<MobileDevice> {
    return this.call("GET", `${P.cid}/devices/mobile/{resourceId}`, { customerId, resourceId }, query);
  }

  /** `POST .../mobile/{resourceId}/action` - Takes an action that affects a mobile device. */
  mobiledevicesAction(customerId: string, resourceId: string, body: MobileDeviceAction): Promise<void> {
    return this.call("POST", `${P.cid}/devices/mobile/{resourceId}/action`, { customerId, resourceId }, undefined, body);
  }

  // ---- orgunits -----------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits` - Retrieves all organizational units. */
  orgunitsList(customerId: string, query: { orgUnitPath?: string; type?: string } = {}): Promise<OrgUnits> {
    return this.call("GET", `${P.cid}/orgunits`, { customerId }, query);
  }

  /** `POST /admin/directory/v1/customer/{customerId}/orgunits` - Adds an organizational unit. */
  orgunitsInsert(customerId: string, body: OrgUnit): Promise<OrgUnit> {
    return this.call("POST", `${P.cid}/orgunits`, { customerId }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Removes an organizational unit. */
  orgunitsDelete(customerId: string, orgUnitPath: string): Promise<void> {
    return this.call("DELETE", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Retrieves an organizational unit. */
  orgunitsGet(customerId: string, orgUnitPath: string): Promise<OrgUnit> {
    return this.call("GET", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Patches an organizational unit. */
  orgunitsPatch(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.call("PATCH", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Updates an organizational unit. */
  orgunitsUpdate(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.call("PUT", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath }, undefined, body);
  }

  // ---- schemas ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/schemas` - Retrieves all schemas for a customer. */
  schemasList(customerId: string): Promise<Schemas> {
    return this.call("GET", `${P.cid}/schemas`, { customerId });
  }

  /** `POST /admin/directory/v1/customer/{customerId}/schemas` - Creates a schema. */
  schemasInsert(customerId: string, body: Schema): Promise<Schema> {
    return this.call("POST", `${P.cid}/schemas`, { customerId }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Deletes a schema. */
  schemasDelete(customerId: string, schemaKey: string): Promise<void> {
    return this.call("DELETE", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Retrieves a schema. */
  schemasGet(customerId: string, schemaKey: string): Promise<Schema> {
    return this.call("GET", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Patches a schema. */
  schemasPatch(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.call("PATCH", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Updates a schema. */
  schemasUpdate(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.call("PUT", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey }, undefined, body);
  }

  // ---- domainAliases ------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases` - Lists the domain aliases of the customer. */
  domainAliasesList(customer: string, query: { parentDomainName?: string } = {}): Promise<DomainAliases> {
    return this.call("GET", `${P.c}/domainaliases`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/domainaliases` - Inserts a domain alias. */
  domainAliasesInsert(customer: string, body: DomainAlias): Promise<DomainAlias> {
    return this.call("POST", `${P.c}/domainaliases`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Deletes a domain alias. */
  domainAliasesDelete(customer: string, domainAliasName: string): Promise<void> {
    return this.call("DELETE", `${P.c}/domainaliases/{domainAliasName}`, { customer, domainAliasName });
  }

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Retrieves a domain alias. */
  domainAliasesGet(customer: string, domainAliasName: string): Promise<DomainAlias> {
    return this.call("GET", `${P.c}/domainaliases/{domainAliasName}`, { customer, domainAliasName });
  }

  // ---- domains ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domains` - Lists the domains of the customer. */
  domainsList(customer: string): Promise<Domains2> {
    return this.call("GET", `${P.c}/domains`, { customer });
  }

  /** `POST /admin/directory/v1/customer/{customer}/domains` - Inserts a domain of the customer. */
  domainsInsert(customer: string, body: Domains): Promise<Domains> {
    return this.call("POST", `${P.c}/domains`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domains/{domainName}` - Deletes a domain. */
  domainsDelete(customer: string, domainName: string): Promise<void> {
    return this.call("DELETE", `${P.c}/domains/{domainName}`, { customer, domainName });
  }

  /** `GET /admin/directory/v1/customer/{customer}/domains/{domainName}` - Retrieves a domain. */
  domainsGet(customer: string, domainName: string): Promise<Domains> {
    return this.call("GET", `${P.c}/domains/{domainName}`, { customer, domainName });
  }

  // ---- resources: buildings -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings` - Retrieves a list of buildings. */
  buildingsList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Buildings> {
    return this.call("GET", `${P.c}/resources/buildings`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/buildings` - Inserts a building. */
  buildingsInsert(
    customer: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.call("POST", `${P.c}/resources/buildings`, { customer }, query, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Deletes a building. */
  buildingsDelete(customer: string, buildingId: string): Promise<void> {
    return this.call("DELETE", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId });
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Retrieves a building. */
  buildingsGet(customer: string, buildingId: string): Promise<Building> {
    return this.call("GET", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Patches a building. */
  buildingsPatch(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.call("PATCH", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId }, query, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Updates a building. */
  buildingsUpdate(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.call("PUT", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId }, query, body);
  }

  // ---- resources: calendars -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/calendars` - Retrieves a list of calendar resources. */
  calendarsList(
    customer: string,
    query: { maxResults?: number; orderBy?: string; pageToken?: string; query?: string } = {}
  ): Promise<CalendarResources> {
    return this.call("GET", `${P.c}/resources/calendars`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/calendars` - Inserts a calendar resource. */
  calendarsInsert(customer: string, body: CalendarResource): Promise<CalendarResource> {
    return this.call("POST", `${P.c}/resources/calendars`, { customer }, undefined, body);
  }

  /** `DELETE .../resources/calendars/{calendarResourceId}` - Deletes a calendar resource. */
  calendarsDelete(customer: string, calendarResourceId: string): Promise<void> {
    return this.call("DELETE", `${P.c}/resources/calendars/{calendarResourceId}`, { customer, calendarResourceId });
  }

  /** `GET .../resources/calendars/{calendarResourceId}` - Retrieves a calendar resource. */
  calendarsGet(customer: string, calendarResourceId: string): Promise<CalendarResource> {
    return this.call("GET", `${P.c}/resources/calendars/{calendarResourceId}`, { customer, calendarResourceId });
  }

  /** `PATCH .../resources/calendars/{calendarResourceId}` - Patches a calendar resource. */
  calendarsPatch(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.call(
      "PATCH",
      `${P.c}/resources/calendars/{calendarResourceId}`,
      { customer, calendarResourceId },
      undefined,
      body
    );
  }

  /** `PUT .../resources/calendars/{calendarResourceId}` - Updates a calendar resource. */
  calendarsUpdate(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.call(
      "PUT",
      `${P.c}/resources/calendars/{calendarResourceId}`,
      { customer, calendarResourceId },
      undefined,
      body
    );
  }

  // ---- resources: features ------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/features` - Retrieves a list of features. */
  featuresList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Features> {
    return this.call("GET", `${P.c}/resources/features`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/features` - Inserts a feature. */
  featuresInsert(customer: string, body: Feature): Promise<Feature> {
    return this.call("POST", `${P.c}/resources/features`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Deletes a feature. */
  featuresDelete(customer: string, featureKey: string): Promise<void> {
    return this.call("DELETE", `${P.c}/resources/features/{featureKey}`, { customer, featureKey });
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Retrieves a feature. */
  featuresGet(customer: string, featureKey: string): Promise<Feature> {
    return this.call("GET", `${P.c}/resources/features/{featureKey}`, { customer, featureKey });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Patches a feature. */
  featuresPatch(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.call("PATCH", `${P.c}/resources/features/{featureKey}`, { customer, featureKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Updates a feature. */
  featuresUpdate(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.call("PUT", `${P.c}/resources/features/{featureKey}`, { customer, featureKey }, undefined, body);
  }

  /** `POST .../resources/features/{oldName}/rename` - Renames a feature. */
  featuresRename(customer: string, oldName: string, body: FeatureRename): Promise<void> {
    return this.call("POST", `${P.c}/resources/features/{oldName}/rename`, { customer, oldName }, undefined, body);
  }

  // ---- roleAssignments ----------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roleassignments` - Retrieves a paginated list of roleAssignments. */
  roleAssignmentsList(
    customer: string,
    query: {
      includeIndirectRoleAssignments?: boolean;
      maxResults?: number;
      pageToken?: string;
      roleId?: string;
      userKey?: string;
    } = {}
  ): Promise<RoleAssignments> {
    return this.call("GET", `${P.c}/roleassignments`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/roleassignments` - Creates a role assignment. */
  roleAssignmentsInsert(customer: string, body: RoleAssignment): Promise<RoleAssignment> {
    return this.call("POST", `${P.c}/roleassignments`, { customer }, undefined, body);
  }

  /** `DELETE .../roleassignments/{roleAssignmentId}` - Deletes a role assignment. */
  roleAssignmentsDelete(customer: string, roleAssignmentId: string): Promise<void> {
    return this.call("DELETE", `${P.c}/roleassignments/{roleAssignmentId}`, { customer, roleAssignmentId });
  }

  /** `GET .../roleassignments/{roleAssignmentId}` - Retrieves a role assignment. */
  roleAssignmentsGet(customer: string, roleAssignmentId: string): Promise<RoleAssignment> {
    return this.call("GET", `${P.c}/roleassignments/{roleAssignmentId}`, { customer, roleAssignmentId });
  }

  // ---- roles --------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles` - Retrieves a paginated list of all roles. */
  rolesList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Roles> {
    return this.call("GET", `${P.c}/roles`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/roles` - Creates a role. */
  rolesInsert(customer: string, body: Role): Promise<Role> {
    return this.call("POST", `${P.c}/roles`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/roles/{roleId}` - Deletes a role. */
  rolesDelete(customer: string, roleId: string): Promise<void> {
    return this.call("DELETE", `${P.c}/roles/{roleId}`, { customer, roleId });
  }

  /** `GET /admin/directory/v1/customer/{customer}/roles/{roleId}` - Retrieves a role. */
  rolesGet(customer: string, roleId: string): Promise<Role> {
    return this.call("GET", `${P.c}/roles/{roleId}`, { customer, roleId });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/roles/{roleId}` - Patches a role. */
  rolesPatch(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.call("PATCH", `${P.c}/roles/{roleId}`, { customer, roleId }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/roles/{roleId}` - Updates a role. */
  rolesUpdate(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.call("PUT", `${P.c}/roles/{roleId}`, { customer, roleId }, undefined, body);
  }

  // ---- privileges ---------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles/ALL/privileges` - Retrieves all privileges for a customer. */
  privilegesList(customer: string): Promise<Privileges> {
    return this.call("GET", `${P.c}/roles/ALL/privileges`, { customer });
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /admin/directory/v1/customers/{customerKey}` - Retrieves a customer. */
  customersGet(customerKey: string): Promise<Customer> {
    return this.call("GET", P.ck, { customerKey });
  }

  /** `PATCH /admin/directory/v1/customers/{customerKey}` - Patches a customer. */
  customersPatch(customerKey: string, body: Customer): Promise<Customer> {
    return this.call("PATCH", P.ck, { customerKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customers/{customerKey}` - Updates a customer. */
  customersUpdate(customerKey: string, body: Customer): Promise<Customer> {
    return this.call("PUT", P.ck, { customerKey }, undefined, body);
  }

  // ---- groups -------------------------------------------------------------

  /** `GET /admin/directory/v1/groups` - Retrieves all groups of a domain or user. */
  groupsList(
    query: {
      customer?: string;
      domain?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      query?: string;
      sortOrder?: string;
      userKey?: string;
    } = {}
  ): Promise<Groups> {
    return this.call("GET", P.g, undefined, query);
  }

  /** `POST /admin/directory/v1/groups` - Creates a group. */
  groupsInsert(body: Group): Promise<Group> {
    return this.call("POST", P.g, undefined, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}` - Deletes a group. */
  groupsDelete(groupKey: string): Promise<void> {
    return this.call("DELETE", P.gk, { groupKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}` - Retrieves a group's properties. */
  groupsGet(groupKey: string): Promise<Group> {
    return this.call("GET", P.gk, { groupKey });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}` - Patches a group. */
  groupsPatch(groupKey: string, body: Group): Promise<Group> {
    return this.call("PATCH", P.gk, { groupKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}` - Updates a group. */
  groupsUpdate(groupKey: string, body: Group): Promise<Group> {
    return this.call("PUT", P.gk, { groupKey }, undefined, body);
  }

  // ---- groups.aliases -----------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/aliases` - Lists all aliases for a group. */
  groupAliasesList(groupKey: string): Promise<Aliases> {
    return this.call("GET", `${P.gk}/aliases`, { groupKey });
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/aliases` - Adds an alias for the group. */
  groupAliasesInsert(groupKey: string, body: Alias): Promise<Alias> {
    return this.call("POST", `${P.gk}/aliases`, { groupKey }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/aliases/{alias}` - Removes an alias. */
  groupAliasesDelete(groupKey: string, alias: string): Promise<void> {
    return this.call("DELETE", `${P.gk}/aliases/{alias}`, { groupKey, alias });
  }

  // ---- members ------------------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}` - Checks group membership. */
  membersHasMember(groupKey: string, memberKey: string): Promise<MembersHasMember> {
    return this.call("GET", `${P.gk}/hasMember/{memberKey}`, { groupKey, memberKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members` - Retrieves a paginated list of group members. */
  membersList(
    groupKey: string,
    query: { includeDerivedMembership?: boolean; maxResults?: number; pageToken?: string; roles?: string } = {}
  ): Promise<Members> {
    return this.call("GET", `${P.gk}/members`, { groupKey }, query);
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/members` - Adds a user to the group. */
  membersInsert(groupKey: string, body: Member): Promise<Member> {
    return this.call("POST", `${P.gk}/members`, { groupKey }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Removes a member. */
  membersDelete(groupKey: string, memberKey: string): Promise<void> {
    return this.call("DELETE", `${P.gk}/members/{memberKey}`, { groupKey, memberKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Retrieves a group member. */
  membersGet(groupKey: string, memberKey: string): Promise<Member> {
    return this.call("GET", `${P.gk}/members/{memberKey}`, { groupKey, memberKey });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Patches a membership. */
  membersPatch(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.call("PATCH", `${P.gk}/members/{memberKey}`, { groupKey, memberKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Updates a membership. */
  membersUpdate(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.call("PUT", `${P.gk}/members/{memberKey}`, { groupKey, memberKey }, undefined, body);
  }

  // ---- users --------------------------------------------------------------

  /** `GET /admin/directory/v1/users` - Retrieves a paginated list of users. */
  usersList(
    query: {
      customFieldMask?: string;
      customer?: string;
      domain?: string;
      event?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      showDeleted?: string;
      sortOrder?: string;
      viewType?: string;
    } = {}
  ): Promise<Users> {
    return this.call("GET", P.u, undefined, query);
  }

  /** `POST /admin/directory/v1/users` - Creates a user. */
  usersInsert(body: User, query: { resolveConflictAccount?: boolean } = {}): Promise<User> {
    return this.call("POST", P.u, undefined, query, body);
  }

  /** `POST /admin/directory/v1/users/watch` - Watches for changes in users list. */
  usersWatch(
    body: Channel,
    query: {
      customFieldMask?: string;
      customer?: string;
      domain?: string;
      event?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      showDeleted?: string;
      sortOrder?: string;
      viewType?: string;
    } = {}
  ): Promise<Channel> {
    return this.call("POST", `${P.u}/watch`, undefined, query, body);
  }

  /** `DELETE /admin/directory/v1/users/{userKey}` - Deletes a user. */
  usersDelete(userKey: string): Promise<void> {
    return this.call("DELETE", P.uk, { userKey });
  }

  /** `GET /admin/directory/v1/users/{userKey}` - Retrieves a user. */
  usersGet(
    userKey: string,
    query: { customFieldMask?: string; projection?: string; viewType?: string } = {}
  ): Promise<User> {
    return this.call("GET", P.uk, { userKey }, query);
  }

  /** `PATCH /admin/directory/v1/users/{userKey}` - Patches a user. */
  usersPatch(userKey: string, body: User): Promise<User> {
    return this.call("PATCH", P.uk, { userKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/users/{userKey}` - Updates a user. */
  usersUpdate(userKey: string, body: User): Promise<User> {
    return this.call("PUT", P.uk, { userKey }, undefined, body);
  }

  // ---- users.aliases ------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/aliases` - Lists all aliases for a user. */
  userAliasesList(userKey: string, query: { event?: string } = {}): Promise<Aliases> {
    return this.call("GET", `${P.uk}/aliases`, { userKey }, query);
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases` - Adds an alias. */
  userAliasesInsert(userKey: string, body: Alias): Promise<Alias> {
    return this.call("POST", `${P.uk}/aliases`, { userKey }, undefined, body);
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases/watch` - Watches for alias changes. */
  userAliasesWatch(userKey: string, body: Channel, query: { event?: string } = {}): Promise<Channel> {
    return this.call("POST", `${P.uk}/aliases/watch`, { userKey }, query, body);
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/aliases/{alias}` - Removes an alias. */
  userAliasesDelete(userKey: string, alias: string): Promise<void> {
    return this.call("DELETE", `${P.uk}/aliases/{alias}`, { userKey, alias });
  }

  // ---- asps ---------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/asps` - Lists the ASPs issued by a user. */
  aspsList(userKey: string): Promise<Asps> {
    return this.call("GET", `${P.uk}/asps`, { userKey });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/asps/{codeId}` - Deletes an ASP. */
  aspsDelete(userKey: string, codeId: number): Promise<void> {
    return this.call("DELETE", `${P.uk}/asps/{codeId}`, { userKey, codeId });
  }

  /** `GET /admin/directory/v1/users/{userKey}/asps/{codeId}` - Gets an ASP. */
  aspsGet(userKey: string, codeId: number): Promise<Asp> {
    return this.call("GET", `${P.uk}/asps/{codeId}`, { userKey, codeId });
  }

  // ---- users.makeAdmin ----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/makeAdmin` - Makes a user a super administrator. */
  usersMakeAdmin(userKey: string, body: UserMakeAdmin): Promise<void> {
    return this.call("POST", `${P.uk}/makeAdmin`, { userKey }, undefined, body);
  }

  // ---- users.photos -------------------------------------------------------

  /** `DELETE /admin/directory/v1/users/{userKey}/photos/thumbnail` - Removes the user's photo. */
  usersPhotosDelete(userKey: string): Promise<void> {
    return this.call("DELETE", `${P.uk}/photos/thumbnail`, { userKey });
  }

  /** `GET /admin/directory/v1/users/{userKey}/photos/thumbnail` - Retrieves the user's photo. */
  usersPhotosGet(userKey: string): Promise<UserPhoto> {
    return this.call("GET", `${P.uk}/photos/thumbnail`, { userKey });
  }

  /** `PATCH /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo (patch semantics). */
  usersPhotosPatch(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.call("PATCH", `${P.uk}/photos/thumbnail`, { userKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo for the user. */
  usersPhotosUpdate(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.call("PUT", `${P.uk}/photos/thumbnail`, { userKey }, undefined, body);
  }

  // ---- users.signOut ------------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/signOut` - Signs a user out of all sessions. */
  usersSignOut(userKey: string): Promise<void> {
    return this.call("POST", `${P.uk}/signOut`, { userKey });
  }

  // ---- tokens -------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/tokens` - Returns the tokens a user has issued. */
  tokensList(userKey: string): Promise<Tokens> {
    return this.call("GET", `${P.uk}/tokens`, { userKey });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Deletes tokens for an application. */
  tokensDelete(userKey: string, clientId: string): Promise<void> {
    return this.call("DELETE", `${P.uk}/tokens/{clientId}`, { userKey, clientId });
  }

  /** `GET /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Gets an access token. */
  tokensGet(userKey: string, clientId: string): Promise<Token> {
    return this.call("GET", `${P.uk}/tokens/{clientId}`, { userKey, clientId });
  }

  // ---- twoStepVerification -----------------------------------------------

  /** `POST .../twoStepVerification/turnOff` - Turns off 2-Step Verification for a user. */
  twoStepVerificationTurnOff(userKey: string): Promise<void> {
    return this.call("POST", `${P.uk}/twoStepVerification/turnOff`, { userKey });
  }

  // ---- users.undelete -----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/undelete` - Undeletes a deleted user. */
  usersUndelete(userKey: string, body: UserUndelete): Promise<void> {
    return this.call("POST", `${P.uk}/undelete`, { userKey }, undefined, body);
  }

  // ---- verificationCodes --------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/verificationCodes` - Lists backup verification codes. */
  verificationCodesList(userKey: string): Promise<VerificationCodes> {
    return this.call("GET", `${P.uk}/verificationCodes`, { userKey });
  }

  /** `POST .../verificationCodes/generate` - Generates new backup verification codes. */
  verificationCodesGenerate(userKey: string): Promise<void> {
    return this.call("POST", `${P.uk}/verificationCodes/generate`, { userKey });
  }

  /** `POST .../verificationCodes/invalidate` - Invalidates the current backup verification codes. */
  verificationCodesInvalidate(userKey: string): Promise<void> {
    return this.call("POST", `${P.uk}/verificationCodes/invalidate`, { userKey });
  }

  // ---- print servers ------------------------------------------------------

  /** `DELETE /admin/directory/v1/{name}` - Deletes a print server. */
  printServersDelete(name: string): Promise<Empty> {
    return this.call("DELETE", P.n, { name });
  }

  /** `GET /admin/directory/v1/{name}` - Returns a print server's configuration. */
  printServersGet(name: string): Promise<PrintServer> {
    return this.call("GET", P.n, { name });
  }

  /** `PATCH /admin/directory/v1/{name}` - Updates a print server's configuration. */
  printServersPatch(name: string, body: PrintServer, query: { updateMask?: string } = {}): Promise<PrintServer> {
    return this.call("PATCH", P.n, { name }, query, body);
  }

  /** `GET /admin/directory/v1/{parent}/chrome/printServers` - Lists print server configurations. */
  printServersList(
    parent: string,
    query: {
      filter?: string;
      orderBy?: string;
      orgUnitId?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<ListPrintServersResponse> {
    return this.call("GET", `${P.pc}/printServers`, { parent }, query);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers` - Creates a print server. */
  printServersCreate(parent: string, body: PrintServer): Promise<PrintServer> {
    return this.call("POST", `${P.pc}/printServers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers` - Creates multiple print servers. */
  printServersBatchCreate(
    parent: string,
    body: BatchCreatePrintServersRequest
  ): Promise<BatchCreatePrintServersResponse> {
    return this.call("POST", `${P.pc}/printServers:batchCreatePrintServers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers` - Deletes multiple print servers. */
  printServersBatchDelete(
    parent: string,
    body: BatchDeletePrintServersRequest
  ): Promise<BatchDeletePrintServersResponse> {
    return this.call("POST", `${P.pc}/printServers:batchDeletePrintServers`, { parent }, undefined, body);
  }

  // ---- printers -----------------------------------------------------------

  /** `GET /admin/directory/v1/{parent}/chrome/printers` - Lists printer configs. */
  printersList(
    parent: string,
    query: {
      filter?: string;
      orderBy?: string;
      orgUnitId?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<ListPrintersResponse> {
    return this.call("GET", `${P.pc}/printers`, { parent }, query);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers` - Creates a printer under an organizational unit. */
  printersCreate(parent: string, body: Printer): Promise<Printer> {
    return this.call("POST", `${P.pc}/printers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters` - Creates printers in batch. */
  printersBatchCreate(parent: string, body: BatchCreatePrintersRequest): Promise<BatchCreatePrintersResponse> {
    return this.call("POST", `${P.pc}/printers:batchCreatePrinters`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters` - Deletes printers in batch. */
  printersBatchDelete(parent: string, body: BatchDeletePrintersRequest): Promise<BatchDeletePrintersResponse> {
    return this.call("POST", `${P.pc}/printers:batchDeletePrinters`, { parent }, undefined, body);
  }

  /** `GET /admin/directory/v1/{parent}/chrome/printers:listPrinterModels` - Lists the supported printer models. */
  printersListPrinterModels(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListPrinterModelsResponse> {
    return this.call("GET", `${P.pc}/printers:listPrinterModels`, { parent }, query);
  }

  // ---- channels -----------------------------------------------------------

  /** `POST /admin/directory_v1/channels/stop` - Stops watching resources through this channel. */
  channelsStop(body: Channel): Promise<void> {
    return this.call("POST", "/admin/directory_v1/channels/stop", undefined, undefined, body);
  }
}
