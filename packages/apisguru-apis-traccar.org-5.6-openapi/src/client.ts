/**
 * Zero-dependency TypeScript SDK for the Traccar GPS tracking platform (5.6).
 * Uses only Web Standards: fetch, URL, Headers, AbortController, URLSearchParams.
 */

/** Arbitrary JSON value returned by the API. */
export type Json = unknown;

/** A JSON object entity as returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Query parameters accepted by list endpoints. */
export type Query = Record<string, string | number | boolean | readonly (string | number)[] | undefined>;

/** Named entity aliases mirroring the OpenAPI component schemas. */
export type Attribute = JsonObject;
export type Calendar = JsonObject;
export type Command = JsonObject;
export type CommandType = JsonObject;
export type Device = JsonObject;
export type DeviceAccumulators = JsonObject;
export type Driver = JsonObject;
export type Event = JsonObject;
export type Geofence = JsonObject;
export type Group = JsonObject;
export type Maintenance = JsonObject;
export type Notification = JsonObject;
export type NotificationType = JsonObject;
export type Permission = JsonObject;
export type Position = JsonObject;
export type ReportStops = JsonObject;
export type ReportSummary = JsonObject;
export type ReportTrips = JsonObject;
export type Server = JsonObject;
export type Statistics = JsonObject;
export type User = JsonObject;

/** Constructor options for {@link TraccarClient}. */
export interface ClientOptions {
  /** API root, e.g. `https://demo.traccar.org/api`. */
  readonly baseUrl?: string;
  /** Basic-auth email. */
  readonly email?: string;
  /** Basic-auth password. */
  readonly password?: string;
  /** Optional fetch implementation (defaults to the global one). */
  readonly fetch?: typeof fetch;
  /** Per-request timeout in milliseconds (0 disables it). */
  readonly timeoutMs?: number;
}

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Traccar API error ${status}${body ? `: ${body.slice(0, 300)}` : ""}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://demo.traccar.org/api";

interface RequestOptions {
  readonly query?: Query;
  readonly body?: unknown;
  readonly form?: Record<string, string>;
  readonly signal?: AbortSignal;
}

function isJsonContentType(value: string | null): boolean {
  return value !== null && value.includes("json");
}

function appendQuery(search: URLSearchParams, query: Query | undefined): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
}

