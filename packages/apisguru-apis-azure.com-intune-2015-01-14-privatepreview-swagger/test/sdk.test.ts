import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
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

const HOST = "manage.microsoft.com";

describe("SDK endpoint manifest", () => {
  test("covers all 33 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/providers/Microsoft.Intune/locations")).toBe(true);
    }
    expect(keys).toContain(
      "POST /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}/wipe"
    );
    expect(keys).toContain("PATCH /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}");
  });
});

describe("OrchidClient", () => {
  test("getLocations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/providers/Microsoft.Intune/locations", name: "locations" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.getLocations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Intune/locations");
    expect(url.searchParams.get("api-version")).toBe("2015-01-14-privatepreview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("androidGetMAMPolicies forwards $filter, $top and $select", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.androidGetMAMPolicies(HOST, { filter: "platform eq 'android'", top: 5, select: "friendlyName" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/providers/Microsoft.Intune/locations/${HOST}/androidPolicies`);
    expect(url.searchParams.get("$filter")).toBe("platform eq 'android'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("friendlyName");
  });

  test("iosCreateOrUpdateMAMPolicy PUTs the JSON body", async () => {
    const body = { properties: { touchId: "enable", fileEncryptionLevel: "deviceLocked" } };
    const { fetch, calls } = mockFetch(() => json({ id: "policy1", name: "p1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.iosCreateOrUpdateMAMPolicy(HOST, "p1", body);
    expect(result.name).toBe("p1");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/providers/Microsoft.Intune/locations/${HOST}/iosPolicies/p1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("androidAddAppForMAMPolicy targets the app path and accepts 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.androidAddAppForMAMPolicy(HOST, "p1", "app1", { properties: { url: "https://arm/app1" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Intune/locations/${HOST}/androidPolicies/p1/apps/app1`
    );
  });

  test("wipeMAMUserDevice POSTs and decodes the operation result", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { value: "wiped" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.wipeMAMUserDevice(HOST, "user1", "device1");
    expect(result.properties?.value).toBe("wiped");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Intune/locations/${HOST}/users/user1/devices/device1/wipe`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApps(HOST)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "retry" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMAMStatuses(HOST).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "retry" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getLocationByHostName()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getLocations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path parameters and header injection", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Intune/locations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getApps("../admin")).toThrow("Unsafe path parameter");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.getLocations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("android_get_mam_policy_by_name handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "p1", properties: { friendlyName: "Policy 1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "android_get_mam_policy_by_name");
    if (!tool) {
      throw new Error("android_get_mam_policy_by_name tool missing");
    }
    const result = await tool.handler({ hostName: HOST, policyName: "p1", select: "friendlyName" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "p1", properties: { friendlyName: "Policy 1" } }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/providers/Microsoft.Intune/locations/${HOST}/androidPolicies/p1`);
    expect(url.searchParams.get("$select")).toBe("friendlyName");
  });

  test("intune_wipe_user_device handler returns ok for empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("intune_wipe_user_device", {
      hostName: HOST,
      userName: "user1",
      deviceName: "device1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("POST");
  });

  test("ios_create_or_update_mam_policy validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "invalid" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ios_create_or_update_mam_policy", { hostName: HOST });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("ios_create_or_update_mam_policy", {
      hostName: HOST,
      policyName: "p1",
      body: { properties: { touchId: "disable" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("2015-01-14-privatepreview");
  });
});
