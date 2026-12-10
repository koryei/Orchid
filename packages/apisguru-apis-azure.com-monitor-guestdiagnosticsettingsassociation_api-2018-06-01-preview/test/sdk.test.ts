import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "8498f01b-8064-4e37-856e-318f3c6c685f";
const RESOURCE_GROUP = "healthsystem";
const ASSOCIATION_NAME = "healthSystemMachineConfigAssociation";
const RESOURCE_URI = `subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/eastussojai`;
const ASSOCIATION_PATH = `/${RESOURCE_URI}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/${ASSOCIATION_NAME}`;
const SUBSCRIPTION_LIST_PATH = `/subscriptions/${SUB_ID}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`;
const RESOURCE_GROUP_LIST_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`;

const SETTINGS_NAME =
  "/subscriptions/187f412d-1758-44d9-b052-169e2564721d/resourceGroups/Default-Association-ResourceGroup/providers/microsoft.insights/guestDiagnosticSettings/vmSettingForSecurity";

const ASSOCIATION_RESOURCE = {
  id: ASSOCIATION_PATH,
  location: "Global",
  name: ASSOCIATION_NAME,
  type: "Microsoft.Insights/GuestDiagnosticSettingsAssociation",
  tags: { purpose: "test" },
  properties: { guestDiagnosticSettingsName: SETTINGS_NAME },
};

const ASSOCIATION_LIST = { value: [ASSOCIATION_RESOURCE] };

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const ASSOCIATION_PARAMS = { resourceUri: RESOURCE_URI, associationName: ASSOCIATION_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettingsAssociations`,
      `DELETE /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`,
      `GET /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`,
      `PATCH /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`,
      `PUT /{resourceUri}/providers/microsoft.insights/guestDiagnosticSettingsAssociation/{associationName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.list({ subscriptionId: SUB_ID });
    expect(result).toEqual(ASSOCIATION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_LIST_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_LIST));
    const client = createClient({ fetch });
    const result = await client.listByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_LIST_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("get normalizes the skip-encoded resourceUri into the association path", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.get(ASSOCIATION_PARAMS);
    expect(result.properties.guestDiagnosticSettingsName).toBe(SETTINGS_NAME);
    expect(calls[0]?.url.pathname).toBe(ASSOCIATION_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createOrUpdate sends the PUT body as JSON and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const body = { location: "Global", properties: { guestDiagnosticSettingsName: SETTINGS_NAME } };
    const created = await client.createOrUpdate(ASSOCIATION_PARAMS, body);
    expect(created.name).toBe(ASSOCIATION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("update uses PATCH and delete tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASSOCIATION_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.update(ASSOCIATION_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("Global");
    const deleted = await client.delete(ASSOCIATION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ASSOCIATION_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(ASSOCIATION_PARAMS)).resolves.toEqual(ASSOCIATION_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get(ASSOCIATION_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, CRLF injection and non-http base URLs", async () => {
    const client = new OrchidClient();
    await expect(
      client.get({ resourceUri: "subscriptions/../other", associationName: ASSOCIATION_NAME })
    ).rejects.toThrow("path traversal");
    await expect(
      client.get({ resourceUri: "subscriptions/one\r\nX-Injected: 1", associationName: ASSOCIATION_NAME })
    ).rejects.toThrow("CRLF");
    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("Missing required path parameter");
    await expect(client.get({ resourceUri: RESOURCE_URI, associationName: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list({ subscriptionId: SUB_ID }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("list tool executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "guest_diagnostics_settings_association_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSOCIATION_LIST));
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_LIST_PATH);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("guest_diagnostics_settings_association_get", {
      resourceUri: RESOURCE_URI,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(
      "guest_diagnostics_settings_association_get",
      ASSOCIATION_PARAMS
    );
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ASSOCIATION_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("guest_diagnostics_settings_association_create_or_update", {
      ...ASSOCIATION_PARAMS,
      body: { location: "Global", properties: { guestDiagnosticSettingsName: SETTINGS_NAME } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ASSOCIATION_NAME);
    const updated = await server.callTool("guest_diagnostics_settings_association_update", {
      ...ASSOCIATION_PARAMS,
      body: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool(
      "guest_diagnostics_settings_association_delete",
      ASSOCIATION_PARAMS
    );
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("list_by_resource_group tool dispatches to the resource-group endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSOCIATION_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(
      "guest_diagnostics_settings_association_list_by_resource_group",
      { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP }
    );
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_LIST_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
