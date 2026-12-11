/**
 * Hardened SDK client: an {@link OrchidClient} whose URL builder, path
 * parameters, header values, query values and JSON payloads are validated
 * against hostile red-team input before any request is sent.
 */
import {
  OrchidClient,
  type ClientOptions,
  type PathValue,
  type ProjectParams,
  type QueryValue,
  type RequestOptions,
} from "./client";
import {
  assertRelativePath,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathSegment,
} from "./security";

/** Operation ids of the OpenAPI document understood by {@link HardenedOrchidClient.invoke}. */
export const SECURE_OPERATION_IDS: readonly string[] = [
  "Operations_List",
  "MigrateProjects_DeleteMigrateProject",
  "MigrateProjects_GetMigrateProject",
  "MigrateProjects_PatchMigrateProject",
  "MigrateProjects_PutMigrateProject",
  "DatabaseInstances_EnumerateDatabaseInstances",
  "DatabaseInstances_GetDatabaseInstance",
  "Databases_EnumerateDatabases",
  "Databases_GetDatabase",
  "Machines_EnumerateMachines",
  "Machines_GetMachine",
  "Events_EnumerateEvents",
  "Events_DeleteEvent",
  "Events_GetEvent",
  "MigrateProjects_RefreshMigrateProjectSummary",
  "MigrateProjects_RegisterTool",
  "Solutions_EnumerateSolutions",
  "Solutions_DeleteSolution",
  "Solutions_GetSolution",
  "Solutions_PatchSolution",
  "Solutions_PutSolution",
  "Solutions_CleanupSolutionData",
  "Solutions_GetConfig",
];

type Dispatch = (
  client: HardenedOrchidClient,
  input: Record<string, unknown>,
  options: RequestOptions
) => Promise<unknown>;

function pathValue(input: Record<string, unknown>, key: string): PathValue {
  const value = input[key];
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    assertSafePathSegment(value);
    return value;
  }
  throw new Error(`Missing path parameter: ${key}`);
}

function scope(input: Record<string, unknown>): ProjectParams {
  return {
    subscriptionId: String(pathValue(input, "subscriptionId")),
    resourceGroupName: String(pathValue(input, "resourceGroupName")),
    migrateProjectName: String(pathValue(input, "migrateProjectName")),
  };
}

function named(input: Record<string, unknown>, key: string): string {
  return String(pathValue(input, key));
}

function page(
  input: Record<string, unknown>,
  options: RequestOptions
): RequestOptions & { continuationToken?: string; pageSize?: number } {
  const result: RequestOptions & { continuationToken?: string; pageSize?: number } = { ...options };
  if (typeof input.continuationToken === "string") {
    assertSafeHeader("continuationToken", input.continuationToken);
    result.continuationToken = input.continuationToken;
  }
  if (typeof input.pageSize === "number") {
    result.pageSize = input.pageSize;
  }
  return result;
}

function body(input: Record<string, unknown>): Record<string, unknown> {
  const value = input.body;
  if (value === undefined) {
    return {};
  }
  assertSafeJson(value);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid request body: expected a JSON object");
  }
  return value as Record<string, unknown>;
}

