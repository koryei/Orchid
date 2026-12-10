import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LiveEvent,
  type LiveEventListResult,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const account = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-media",
  accountName: "account01",
};

const liveEvent = { ...account, liveEventName: "event01" };
const liveOutput = { ...liveEvent, liveOutputName: "output01" };
const streamingEndpoint = { ...account, streamingEndpointName: "endpoint01" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/scale"
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(entry.path.startsWith("/subscriptions/")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("liveEventsList builds the ARM path with api-version and auth headers", async () => {
    const payload: LiveEventListResult = {
      value: [{ name: "event01", properties: { resourceState: "Stopped" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.liveEventsList(account);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-media/providers/Microsoft.Media/mediaservices/account01/liveEvents"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("liveEventsGet encodes path segments and honours an api-version override on lists", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "event 01" }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.liveEventsGet({ ...liveEvent, liveEventName: "event 01" });
    expect(result).toEqual({ name: "event 01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/liveEvents/event%2001")).toBe(true);
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");

    calls.length = 0;
    await client.liveOutputsList(liveEvent, { apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("liveEventsCreate sends the JSON body and autoStart query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "event01" }, 201));
    const client = new OrchidClient({ fetch });
    const body: LiveEvent = { properties: { description: "demo" } };
    await client.liveEventsCreate(liveEvent, body, { autoStart: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.searchParams.get("autoStart")).toBe("true");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "demo" } });
  });

  test("liveEventsStop posts the action body and liveOutputsDelete tolerates 202/204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("", { status: 202 }) : new Response("", { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.liveEventsStop(liveEvent, { removeOutputsOnStop: true });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ removeOutputsOnStop: true });
    await expect(client.liveOutputsDelete(liveOutput)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(
      new URL(calls[1]?.url ?? "").pathname.endsWith("/liveEvents/event01/liveOutputs/output01")
    ).toBe(true);
  });

  test("streamingEndpointsScale posts scale units and streamingEndpointsList parses pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/scale")
        ? new Response("", { status: 202 })
        : json({ "@odata.nextLink": "next", value: [{ name: "endpoint01" }] })
    );
    const client = new OrchidClient({ fetch });
    await client.streamingEndpointsScale(streamingEndpoint, { scaleUnit: 3 });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ scaleUnit: 3 });
    expect(calls[0]?.method).toBe("POST");
    const listed = await client.streamingEndpointsList(account);
    expect(listed["@odata.nextLink"]).toBe("next");
    expect(listed.value?.[0]?.name).toBe("endpoint01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.liveEventsList(account)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.streamingEndpointsGet(streamingEndpoint).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.liveOutputsGet(liveOutput)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.liveEventsList(account)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.liveEventsStart(liveEvent, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/liveEvents")).toThrow("Unsupported protocol");
    await expect(client.liveEventsGet({ ...liveEvent, liveEventName: "" })).rejects.toThrow(
      "Missing required path parameter: liveEventName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("live_events_list handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "event01" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "live_events_list");
    if (!tool) {
      throw new Error("live_events_list tool missing");
    }
    const result = await tool.handler(account);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "event01" }] }));
  });

  test("live_events_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("live_events_get", { ...liveEvent, liveEventName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("live_events_get", liveEvent);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("streaming_endpoints_scale forwards scale units and returns an empty payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("streaming_endpoints_scale", {
      ...streamingEndpoint,
      scale: { scaleUnit: 4 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ scaleUnit: 4 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