function encodeCredentials(email: string, password: string): string {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Traccar REST API client covering every documented OpenAPI operation. */
export class TraccarClient {
  readonly baseUrl: string;
  private readonly email: string | undefined;
  private readonly password: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.email = options.email;
    this.password = options.password;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level request helper shared by every generated method. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    let target = `${this.baseUrl}${path}`;
    const search = new URLSearchParams();
    appendQuery(search, options.query);
    const qs = search.toString();
    if (qs) target += `?${qs}`;

    const headers = new Headers({ Accept: "application/json" });
    if (this.email !== undefined && this.password !== undefined) {
      headers.set("Authorization", `Basic ${encodeCredentials(this.email, this.password)}`);
    }
    let payload: string | undefined;
    if (options.form) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = new URLSearchParams(options.form).toString();
    } else if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timer =
      this.timeoutMs > 0 ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
    const signal = options.signal ?? controller.signal;
    try {
      const response = await this.fetchImpl(target, {
        method,
        headers,
        body: payload,
        signal,
      });
      if (response.status === 204) return undefined as T;
      const text = await response.text();
      if (!response.ok) throw new ApiError(response.status, text);
      if (!text) return undefined as T;
      return (
        isJsonContentType(response.headers.get("content-type")) ? JSON.parse(text) : text
      ) as T;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  // Attributes
  listAttributes(query: Query = {}): Promise<Attribute[]> {
    return this.request("GET", "/attributes/computed", { query });
  }
  createAttribute(body: Attribute): Promise<Attribute> {
    return this.request("POST", "/attributes/computed", { body });
  }
  updateAttribute(id: number, body: Attribute): Promise<Attribute> {
    return this.request("PUT", `/attributes/computed/${id}`, { body });
  }
  deleteAttribute(id: number): Promise<void> {
    return this.request("DELETE", `/attributes/computed/${id}`);
  }

  // Calendars
  listCalendars(query: Query = {}): Promise<Calendar[]> {
    return this.request("GET", "/calendars", { query });
  }
  createCalendar(body: Calendar): Promise<Calendar> {
    return this.request("POST", "/calendars", { body });
  }
  updateCalendar(id: number, body: Calendar): Promise<Calendar> {
    return this.request("PUT", `/calendars/${id}`, { body });
  }
  deleteCalendar(id: number): Promise<void> {
    return this.request("DELETE", `/calendars/${id}`);
  }

  // Commands
  listCommands(query: Query = {}): Promise<Command[]> {
    return this.request("GET", "/commands", { query });
  }
  createCommand(body: Command): Promise<Command> {
    return this.request("POST", "/commands", { body });
  }
  listSentCommands(deviceId?: number): Promise<Command[]> {
    return this.request("GET", "/commands/send", { query: { deviceId } });
  }
  sendCommand(body: Command): Promise<Command> {
    return this.request("POST", "/commands/send", { body });
  }
  listCommandTypes(query: Query = {}): Promise<CommandType[]> {
    return this.request("GET", "/commands/types", { query });
  }
  updateCommand(id: number, body: Command): Promise<Command> {
    return this.request("PUT", `/commands/${id}`, { body });
  }
  deleteCommand(id: number): Promise<void> {
    return this.request("DELETE", `/commands/${id}`);
  }

  // Devices
  listDevices(query: Query = {}): Promise<Device[]> {
    return this.request("GET", "/devices", { query });
  }
  createDevice(body: Device): Promise<Device> {
    return this.request("POST", "/devices", { body });
  }
  updateDevice(id: number, body: Device): Promise<Device> {
    return this.request("PUT", `/devices/${id}`, { body });
  }
  deleteDevice(id: number): Promise<void> {
    return this.request("DELETE", `/devices/${id}`);
  }
  updateDeviceAccumulators(id: number, body: DeviceAccumulators): Promise<void> {
    return this.request("PUT", `/devices/${id}/accumulators`, { body });
  }

  // Drivers
  listDrivers(query: Query = {}): Promise<Driver[]> {
    return this.request("GET", "/drivers", { query });
  }
  createDriver(body: Driver): Promise<Driver> {
    return this.request("POST", "/drivers", { body });
  }
  updateDriver(id: number, body: Driver): Promise<Driver> {
    return this.request("PUT", `/drivers/${id}`, { body });
  }
  deleteDriver(id: number): Promise<void> {
    return this.request("DELETE", `/drivers/${id}`);
  }

  // Events
  getEvent(id: number): Promise<Event> {
    return this.request("GET", `/events/${id}`);
  }

  // Geofences
  listGeofences(query: Query = {}): Promise<Geofence[]> {
    return this.request("GET", "/geofences", { query });
  }
  createGeofence(body: Geofence): Promise<Geofence> {
    return this.request("POST", "/geofences", { body });
  }
  updateGeofence(id: number, body: Geofence): Promise<Geofence> {
    return this.request("PUT", `/geofences/${id}`, { body });
  }
  deleteGeofence(id: number): Promise<void> {
    return this.request("DELETE", `/geofences/${id}`);
  }

  // Groups
  listGroups(query: Query = {}): Promise<Group[]> {
    return this.request("GET", "/groups", { query });
  }
  createGroup(body: Group): Promise<Group> {
    return this.request("POST", "/groups", { body });
  }
  updateGroup(id: number, body: Group): Promise<Group> {
    return this.request("PUT", `/groups/${id}`, { body });
  }
  deleteGroup(id: number): Promise<void> {
    return this.request("DELETE", `/groups/${id}`);
  }

  // Maintenance
  listMaintenance(query: Query = {}): Promise<Maintenance[]> {
    return this.request("GET", "/maintenance", { query });
  }
  createMaintenance(body: Maintenance): Promise<Maintenance> {
    return this.request("POST", "/maintenance", { body });
  }
  updateMaintenance(id: number, body: Maintenance): Promise<Maintenance> {
    return this.request("PUT", `/maintenance/${id}`, { body });
  }
  deleteMaintenance(id: number): Promise<void> {
    return this.request("DELETE", `/maintenance/${id}`);
  }

  // Notifications
  listNotifications(query: Query = {}): Promise<Notification[]> {
    return this.request("GET", "/notifications", { query });
  }
  createNotification(body: Notification): Promise<Notification> {
    return this.request("POST", "/notifications", { body });
  }
  sendTestNotification(): Promise<void> {
    return this.request("POST", "/notifications/test");
  }
  listNotificationTypes(): Promise<NotificationType[]> {
    return this.request("GET", "/notifications/types");
  }
  updateNotification(id: number, body: Notification): Promise<Notification> {
    return this.request("PUT", `/notifications/${id}`, { body });
  }
  deleteNotification(id: number): Promise<void> {
    return this.request("DELETE", `/notifications/${id}`);
  }

  // Permissions
  linkPermission(body: Permission): Promise<Permission> {
    return this.request("POST", "/permissions", { body });
  }
  unlinkPermission(body: Permission): Promise<void> {
    return this.request("DELETE", "/permissions", { body });
  }

  // Positions
  listPositions(query: Query = {}): Promise<Position[]> {
    return this.request("GET", "/positions", { query });
  }

  // Reports
  reportEvents(query: Query): Promise<Event[]> {
    return this.request("GET", "/reports/events", { query });
  }
  reportRoute(query: Query): Promise<Position[]> {
    return this.request("GET", "/reports/route", { query });
  }
  reportStops(query: Query): Promise<ReportStops[]> {
    return this.request("GET", "/reports/stops", { query });
  }
  reportSummary(query: Query): Promise<ReportSummary[]> {
    return this.request("GET", "/reports/summary", { query });
  }
  reportTrips(query: Query): Promise<ReportTrips[]> {
    return this.request("GET", "/reports/trips", { query });
  }

  // Server
  getServer(): Promise<Server> {
    return this.request("GET", "/server");
  }
  updateServer(body: Server): Promise<Server> {
    return this.request("PUT", "/server", { body });
  }

  // Session
  getSession(token?: string): Promise<User> {
    return this.request("GET", "/session", { query: { token } });
  }
  createSession(email: string, password: string): Promise<User> {
    return this.request("POST", "/session", { form: { email, password } });
  }
  closeSession(): Promise<void> {
    return this.request("DELETE", "/session");
  }

  // Statistics
  getStatistics(from: string, to: string): Promise<Statistics[]> {
    return this.request("GET", "/statistics", { query: { from, to } });
  }

  // Users
  listUsers(userId?: string): Promise<User[]> {
    return this.request("GET", "/users", { query: { userId } });
  }
  createUser(body: User): Promise<User> {
    return this.request("POST", "/users", { body });
  }
  updateUser(id: number, body: User): Promise<User> {
    return this.request("PUT", `/users/${id}`, { body });
  }
  deleteUser(id: number): Promise<void> {
    return this.request("DELETE", `/users/${id}`);
  }
}

function ep(method: string, path: string, operationId: string): EndpointDescriptor {
  return { method, path, operationId };
}

/** Manifest of every OpenAPI operation implemented by the SDK. */
export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  ep("GET", "/attributes/computed", "getAttributesComputed"),
  ep("POST", "/attributes/computed", "postAttributesComputed"),
  ep("DELETE", "/attributes/computed/{id}", "deleteAttributesComputedId"),
  ep("PUT", "/attributes/computed/{id}", "putAttributesComputedId"),
  ep("GET", "/calendars", "getCalendars"),
  ep("POST", "/calendars", "postCalendars"),
  ep("DELETE", "/calendars/{id}", "deleteCalendarsId"),
  ep("PUT", "/calendars/{id}", "putCalendarsId"),
  ep("GET", "/commands", "getCommands"),
  ep("POST", "/commands", "postCommands"),
  ep("GET", "/commands/send", "getCommandsSend"),
  ep("POST", "/commands/send", "postCommandsSend"),
  ep("GET", "/commands/types", "getCommandsTypes"),
  ep("DELETE", "/commands/{id}", "deleteCommandsId"),
  ep("PUT", "/commands/{id}", "putCommandsId"),
  ep("GET", "/devices", "getDevices"),
  ep("POST", "/devices", "postDevices"),
  ep("DELETE", "/devices/{id}", "deleteDevicesId"),
  ep("PUT", "/devices/{id}", "putDevicesId"),
  ep("PUT", "/devices/{id}/accumulators", "putDevicesIdAccumulators"),
  ep("GET", "/drivers", "getDrivers"),
  ep("POST", "/drivers", "postDrivers"),
  ep("DELETE", "/drivers/{id}", "deleteDriversId"),
  ep("PUT", "/drivers/{id}", "putDriversId"),
  ep("GET", "/events/{id}", "getEventsId"),
  ep("GET", "/geofences", "getGeofences"),
  ep("POST", "/geofences", "postGeofences"),
  ep("DELETE", "/geofences/{id}", "deleteGeofencesId"),
  ep("PUT", "/geofences/{id}", "putGeofencesId"),
  ep("GET", "/groups", "getGroups"),
  ep("POST", "/groups", "postGroups"),
  ep("DELETE", "/groups/{id}", "deleteGroupsId"),
  ep("PUT", "/groups/{id}", "putGroupsId"),
  ep("GET", "/maintenance", "getMaintenance"),
  ep("POST", "/maintenance", "postMaintenance"),
  ep("DELETE", "/maintenance/{id}", "deleteMaintenanceId"),
  ep("PUT", "/maintenance/{id}", "putMaintenanceId"),
  ep("GET", "/notifications", "getNotifications"),
  ep("POST", "/notifications", "postNotifications"),
  ep("POST", "/notifications/test", "postNotificationsTest"),
  ep("GET", "/notifications/types", "getNotificationsTypes"),
  ep("DELETE", "/notifications/{id}", "deleteNotificationsId"),
  ep("PUT", "/notifications/{id}", "putNotificationsId"),
  ep("DELETE", "/permissions", "deletePermissions"),
  ep("POST", "/permissions", "postPermissions"),
  ep("GET", "/positions", "getPositions"),
  ep("GET", "/reports/events", "getReportsEvents"),
  ep("GET", "/reports/route", "getReportsRoute"),
  ep("GET", "/reports/stops", "getReportsStops"),
  ep("GET", "/reports/summary", "getReportsSummary"),
  ep("GET", "/reports/trips", "getReportsTrips"),
  ep("GET", "/server", "getServer"),
  ep("PUT", "/server", "putServer"),
  ep("DELETE", "/session", "deleteSession"),
  ep("GET", "/session", "getSession"),
  ep("POST", "/session", "postSession"),
  ep("GET", "/statistics", "getStatistics"),
  ep("GET", "/users", "getUsers"),
  ep("POST", "/users", "postUsers"),
  ep("DELETE", "/users/{id}", "deleteUsersId"),
  ep("PUT", "/users/{id}", "putUsersId"),
];