const DISPATCH: Readonly<Record<string, Dispatch>> = {
  Operations_List: (client, _input, options) => client.operationsList(options),
  MigrateProjects_DeleteMigrateProject: (client, input, options) =>
    client.migrateProjectsDelete(scope(input), options),
  MigrateProjects_GetMigrateProject: (client, input, options) =>
    client.migrateProjectsGet(scope(input), options),
  MigrateProjects_PatchMigrateProject: (client, input, options) =>
    client.migrateProjectsPatch(scope(input), body(input), options),
  MigrateProjects_PutMigrateProject: (client, input, options) =>
    client.migrateProjectsPut(scope(input), body(input), options),
  DatabaseInstances_EnumerateDatabaseInstances: (client, input, options) =>
    client.databaseInstancesEnumerate(scope(input), page(input, options)),
  DatabaseInstances_GetDatabaseInstance: (client, input, options) =>
    client.databaseInstancesGet(
      { ...scope(input), databaseInstanceName: named(input, "databaseInstanceName") },
      options
    ),
  Databases_EnumerateDatabases: (client, input, options) =>
    client.databasesEnumerate(scope(input), page(input, options)),
  Databases_GetDatabase: (client, input, options) =>
    client.databasesGet({ ...scope(input), databaseName: named(input, "databaseName") }, options),
  Machines_EnumerateMachines: (client, input, options) =>
    client.machinesEnumerate(scope(input), page(input, options)),
  Machines_GetMachine: (client, input, options) =>
    client.machinesGet({ ...scope(input), machineName: named(input, "machineName") }, options),
  Events_EnumerateEvents: (client, input, options) =>
    client.eventsEnumerate(scope(input), page(input, options)),
  Events_DeleteEvent: (client, input, options) =>
    client.eventsDelete({ ...scope(input), eventName: named(input, "eventName") }, options),
  Events_GetEvent: (client, input, options) =>
    client.eventsGet({ ...scope(input), eventName: named(input, "eventName") }, options),
  MigrateProjects_RefreshMigrateProjectSummary: (client, input, options) =>
    client.migrateProjectsRefreshSummary(scope(input), body(input), options),
  MigrateProjects_RegisterTool: (client, input, options) =>
    client.migrateProjectsRegisterTool(scope(input), body(input), options),
  Solutions_EnumerateSolutions: (client, input, options) =>
    client.solutionsEnumerate(scope(input), options),
  Solutions_DeleteSolution: (client, input, options) =>
    client.solutionsDelete({ ...scope(input), solutionName: named(input, "solutionName") }, options),
  Solutions_GetSolution: (client, input, options) =>
    client.solutionsGet({ ...scope(input), solutionName: named(input, "solutionName") }, options),
  Solutions_PatchSolution: (client, input, options) =>
    client.solutionsPatch(
      { ...scope(input), solutionName: named(input, "solutionName") },
      body(input),
      options
    ),
  Solutions_PutSolution: (client, input, options) =>
    client.solutionsPut(
      { ...scope(input), solutionName: named(input, "solutionName") },
      body(input),
      options
    ),
  Solutions_CleanupSolutionData: (client, input, options) =>
    client.solutionsCleanupData(
      { ...scope(input), solutionName: named(input, "solutionName") },
      options
    ),
  Solutions_GetConfig: (client, input, options) =>
    client.solutionsGetConfig(
      { ...scope(input), solutionName: named(input, "solutionName") },
      options
    ),
};

/** {@link OrchidClient} with hostile-input validation on every request path. */
export class HardenedOrchidClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    if (options.baseUrl !== undefined) {
      assertSafeBaseUrl(options.baseUrl);
    }
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    if (typeof options.accessToken === "string") {
      assertSafeHeader("Authorization", `Bearer ${options.accessToken}`);
    }
    super(options);
  }

  /** SSRF, traversal and CRLF-safe replacement for the base URL builder. */
  override buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    assertRelativePath(pathTemplate);
    for (const value of Object.values(pathParams)) {
      if (value !== undefined) {
        assertSafePathSegment(value);
      }
    }
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        assertSafeHeader(name, String(value));
      }
    }
    const url = super.buildUrl(pathTemplate, pathParams, query);
    assertSafeBaseUrl(url.origin);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Runs one OpenAPI operation by id after validating the whole input payload. */
  async invoke(operationId: string, input: Record<string, unknown> = {}): Promise<unknown> {
    const dispatch = DISPATCH[operationId];
    if (dispatch === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    assertSafeJson(input);
    const options: RequestOptions = {
      ...(typeof input.apiVersion === "string" ? { apiVersion: input.apiVersion } : {}),
      ...(typeof input.acceptLanguage === "string" ? { acceptLanguage: input.acceptLanguage } : {}),
    };
    if (options.apiVersion !== undefined) {
      assertSafeHeader("api-version", options.apiVersion);
    }
    if (options.acceptLanguage !== undefined) {
      assertSafeHeader("Accept-Language", options.acceptLanguage);
    }
    return dispatch(this, input, options);
  }
}

/** Convenience factory for {@link HardenedOrchidClient}. */
export function createHardenedClient(options: ClientOptions = {}): HardenedOrchidClient {
  return new HardenedOrchidClient(options);
}
