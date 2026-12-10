import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedApplicationsClient,
  SDK_ENDPOINTS,
  createClient,
  type Appliance,
  type ApplianceDefinition,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg1";
const APPLIANCE = "myAppliance";
const APPLIANCE_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Solutions/appliances/${APPLIANCE}`;
const DEFINITION_ID = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Solutions/applianceDefinitions/myApplianceDef`;

const definitionBody: ApplianceDefinition = {
  location: "East US 2",
  properties: {
    authorizations: [{ principalId: "principal", roleDefinitionId: "role" }],
    lockLevel: "CanNotDelete",
    packageFileUri: "https://path/to/packagezipfile",
  },
};

const applianceBody: Appliance = {
  kind: "ServiceCatalog",
  location: "East US 2",
  properties: {
    applianceDefinitionId: DEFINITION_ID,
    managedResourceGroupId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/managed-rg`,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Solutions/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      "DELETE /{applianceDefinitionId}",
      "GET /{applianceDefinitionId}",
      "PUT /{applianceDefinitionId}",
      "DELETE /{applianceId}",
      "GET /{applianceId}",
      "PATCH /{applianceId}",
      "PUT /{applianceId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedApplicationsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Solutions/appliances/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ManagedApplicationsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Solutions/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("appliance CRUD builds resource paths and forwards JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(applianceBody)
        : call === 2
          ? json({ ...applianceBody, tags: { env: "test" } })
          : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateAppliance(SUBSCRIPTION, GROUP, APPLIANCE, applianceBody);
    expect(created).toEqual(applianceBody);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(applianceBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APPLIANCE_ID);

    const patched = await client.updateAppliance(SUBSCRIPTION, GROUP, APPLIANCE, { tags: { env: "test" } });
    expect(patched.tags).toEqual({ env: "test" });
    expect(calls[1]?.method).toBe("PATCH");

    await expect(client.deleteAppliance(SUBSCRIPTION, GROUP, APPLIANCE)).resolves.toBe(204);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("appliance definition list, get and create use the definition collection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [definitionBody] }) : json(definitionBody)
    );
    const client = new ManagedApplicationsClient({ fetch });
    const listed = await client.listApplianceDefinitions(SUBSCRIPTION, GROUP);
    expect(listed.value).toEqual([definitionBody]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Solutions/applianceDefinitions`
    );

    const fetched = await client.getApplianceDefinition(SUBSCRIPTION, GROUP, "myApplianceDef");
    expect(fetched).toEqual(definitionBody);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(DEFINITION_ID);

    await client.createOrUpdateApplianceDefinition(SUBSCRIPTION, GROUP, "myApplianceDef", definitionBody);
    expect(calls[2]?.method).toBe("PUT");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(definitionBody);
  });

  test("by-id operations keep the fully qualified resource id as a multi-segment path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(applianceBody)
    );
    const client = new ManagedApplicationsClient({ fetch });
    const fetched = await client.getApplianceById(APPLIANCE_ID);
    expect(fetched).toEqual(applianceBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(APPLIANCE_ID);

    await client.updateApplianceById(APPLIANCE_ID, { tags: { a: "b" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(APPLIANCE_ID);

    await client.createOrUpdateApplianceById(APPLIANCE_ID, applianceBody);
    expect(calls[2]?.method).toBe("PUT");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(APPLIANCE_ID);

    await expect(client.deleteApplianceById(APPLIANCE_ID)).resolves.toBe(204);
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ManagedApplicationsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAppliancesBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const failing = new ManagedApplicationsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAppliancesBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF header injection and cross-origin base URLs", async () => {
    const traversal = new ManagedApplicationsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getApplianceById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(() => traversal.buildUrl("/providers", {})).not.toThrow();

    const malformed = new ManagedApplicationsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    const injected = new ManagedApplicationsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new ManagedApplicationsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ManagedApplicationsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("appliance_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Forbidden" }, 403));
    const server = createMcpServer(new ManagedApplicationsClient({ fetch }));
    const invalid = await server.callTool("appliance_definitions_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applianceDefinitionName: "ab",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("appliance_definitions_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applianceDefinitionName: "myApplianceDef",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("appliances_create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(applianceBody));
    const server = createMcpServer(new ManagedApplicationsClient({ fetch }));
    const result = await server.callTool("appliances_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      applianceName: APPLIANCE,
      body: applianceBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(applianceBody);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
