import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SPEC_ENDPOINTS = [
  "GET /v1/{customer}/apps:countChromeAppRequests",
  "GET /v1/{customer}/reports:countChromeBrowsersNeedingAttention",
  "GET /v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate",
  "GET /v1/{customer}/reports:countChromeDevicesThatNeedAttention",
  "GET /v1/{customer}/reports:countChromeHardwareFleetDevices",
  "GET /v1/{customer}/reports:countChromeVersions",
  "GET /v1/{customer}/reports:countInstalledApps",
  "GET /v1/{customer}/reports:countPrintJobsByPrinter",
  "GET /v1/{customer}/reports:countPrintJobsByUser",
  "GET /v1/{customer}/reports:enumeratePrintJobs",
  "GET /v1/{customer}/reports:findInstalledAppDevices",
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "GET /v1/{parent}/telemetry/devices",
  "GET /v1/{parent}/telemetry/events",
  "GET /v1/{parent}/telemetry/notificationConfigs",
  "POST /v1/{parent}/telemetry/notificationConfigs",
  "GET /v1/{parent}/telemetry/users",
];

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...keys].sort()).toEqual([...SPEC_ENDPOINTS].sort());
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers the same operations with strict schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...keys].sort()).toEqual([...SPEC_ENDPOINTS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
    }
  });
});

describe("OrchidClient", () => {
  test("telemetryDevicesList targets /v1/{parent}/telemetry/devices with query params", async () => {
    const payload = { devices: [{ deviceId: "abc", serialNumber: "SN-1" }], nextPageToken: "n1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "tok-1", apiKey: "key-1" });
    const result = await client.telemetryDevicesList("customers/my_customer", {
      readMask: "deviceId",
      pageSize: 25,
      filter: 'org_unit_id = "123"',
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://chromemanagement.googleapis.com");
    expect(url.pathname).toBe("/v1/customers/my_customer/telemetry/devices");
    expect(url.searchParams.get("readMask")).toBe("deviceId");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe('org_unit_id = "123"');
    expect(url.searchParams.get("access_token")).toBe("tok-1");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("notificationConfigsCreate POSTs a JSON body and sets Content-Type", async () => {
    const created = { name: "customers/1/telemetry/notificationConfigs/7" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch });
    const body = {
      googleCloudPubsubTopic: "projects/p/topics/t",
      filter: {
        deviceOrgUnitId: "ou-1",
        telemetryEventNotificationFilter: { eventTypes: ["USB_ADDED"] },
      },
    };
    const result = await client.notificationConfigsCreate("customers/1", body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/customers/1/telemetry/notificationConfigs");
  });

  test("telemetryUsersGet encodes the resource name and forwards readMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "customers/1/telemetry/users/9" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.telemetryUsersGet("customers/1/telemetry/users/9", { readMask: "userId" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/v1/customers/1/telemetry/users/9");
    expect(url.searchParams.get("readMask")).toBe("userId");
  });

  test("reportsFindInstalledAppDevices forwards app filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ devices: [], totalSize: 0 }));
    const client = new OrchidClient({ fetch });
    await client.reportsFindInstalledAppDevices("my_customer", {
      appId: "gmbmikajjgmnabiglmofipeabaddhgne",
      appType: "EXTENSION",
      orderBy: "machine",
      pageSize: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/my_customer/reports:findInstalledAppDevices");
    expect(url.searchParams.get("appId")).toBe("gmbmikajjgmnabiglmofipeabaddhgne");
    expect(url.searchParams.get("appType")).toBe("EXTENSION");
    expect(url.searchParams.get("orderBy")).toBe("machine");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("notificationConfigsDelete issues a DELETE on /v1/{name}", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.notificationConfigsDelete("customers/1/telemetry/notificationConfigs/7");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/customers/1/telemetry/notificationConfigs/7");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.telemetryUsersList("customers/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.notificationConfigsList("customers/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.reportsCountChromeVersions("my_customer")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.telemetryEventsList("customers/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.telemetryUsersList("customers/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const ok = new OrchidClient({ fetch });
    await expect(ok.telemetryUsersGet("")).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.telemetryUsersList("customers/1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("telemetry_devices_list handler executes the SDK call", async () => {
    const payload = { devices: [{ deviceId: "d1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "telemetry_devices_list");
    if (!tool) {
      throw new Error("telemetry_devices_list tool missing");
    }
    const result = await tool.handler({ parent: "customers/1", readMask: "deviceId" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("readMask")).toBe("deviceId");
  });

  test("telemetry_notification_configs_create validates its body schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "customers/1/telemetry/notificationConfigs/2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("telemetry_notification_configs_create", {
      parent: "customers/1",
      body: { filter: { telemetryEventNotificationFilter: { eventTypes: [] } } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const ok = await server.callTool("telemetry_notification_configs_create", {
      parent: "customers/1",
      body: { googleCloudPubsubTopic: "projects/p/topics/t" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers report HTTP failures as tool errors with status prefixes", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("reports_count_chrome_versions", { customer: "my_customer" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("telemetry_devices_list", { parent: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
