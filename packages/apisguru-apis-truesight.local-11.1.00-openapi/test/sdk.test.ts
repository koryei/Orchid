import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GroupSummary,
  type ResultPage,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("GET /hardware/devices");
    expect(keys).toContain("POST /hardware/actions/{deviceId}/collect-now");
    expect(keys).toContain("PUT /hardware/groups/{groupId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDevices hits /hardware/devices with pagination and parent filters", async () => {
    const page: ResultPage = { items: [{ id: 42 }], total: 1, restrictedRights: false };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = createClient({ fetch, baseUrl: "https://tsps.example:8043/tsws/10.0/api" });
    const result = await client.getDevices({ page: "1", limit: 10, direction: "desc", sort: "name", groupId: "7" });
    expect(result).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://tsps.example:8043");
    expect(url.pathname).toBe("/tsws/10.0/api/hardware/devices");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("direction")).toBe("desc");
    expect(url.searchParams.get("groupId")).toBe("7");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDevice substitutes and encodes the deviceId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, name: "server-42" }));
    const client = new OrchidClient({ fetch });
    const device = await client.getDevice(42);
    expect(device.name).toBe("server-42");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/hardware/devices/42");
  });

  test("getOneService encodes an exotic service ID", async () => {
    const serviceId = "2+mc.pncell_dev/tsim internal";
    const { fetch, calls } = mockFetch(() => json({ id: serviceId }));
    const client = new OrchidClient({ fetch, baseUrl: "http://truesight.local/tsws/10.0/api/" });
    await client.getOneService(serviceId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tsws/10.0/api/hardware/services/${encodeURIComponent(serviceId)}`);
  });

  test("collectNow posts the monitorClass query parameter without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ pslOutput: "!!!SUCCESS!!!" }));
    const client = new OrchidClient({ fetch });
    const result = await client.collectNow(42, { monitorClass: "MS_HW_FAN" });
    expect(result.pslOutput).toBe("!!!SUCCESS!!!");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/hardware/actions/42/collect-now");
    expect(url.searchParams.get("monitorClass")).toBe("MS_HW_FAN");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("remove and reset forward both monitor parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ pslOutput: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.remove(42, { monitorClass: "MS_HW_MAIN", monitorSid: "10025150" });
    await client.reset(42, { monitorClass: "MS_HW_MAIN", monitorSid: "10025150" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/hardware/actions/42/remove");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/hardware/actions/42/reset-error-count");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("monitorSid")).toBe("10025150");
  });

  test("reinitialize sends the JSON payload with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ pslOutput: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.reinitialize(42, { resetThresholds: 1, resetDebugMode: 0 });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ resetThresholds: 1, resetDebugMode: 0 });
  });

  test("updateEnergyCost issues a PUT with the group configuration", async () => {
    const summary: GroupSummary = { id: "global", energyCost: 0.3 };
    const { fetch, calls } = mockFetch(() => json(summary));
    const client = new OrchidClient({ fetch });
    const result = await client.updateEnergyCost("global", { energyCost: 0.3 });
    expect(result).toEqual(summary);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/hardware/groups/global");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ energyCost: 0.3 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ total: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGroups()).resolves.toEqual({ total: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getServices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOneGroup("0")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDevicesSummary()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getApplications({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/hardware/devices")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.getGroups()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_device handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, name: "server-42" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_device");
    if (!tool) {
      throw new Error("get_device tool missing");
    }
    const result = await tool.handler({ deviceId: 42 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":42,"name":"server-42"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/hardware/devices/42");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_devices", { searchTerms: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_devices", { searchTerms: "EMC Unity" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update_energy_cost forwards the nested body payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "0", energyCost: 0.4 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_energy_cost", { groupId: "0", body: { energyCost: 0.4 } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ energyCost: 0.4 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
