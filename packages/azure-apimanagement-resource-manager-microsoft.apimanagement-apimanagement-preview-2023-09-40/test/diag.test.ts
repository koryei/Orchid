import { afterEach, describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type PrivateEndpointConnectionListResult,
  type PrivateLinkResource,
} from "../src/client";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

const running: { stop(): void }[] = [];

afterEach(() => {
  while (running.length > 0) {
    running.pop()?.stop();
  }
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SERVICE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const SERVICE_PATH = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const CONNECTION_LIST: PrivateEndpointConnectionListResult = {
  value: [{ id: "/subscriptions/sub-1/privateEndpointConnections/conn-1", name: "conn-1" }],
  nextLink: "https://example.test/next",
};

const LINK_RESOURCE: PrivateLinkResource = {
  id: "/subscriptions/sub-1/privateLinkResources/link-1",
  name: "link-1",
  properties: { groupId: "Gateway" },
};

describe("OrchidClient edge cases", () => {
  test("defaults to the management.azure.com server and the preview api-version", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" }, {
      "api-version": "2023-09-01-preview",
    });
    expect(client.baseUrl).toBe("https://management.azure.com");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/s/x");
    expect(url.searchParams.get("api-version")).toBe("2023-09-01-preview");
  });

  test("merges default headers with per-request headers", async () => {
    const calls: Recorded[] = [];
    const server = Bun.serve({
      port: 0,
      fetch(request) {
        calls.push({ url: new URL(request.url), method: request.method, headers: new Headers(request.headers) });
        return json(CONNECTION_LIST);
      },
    });
    running.push({ stop: () => server.stop(true) });
    const client = new OrchidClient({
      baseUrl: `http://127.0.0.1:${server.port}`,
      headers: { "x-ms-client-request-id": "req-1" },
    });
    await client.privateEndpointConnectionsListByService(SERVICE);
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("req-1");
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections`);
  });

  test("handles concurrent requests with a refreshing token", async () => {
    let issued = 0;
    const server = Bun.serve({
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        const name = url.pathname.split("/").pop() ?? "";
        return json({ id: name, name, properties: { groupId: "Gateway" } });
      },
    });
    running.push({ stop: () => server.stop(true) });
    const client = new OrchidClient({
      baseUrl: `http://127.0.0.1:${server.port}`,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    const results = await Promise.all([
      client.privateLinkResourcesGet({ ...SERVICE, privateLinkSubResourceName: "a" }),
      client.privateLinkResourcesGet({ ...SERVICE, privateLinkSubResourceName: "b" }),
      client.privateLinkResourcesGet({ ...SERVICE, privateLinkSubResourceName: "c" }),
    ]);
    expect(results.map((entry) => entry.name)).toEqual(["a", "b", "c"]);
    expect(issued).toBe(3);
  });

  test("times out a slow response", async () => {
    const server = Bun.serve({
      port: 0,
      async fetch() {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return json(LINK_RESOURCE);
      },
    });
    running.push({ stop: () => server.stop(true) });
    const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${server.port}`, timeoutMs: 20, maxRetries: 0 });
    await expect(client.privateLinkResourcesGet({ ...SERVICE, privateLinkSubResourceName: "link-1" })).rejects
      .toBeDefined();
  });

  test("returns the raw text body for a non-JSON error response", async () => {
    const server = Bun.serve({
      port: 0,
      fetch() {
        return new Response("upstream failure", { status: 500, headers: { "Content-Type": "text/plain" } });
      },
    });
    running.push({ stop: () => server.stop(true) });
    const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 0 });
    const error = await client.privateEndpointConnectionsListByService(SERVICE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 500");
      expect((error as { body?: unknown }).body).toBe("upstream failure");
    }
  });

  test("rejects unsafe names and keeps the origin pinned", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\\b" })
    ).toThrow("Unsafe path parameter");
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "s" }, {
      filter: "a b",
      empty: "",
      missing: undefined,
    });
    expect(url.searchParams.get("filter")).toBe("a b");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });
});

import {
  MCP_SERVER as INDEXED_SERVER,
  MCP_TOOLS as INDEXED_TOOLS,
  OrchidClient as IndexedClient,
  SDK_ENDPOINTS as INDEXED_ENDPOINTS,
  createClient as indexedCreateClient,
} from "../src/index";

describe("public entry point", () => {
  test("re-exports the SDK and MCP surface", () => {
    expect(INDEXED_ENDPOINTS).toHaveLength(6);
    expect(INDEXED_TOOLS).toHaveLength(6);
    expect(INDEXED_SERVER.tools).toHaveLength(6);
    expect(indexedCreateClient()).toBeInstanceOf(IndexedClient);
    expect(new IndexedClient().baseUrl).toBe("https://management.azure.com");
  });

  test("MCP schemas reject missing required fields and accept valid input", () => {
    const connectionTool = INDEXED_TOOLS.find(
      (tool) => tool.name === "private_endpoint_connections_get_by_name"
    );
    if (!connectionTool) {
      throw new Error("connection tool missing");
    }
    expect(connectionTool.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(
      connectionTool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serviceName: "apim",
        privateEndpointConnectionName: "conn",
      }).success
    ).toBe(true);
  });
});
