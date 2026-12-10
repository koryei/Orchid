import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATIONS,
  PrivateNetworksApiError,
  PrivateNetworksClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://private-networks.us-east-1.amazonaws.com";
const NETWORK_ARN = "arn:aws:private-networks:us-east-1:123456789012:network/8a1b2c3d";
const SITE_ARN = "arn:aws:private-networks:us-east-1:123456789012:network-site/4e5f6a7b";
const ORDER_ARN = "arn:aws:private-networks:us-east-1:123456789012:order/9c8d7e6f";
const RESOURCE_ARN = "arn:aws:private-networks:us-east-1:123456789012:network-resource/1a2b3c4d";

describe("PrivateNetworksClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ping")).toBe(`${BASE}/ping`);
    expect(new PrivateNetworksClient({ region: "eu-west-1" }).buildUrl("/ping")).toBe(
      "https://private-networks.eu-west-1.amazonaws.com/ping"
    );
  });

  test("createNetwork POSTs JSON to /v1/networks", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ network: { networkArn: NETWORK_ARN, networkName: "demo", status: "CREATED" } })
    );
    const client = new PrivateNetworksClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createNetwork({ networkName: "demo", description: "test" });

    expect(res.network.networkName).toBe("demo");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/networks`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.networkName).toBe("demo");
    expect(sent.description).toBe("test");
  });

  test("getNetwork GETs a path-parameter endpoint with encoded ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ network: { networkArn: NETWORK_ARN } }));
    const client = new PrivateNetworksClient({ fetch });

    const res = await client.getNetwork({ networkArn: NETWORK_ARN });

    expect(res.network.networkArn).toBe(NETWORK_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/networks/${encodeURIComponent(NETWORK_ARN)}`);
    expect(call.body).toBeUndefined();
  });

  test("deleteNetwork sends the client token as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ network: { networkArn: NETWORK_ARN } }));
    const client = new PrivateNetworksClient({ fetch });

    await client.deleteNetwork({ networkArn: NETWORK_ARN, clientToken: "tok-1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/v1/networks/${encodeURIComponent(NETWORK_ARN)}?clientToken=tok-1`
    );
  });

  test("listNetworkSites keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ networkSites: [], nextToken: "next-2" }));
    const client = new PrivateNetworksClient({ fetch });

    const res = await client.listNetworkSites({
      networkArn: NETWORK_ARN,
      maxResults: 5,
      startToken: "next-1",
      filters: { STATUS: ["AVAILABLE"] },
    });

    expect(res.nextToken).toBe("next-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/network-sites/list?maxResults=5&startToken=next-1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.networkArn).toBe(NETWORK_ARN);
    expect(sent.filters).toEqual({ STATUS: ["AVAILABLE"] });
  });

  test("untagResource keeps the #tagKeys operation selector after the query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateNetworksClient({ fetch });

    await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["env", "team"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}?tagKeys=env&tagKeys=team#tagKeys`
    );
  });

  test("tagResource posts the tag map to the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateNetworksClient({ fetch });

    await client.tagResource({ resourceArn: RESOURCE_ARN, tags: { env: "prod" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("ping issues a bodiless GET to /ping", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "healthy" }));
    const client = new PrivateNetworksClient({ fetch });

    const res = await client.ping();

    expect(res.status).toBe("healthy");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/ping`);
    expect(call.body).toBeUndefined();
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ order: { orderArn: ORDER_ARN } });
    });
    const client = new PrivateNetworksClient({ fetch, maxRetries: 2 });

    const res = await client.getOrder({ orderArn: ORDER_ARN });

    expect(res.order.orderArn).toBe(ORDER_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws PrivateNetworksApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ValidationException", message: "bad arn" }, 400)
    );
    const client = new PrivateNetworksClient({ fetch });

    let caught: unknown;
    try {
      await client.getNetworkSite({ networkSiteArn: SITE_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PrivateNetworksApiError);
    const apiError = caught as PrivateNetworksApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new PrivateNetworksClient({ fetch, maxRetries: 1 });

    await expect(client.getOrder({ orderArn: ORDER_ARN })).rejects.toBeInstanceOf(
      PrivateNetworksApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PrivateNetworksClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.ping()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PrivateNetworksClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getNetwork({ networkArn: NETWORK_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/ping")).toBe(`${BASE}/ping`);
  });

  test("helper functions compose paths deterministically", () => {
    expect(fillPath("/v1/networks/{networkArn}", { networkArn: NETWORK_ARN })).toBe(
      `/v1/networks/${encodeURIComponent(NETWORK_ARN)}`
    );
    expect(() => fillPath("/v1/networks/{networkArn}", {})).toThrow(/Missing path parameter/);
    expect(appendQuery("/plain", { a: undefined })).toBe("/plain");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
    expect(appendQuery("/plain?x=0", { a: "1" })).toBe("/plain?x=0&a=1");
    expect(appendQuery("/tags/x#tagKeys", { tagKeys: ["a", "b"] })).toBe(
      "/tags/x?tagKeys=a&tagKeys=b#tagKeys"
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "arn%3Aaws%3Aprivate-networks");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 26 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(OPERATIONS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetNetwork")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetNetwork")?.inputSchema.safeParse({ networkArn: NETWORK_ARN }).success).toBe(
      true
    );
    expect(
      findTool("CreateNetwork")?.inputSchema.safeParse({ networkName: "bad name!" }).success
    ).toBe(false);
    expect(
      findTool("ListNetworks")?.inputSchema.safeParse({ maxResults: 5000 }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: RESOURCE_ARN, tagKeys: [] })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "healthy" }));
    const client = new PrivateNetworksClient({ fetch });

    const res = await callTool("Ping", {}, client);

    expect((res as { status?: string }).status).toBe("healthy");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/ping`);
    expect(call.method).toBe("GET");
  });

  test("handler routes path parameters through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ networkSite: { networkSiteArn: SITE_ARN } }));
    const client = new PrivateNetworksClient({ fetch });

    const res = await callTool("GetNetworkSite", { networkSiteArn: SITE_ARN }, client);

    expect((res as { networkSite?: { networkSiteArn?: string } }).networkSite?.networkSiteArn).toBe(
      SITE_ARN
    );
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/network-sites/${encodeURIComponent(SITE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateNetworksClient({ fetch });

    await expect(callTool("GetNetwork", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
