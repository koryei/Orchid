import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  SDK_ENDPOINTS,
  StreamingClient,
  createClient,
  type FetchLike,
  type LiveEvent,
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

const BASE = "https://management.azure.com";
const SUB = "0a6ec948-5a62-437d-b9df-934dc7c1b722";
const RG = "mediaresources";
const ACCOUNT = "slitestmedia10";
const LIVE_EVENT = "myLiveEvent1";
const LIVE_OUTPUT = "myLiveOutput1";
const ENDPOINT = "myStreamingEndpoint1";

const account = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
const event = { ...account, liveEventName: LIVE_EVENT };
const output = { ...event, liveOutputName: LIVE_OUTPUT };
const endpoint = { ...account, streamingEndpointName: ENDPOINT };

const EVENT_PREFIX =
  `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices/${ACCOUNT}/liveEvents`;
const ENDPOINT_PREFIX =
  `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaservices/${ACCOUNT}/streamingEndpoints`;

const TEMPLATE_EVENT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents";
const TEMPLATE_ENDPOINT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_EVENT}`,
      `DELETE ${TEMPLATE_EVENT}/{liveEventName}`,
      `GET ${TEMPLATE_EVENT}/{liveEventName}`,
      `PATCH ${TEMPLATE_EVENT}/{liveEventName}`,
      `PUT ${TEMPLATE_EVENT}/{liveEventName}`,
      `GET ${TEMPLATE_EVENT}/{liveEventName}/liveOutputs`,
      `DELETE ${TEMPLATE_EVENT}/{liveEventName}/liveOutputs/{liveOutputName}`,
      `GET ${TEMPLATE_EVENT}/{liveEventName}/liveOutputs/{liveOutputName}`,
      `PUT ${TEMPLATE_EVENT}/{liveEventName}/liveOutputs/{liveOutputName}`,
      `POST ${TEMPLATE_EVENT}/{liveEventName}/reset`,
      `POST ${TEMPLATE_EVENT}/{liveEventName}/start`,
      `POST ${TEMPLATE_EVENT}/{liveEventName}/stop`,
      `GET ${TEMPLATE_ENDPOINT}`,
      `DELETE ${TEMPLATE_ENDPOINT}/{streamingEndpointName}`,
      `GET ${TEMPLATE_ENDPOINT}/{streamingEndpointName}`,
      `PATCH ${TEMPLATE_ENDPOINT}/{streamingEndpointName}`,
      `PUT ${TEMPLATE_ENDPOINT}/{streamingEndpointName}`,
      `POST ${TEMPLATE_ENDPOINT}/{streamingEndpointName}/scale`,
      `POST ${TEMPLATE_ENDPOINT}/{streamingEndpointName}/start`,
      `POST ${TEMPLATE_ENDPOINT}/{streamingEndpointName}/stop`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(20);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("StreamingClient", () => {
  test("listLiveEvents builds the ARM path with api-version and bearer auth", async () => {
    const payload = { value: [{ name: LIVE_EVENT, location: "West US" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new StreamingClient({ baseUrl: BASE, fetch, token: "secret-token" });
    await expect(client.listLiveEvents(account)).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(EVENT_PREFIX);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getLiveEvent and deleteLiveEvent address one live event", async () => {
    const payload: LiveEvent = {
      name: LIVE_EVENT,
      properties: { input: { streamingProtocol: "FragmentedMP4" }, resourceState: "Stopped" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(payload) : new Response(null, { status: 204 })
    );
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(client.getLiveEvent(event)).resolves.toEqual(payload);
    await expect(client.deleteLiveEvent(event)).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}`);
  });

  test("createLiveEvent sends JSON and forwards the autoStart query flag", async () => {
    const body: LiveEvent = {
      location: "West US",
      properties: { input: { streamingProtocol: "RTMP" } },
    };
    const { fetch, calls } = mockFetch(() => json({ name: LIVE_EVENT }));
    const client = new StreamingClient({ baseUrl: BASE, fetch });
    await client.createLiveEvent(event, body, { autoStart: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.searchParams.get("autoStart")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateLiveEvent patches and live event actions post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ baseUrl: BASE, fetch });
    const patch: LiveEvent = {
      properties: { input: { streamingProtocol: "FragmentedMP4" }, description: "updated" },
    };
    await client.updateLiveEvent(event, patch);
    await client.resetLiveEvent(event);
    await client.startLiveEvent(event);
    await client.stopLiveEvent(event, { removeOutputsOnStop: true });

    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "POST", "POST"]);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}`);
    expect(paths[1]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}/reset`);
    expect(paths[2]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}/start`);
    expect(paths[3]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}/stop`);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ removeOutputsOnStop: true });
  });

  test("live output operations list, read and create", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json({ name: LIVE_OUTPUT }) : json({ value: [] })
    );
    const client = createClient({ baseUrl: BASE, fetch });
    await client.listLiveOutputs(event);
    await client.getLiveOutput(output);
    await client.createLiveOutput(output, {
      properties: { archiveWindowLength: "PT30S", assetName: "asset-1" },
    });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}/liveOutputs`);
    expect(paths[1]).toBe(`${EVENT_PREFIX}/${LIVE_EVENT}/liveOutputs/${LIVE_OUTPUT}`);
    expect(calls[2]?.method).toBe("PUT");
    await client.deleteLiveOutput(output);
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("streaming endpoint operations cover list, get, scale, start and stop", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json({ value: [{ name: ENDPOINT }] }) : new Response(null, { status: 202 })
    );
    const client = createClient({ baseUrl: BASE, fetch });
    await client.listStreamingEndpoints(account);
    await client.getStreamingEndpoint(endpoint);
    await client.scaleStreamingEndpoint(endpoint, { scaleUnit: 3 });
    await client.startStreamingEndpoint(endpoint);
    await client.stopStreamingEndpoint(endpoint);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]).toBe(ENDPOINT_PREFIX);
    expect(paths[1]).toBe(`${ENDPOINT_PREFIX}/${ENDPOINT}`);
    expect(paths[2]).toBe(`${ENDPOINT_PREFIX}/${ENDPOINT}/scale`);
    expect(paths[3]).toBe(`${ENDPOINT_PREFIX}/${ENDPOINT}/start`);
    expect(paths[4]).toBe(`${ENDPOINT_PREFIX}/${ENDPOINT}/stop`);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ scaleUnit: 3 });
  });

  test("streaming endpoint create and update send bodies with autoStart", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENDPOINT }));
    const client = createClient({ baseUrl: BASE, fetch });
    await client.createStreamingEndpoint(endpoint, { location: "West US" }, { autoStart: false });
    await client.updateStreamingEndpoint(endpoint, { tags: { tag3: "value3" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("autoStart")).toBe("false");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag3: "value3" } });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new StreamingClient({ baseUrl: BASE, fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLiveEvents(account)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "503" } }, 503));
    const failing = new StreamingClient({ baseUrl: BASE, fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listStreamingEndpoints(account).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection, missing params and cross-origin base URLs", async () => {
    const client = new StreamingClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/liveEvents/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/liveEvents", { name: "a\r\nHost: evil" })).toThrow("Invalid CRLF sequence");
    expect(() => new StreamingClient({ baseUrl: "ftp://example.test" }).buildUrl("/liveEvents")).toThrow(
      "Unsupported protocol"
    );
    await expect(client.getLiveEvent({ ...event, liveEventName: "" })).rejects.toThrow(
      "Missing path parameter: liveEventName"
    );
    await expect(
      new StreamingClient({
        baseUrl: BASE,
        fetch: mockFetch(() => new Response(null, { status: 500 })).fetch,
        maxRetries: 0,
      }).listLiveEvents(account)
    ).rejects.toThrow("HTTP 500");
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

  test("live_events_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: LIVE_EVENT }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new StreamingClient({ baseUrl: BASE, fetch }));
    const tool = tools.find((entry) => entry.name === "live_events_list");
    if (!tool) {
      throw new Error("live_events_list tool missing");
    }
    const result = await tool.handler(account);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("live_events_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json("unauthorized", 401));
    const server = createMcpServer(new StreamingClient({ baseUrl: BASE, fetch }));
    const invalid = await server.callTool("live_events_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("live_events_get", event);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("live_events_stop forwards the body, streaming_endpoints_scale validates units", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new StreamingClient({ baseUrl: BASE, fetch }));
    const stopped = await server.callTool("live_events_stop", {
      ...event,
      body: { removeOutputsOnStop: true },
    });
    expect(stopped.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ removeOutputsOnStop: true });

    const badScale = await server.callTool("streaming_endpoints_scale", { ...endpoint, body: { scaleUnit: "x" } });
    expect(badScale.isError).toBe(true);

    const scaled = await server.callTool("streaming_endpoints_scale", { ...endpoint, body: { scaleUnit: 2 } });
    expect(scaled.isError).toBeUndefined();
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ scaleUnit: 2 });
  });

  test("unknown tools fail and listTools returns every tool", async () => {
    const server = createMcpServer(new StreamingClient({ baseUrl: BASE, fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
