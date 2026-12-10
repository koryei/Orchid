import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaStreamingClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LiveEvent,
  type StreamingEndpoint,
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

const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "mediaresources",
  accountName: "slitestmedia10",
};
const ACCOUNT_ROOT = `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/${SCOPE.resourceGroupName}/providers/Microsoft.Media/mediaservices/${SCOPE.accountName}`;
const ACCOUNT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}";
const LIVE_EVENT_NAME = "myLiveEvent1";
const LIVE_OUTPUT_NAME = "myLiveOutput1";
const ENDPOINT_NAME = "myStreamingEndpoint1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`GET ${ACCOUNT_TEMPLATE}/liveEvents`);
    expect(keys).toContain(`PUT ${ACCOUNT_TEMPLATE}/liveEvents/{liveEventName}`);
    expect(keys).toContain(`POST ${ACCOUNT_TEMPLATE}/liveEvents/{liveEventName}/stop`);
    expect(keys).toContain(`GET ${ACCOUNT_TEMPLATE}/liveEvents/{liveEventName}/liveOutputs`);
    expect(keys).toContain(
      `PUT ${ACCOUNT_TEMPLATE}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}`
    );
    expect(keys).toContain(
      `POST ${ACCOUNT_TEMPLATE}/streamingEndpoints/{streamingEndpointName}/scale`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediaStreamingClient", () => {
  test("listLiveEvents targets the management host with api-version and auth header", async () => {
    const payload = { value: [{ name: LIVE_EVENT_NAME }], "@odata.nextLink": "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MediaStreamingClient({ fetch, token: "secret-token" });
    const result = await client.listLiveEvents(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${ACCOUNT_ROOT}/liveEvents`);
    expect(url.searchParams.get("api-version")).toBe("2019-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createLiveEvent sends a JSON body plus autoStart query flag", async () => {
    const body: LiveEvent = {
      location: "West US",
      properties: { input: { streamingProtocol: "FragmentedMP4" } },
    };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = createClient({ fetch });
    const created = await client.createLiveEvent(SCOPE, LIVE_EVENT_NAME, body, true);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}`);
    expect(url.searchParams.get("autoStart")).toBe("true");
  });

  test("live output CRUD targets the nested live output path", async () => {
    const output = { name: LIVE_OUTPUT_NAME, properties: { assetName: "asset-1", archiveWindowLength: "PT30S" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 3) {
        return json({ value: [output] });
      }
      if (call === 4) {
        return new Response(null, { status: 204 });
      }
      return json(output);
    });
    const client = new MediaStreamingClient({ fetch });
    expect(await client.getLiveOutput(SCOPE, LIVE_EVENT_NAME, LIVE_OUTPUT_NAME)).toEqual(output);
    expect(await client.createLiveOutput(SCOPE, LIVE_EVENT_NAME, LIVE_OUTPUT_NAME, output)).toEqual(output);
    expect(await client.listLiveOutputs(SCOPE, LIVE_EVENT_NAME)).toEqual({ value: [output] });
    await expect(
      client.deleteLiveOutput(SCOPE, LIVE_EVENT_NAME, LIVE_OUTPUT_NAME)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}/liveOutputs/${LIVE_OUTPUT_NAME}`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}/liveOutputs`
    );
  });

  test("streaming endpoint lifecycle operations fire the documented verbs", async () => {
    const endpoint: StreamingEndpoint = { name: ENDPOINT_NAME, properties: { scaleUnits: 1 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 || call === 5 ? json(endpoint) : new Response(null, { status: 202 })
    );
    const client = new MediaStreamingClient({ fetch });
    expect(await client.getStreamingEndpoint(SCOPE, ENDPOINT_NAME)).toEqual(endpoint);
    await client.scaleStreamingEndpoint(SCOPE, ENDPOINT_NAME, { scaleUnit: 3 });
    await client.startStreamingEndpoint(SCOPE, ENDPOINT_NAME);
    await client.stopStreamingEndpoint(SCOPE, ENDPOINT_NAME);
    expect(await client.updateStreamingEndpoint(SCOPE, ENDPOINT_NAME, endpoint)).toEqual(endpoint);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST", "POST", "PATCH"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${ACCOUNT_ROOT}/streamingEndpoints/${ENDPOINT_NAME}/scale`
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ scaleUnit: 3 });
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `${ACCOUNT_ROOT}/streamingEndpoints/${ENDPOINT_NAME}/stop`
    );
  });

  test("live event action operations post to reset, start and stop", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new MediaStreamingClient({ fetch });
    await client.resetLiveEvent(SCOPE, LIVE_EVENT_NAME);
    await client.startLiveEvent(SCOPE, LIVE_EVENT_NAME);
    await client.stopLiveEvent(SCOPE, LIVE_EVENT_NAME, { removeOutputsOnStop: true });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}/reset`,
      `${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}/start`,
      `${ACCOUNT_ROOT}/liveEvents/${LIVE_EVENT_NAME}/stop`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ removeOutputsOnStop: true });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const events = { value: [{ name: LIVE_EVENT_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(events)
    );
    const client = new MediaStreamingClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLiveEvents(SCOPE)).resolves.toEqual(events);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { message: "down" } }, 503));
    const failing = new MediaStreamingClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listStreamingEndpoints(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MediaStreamingClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getLiveEvent(SCOPE, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new MediaStreamingClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listLiveEvents(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new MediaStreamingClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("liveevents_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: LIVE_EVENT_NAME }] }));
    const tools = createMcpTools(new MediaStreamingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "liveevents_list");
    if (!tool) {
      throw new Error("liveevents_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${LIVE_EVENT_NAME}"}]}`);
  });

  test("liveevents_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new MediaStreamingClient({ fetch }));
    const invalid = await server.callTool("liveevents_get", { ...SCOPE, liveEventName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("liveevents_get", { ...SCOPE, liveEventName: LIVE_EVENT_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("streamingendpoints_scale forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new MediaStreamingClient({ fetch }));
    const result = await server.callTool("streamingendpoints_scale", {
      ...SCOPE,
      streamingEndpointName: ENDPOINT_NAME,
      body: { scaleUnit: 4 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ scaleUnit: 4 });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
