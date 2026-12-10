import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MaintenanceClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
  type ListUpdatesResult,
  type MaintenanceConfiguration,
} from "../src/client.js";
import {
  ApplyUpdatesGetInput,
  ConfigurationAssignmentsCreateOrUpdateInput,
  MaintenanceConfigurationsCreateOrUpdateInput,
  MCP_TOOLS,
  UpdatesListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CONFIGURATION: MaintenanceConfiguration = {
  id: "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Maintenance/maintenanceConfigurations/configuration1",
  location: "westus2",
  name: "configuration1",
  properties: { maintenanceScope: "All", namespace: "Microsoft.Maintenance" },
};

const ASSIGNMENT = {
  id: "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Compute/virtualMachineScaleSets/smdtest1/providers/Microsoft.Maintenance/configurationAssignments/workervmConfiguration",
  name: "workervmConfiguration",
  properties: { maintenanceConfigurationId: "/maint/config1", resourceId: "/vm/1" },
};

const APPLY_UPDATE = {
  id: "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Compute/virtualMachineScaleSets/smdtest1/providers/Microsoft.Maintenance/applyUpdates/e9b9685d",
  name: "e9b9685d",
  properties: { status: "Pending" },
};

const UPDATES: ListUpdatesResult = {
  value: [
    {
      impactDurationInSec: 1440,
      impactType: "Restart",
      maintenanceScope: "Resource",
      notBefore: "2018-10-09T06:17:44.235Z",
      properties: { resourceId: "/vm/1" },
      status: "Pending",
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const parentScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "examplerg",
  providerName: "Microsoft.Compute",
  resourceParentType: "virtualMachineScaleSets",
  resourceParentName: "smdtest1",
  resourceType: "virtualMachines",
  resourceName: "smdvm1",
};

const resourceScope = {
  subscriptionId: "sub-1",
  resourceGroupName: "examplerg",
  providerName: "Microsoft.Compute",
  resourceType: "virtualMachineScaleSets",
  resourceName: "smdtest1",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 18 Maintenance operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.Maintenance/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/maintenanceConfigurations")
    ).toBe(true);
    const configPath =
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}";
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys.has(`${method} ${configPath}`)).toBe(true);
    }
    const parentPrefix =
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance";
    expect(keys.has(`PUT ${parentPrefix}/applyUpdates/default`)).toBe(true);
    expect(keys.has(`GET ${parentPrefix}/applyUpdates/{applyUpdateName}`)).toBe(true);
    expect(keys.has(`GET ${parentPrefix}/configurationAssignments`)).toBe(true);
    expect(keys.has(`DELETE ${parentPrefix}/configurationAssignments/{configurationAssignmentName}`)).toBe(true);
    expect(keys.has(`PUT ${parentPrefix}/configurationAssignments/{configurationAssignmentName}`)).toBe(true);
    expect(keys.has(`GET ${parentPrefix}/updates`)).toBe(true);
    const resourcePrefix =
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance";
    expect(keys.has(`PUT ${resourcePrefix}/applyUpdates/default`)).toBe(true);
    expect(keys.has(`GET ${resourcePrefix}/applyUpdates/{applyUpdateName}`)).toBe(true);
    expect(keys.has(`GET ${resourcePrefix}/configurationAssignments`)).toBe(true);
    expect(keys.has(`DELETE ${resourcePrefix}/configurationAssignments/{configurationAssignmentName}`)).toBe(true);
    expect(keys.has(`PUT ${resourcePrefix}/configurationAssignments/{configurationAssignmentName}`)).toBe(true);
    expect(keys.has(`GET ${resourcePrefix}/updates`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("maintenance_updates_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.Maintenance/updates"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/operations", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Maintenance/operations");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots and CRLF", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MaintenanceClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Maintenance/register/action" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.Maintenance/register/action");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Maintenance/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("listMaintenanceConfigurations lists configurations in a subscription", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONFIGURATION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listMaintenanceConfigurations({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("configuration1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Maintenance/maintenanceConfigurations"
    );
  });

  test("getMaintenanceConfiguration resolves the configuration path", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getMaintenanceConfiguration({
      subscriptionId: "sub-1",
      resourceGroupName: "examplerg",
      resourceName: "configuration1",
    });

    expect(result?.properties?.maintenanceScope).toBe("All");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Maintenance/maintenanceConfigurations/configuration1"
    );
  });

  test("createOrUpdateMaintenanceConfiguration PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    const body: MaintenanceConfiguration = { location: "westus2", properties: { maintenanceScope: "Host" } };
    const result = await client.createOrUpdateMaintenanceConfiguration({
      subscriptionId: "sub-1",
      resourceGroupName: "examplerg",
      resourceName: "configuration1",
      body,
    });

    expect(result?.name).toBe("configuration1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateMaintenanceConfiguration PATCHes the configuration", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateMaintenanceConfiguration({
      subscriptionId: "sub-1",
      resourceGroupName: "examplerg",
      resourceName: "configuration1",
      body: { properties: { maintenanceScope: "Resource" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("Resource");
  });

  test("deleteMaintenanceConfiguration issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteMaintenanceConfiguration({
      subscriptionId: "sub-1",
      resourceGroupName: "examplerg",
      resourceName: "configuration1",
    });

    expect(result?.name).toBe("configuration1");
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("createOrUpdateApplyUpdateParent PUTs the parent applyUpdates path", async () => {
    const mock = makeFetch([jsonResponse(APPLY_UPDATE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateApplyUpdateParent(parentScope);

    expect(result?.properties?.status).toBe("Pending");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Compute/virtualMachineScaleSets/smdtest1/virtualMachines/smdvm1/providers/Microsoft.Maintenance/applyUpdates/default"
    );
  });

  test("getApplyUpdateParent includes the applyUpdateName", async () => {
    const mock = makeFetch([jsonResponse(APPLY_UPDATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getApplyUpdateParent({ ...parentScope, applyUpdateName: "e9b9685d" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Compute/virtualMachineScaleSets/smdtest1/virtualMachines/smdvm1/providers/Microsoft.Maintenance/applyUpdates/e9b9685d"
    );
  });

  test("listConfigurationAssignmentsParent returns the assignment list", async () => {
    const mock = makeFetch([jsonResponse({ value: [ASSIGNMENT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listConfigurationAssignmentsParent(parentScope);

    expect(result?.value?.[0]?.name).toBe("workervmConfiguration");
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateConfigurationAssignmentParent PUTs the assignment body", async () => {
    const mock = makeFetch([jsonResponse(ASSIGNMENT)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { maintenanceConfigurationId: "/maint/config1" } };
    const result = await client.createOrUpdateConfigurationAssignmentParent({
      ...parentScope,
      configurationAssignmentName: "workervmConfiguration",
      body,
    });

    expect(result?.name).toBe("workervmConfiguration");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("deleteConfigurationAssignmentParent issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse(ASSIGNMENT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteConfigurationAssignmentParent({
      ...parentScope,
      configurationAssignmentName: "workervmConfiguration",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listUpdatesParent returns pending updates", async () => {
    const mock = makeFetch([jsonResponse(UPDATES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUpdatesParent(parentScope);

    expect(result?.value?.[0]?.impactType).toBe("Restart");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/providers/Microsoft.Maintenance/updates");
  });

  test("createOrUpdateApplyUpdate PUTs the resource applyUpdates path", async () => {
    const mock = makeFetch([jsonResponse(APPLY_UPDATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateApplyUpdate(resourceScope);

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/examplerg/providers/Microsoft.Compute/virtualMachineScaleSets/smdtest1/providers/Microsoft.Maintenance/applyUpdates/default"
    );
  });

  test("getApplyUpdate includes the applyUpdateName", async () => {
    const mock = makeFetch([jsonResponse(APPLY_UPDATE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getApplyUpdate({ ...resourceScope, applyUpdateName: "e9b9685d" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/applyUpdates/e9b9685d");
  });

  test("listConfigurationAssignments returns the assignment list", async () => {
    const mock = makeFetch([jsonResponse({ value: [ASSIGNMENT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listConfigurationAssignments(resourceScope);

    expect(result?.value?.length).toBe(1);
  });

  test("createOrUpdateConfigurationAssignment PUTs the assignment body", async () => {
    const mock = makeFetch([jsonResponse(ASSIGNMENT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateConfigurationAssignment({
      ...resourceScope,
      configurationAssignmentName: "workervmConfiguration",
      body: { properties: { resourceId: "/vm/1" } },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("/vm/1");
  });

  test("deleteConfigurationAssignment issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse(ASSIGNMENT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteConfigurationAssignment({
      ...resourceScope,
      configurationAssignmentName: "workervmConfiguration",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listUpdates returns pending updates", async () => {
    const mock = makeFetch([jsonResponse(UPDATES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUpdates(resourceScope);

    expect(result?.value?.[0]?.status).toBe("Pending");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [CONFIGURATION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listMaintenanceConfigurations({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("accepts a 204 NoContent response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUpdates(resourceScope);

    expect(result).toBeUndefined();
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listMaintenanceConfigurations({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new MaintenanceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listOperations();

    expect(mock.calls[0]?.url).toStartWith("https://example.test/providers/Microsoft.Maintenance/operations");
  });
});

describe("MCP tool handlers", () => {
  test("maintenance_updates_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(UPDATES)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "maintenance_updates_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(resourceScope);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("maintenance_configurations_create_or_update handler sends the configuration body", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "maintenance_configurations_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "examplerg",
      resourceName: "configuration1",
      body: { location: "westus2", properties: { maintenanceScope: "All" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("westus2");
  });

  test("maintenance_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "maintenance_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("maintenance_configuration_assignments_delete handler issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse(ASSIGNMENT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "maintenance_configuration_assignments_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ ...resourceScope, configurationAssignmentName: "workervmConfiguration" });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("maintenance_configuration_assignments_list_parent handler returns assignments", async () => {
    const mock = makeFetch([jsonResponse({ value: [ASSIGNMENT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "maintenance_configuration_assignments_list_parent");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(parentScope);
    expect(result).toEqual({ value: [ASSIGNMENT] });
  });
});

describe("Zod schemas", () => {
  test("UpdatesListInput rejects unknown properties", () => {
    expect(UpdatesListInput.safeParse({ ...resourceScope, unexpected: true }).success).toBe(false);
  });

  test("UpdatesListInput rejects an empty subscription id", () => {
    expect(UpdatesListInput.safeParse({ ...resourceScope, subscriptionId: "" }).success).toBe(false);
  });

  test("ApplyUpdatesGetInput requires the applyUpdateName", () => {
    expect(ApplyUpdatesGetInput.safeParse(resourceScope).success).toBe(false);
    expect(ApplyUpdatesGetInput.safeParse({ ...resourceScope, applyUpdateName: "id-1" }).success).toBe(true);
  });

  test("ConfigurationAssignmentsCreateOrUpdateInput requires the body", () => {
    const base = { ...resourceScope, configurationAssignmentName: "cfg" };
    expect(ConfigurationAssignmentsCreateOrUpdateInput.safeParse(base).success).toBe(false);
    expect(
      ConfigurationAssignmentsCreateOrUpdateInput.safeParse({
        ...base,
        body: { properties: { resourceId: "/vm/1" } },
      }).success
    ).toBe(true);
  });

  test("MaintenanceConfigurationsCreateOrUpdateInput rejects a bad maintenanceScope", () => {
    expect(
      MaintenanceConfigurationsCreateOrUpdateInput.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "examplerg",
        resourceName: "configuration1",
        body: { properties: { maintenanceScope: "Bogus" } },
      }).success
    ).toBe(false);
  });
});
