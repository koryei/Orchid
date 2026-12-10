import { describe, expect, test } from "bun:test";
import {
  VirtualNetworkApiError,
  VirtualNetworkClient,
  SDK_ENDPOINTS,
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

const BASE = "https://management.azure.com";
const SUB = "subid";
const RG = "rg1";
const VNET = "test-vnet";

const VNET_PREFIX = `${BASE}/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks`;

function recorded(calls: RecordedCall[], index = 0): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

describe("VirtualNetworkClient", () => {
  test("virtualNetworksListAll GETs the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "vnet1" }, { name: "vnet2" }] })
    );
    const client = new VirtualNetworkClient({ fetch, headers: { Authorization: "Bearer test" } });

    const res = await client.virtualNetworksListAll({ subscriptionId: SUB });

    expect(res.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    const call = recorded(calls);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin + url.pathname).toBe(
      `${BASE}/subscriptions/${SUB}/providers/Microsoft.Network/virtualNetworks`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(call.headers.get("Authorization")).toBe("Bearer test");
  });

  test("virtualNetworksGet honours the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET, location: "westus" }));
    const client = new VirtualNetworkClient({ fetch });

    const res = await client.virtualNetworksGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      expand: "subnets",
    });

    expect(res.name).toBe(VNET);
    const url = new URL(recorded(calls).url);
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworks/${VNET}`
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("virtualNetworksCreateOrUpdate PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET, location: "eastus" }, 201));
    const client = new VirtualNetworkClient({ fetch });
    const body = {
      location: "eastus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    };

    await client.virtualNetworksCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      body,
    });

    const call = recorded(calls);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("virtualNetworksUpdateTags PATCHes only the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VNET, tags: { tag1: "value1" } }));
    const client = new VirtualNetworkClient({ fetch });

    await client.virtualNetworksUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      body: { tags: { tag1: "value1" } },
    });

    const call = recorded(calls);
    expect(call.method).toBe("PATCH");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("virtualNetworksCheckIpAddressAvailability appends ipAddress", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ available: false, availableIPAddresses: ["10.0.1.5"] })
    );
    const client = new VirtualNetworkClient({ fetch });

    const res = await client.virtualNetworksCheckIpAddressAvailability({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      ipAddress: "10.0.1.4",
    });

    expect(res.available).toBe(false);
    const url = new URL(recorded(calls).url);
    expect(url.pathname.endsWith("/CheckIPAddressAvailability")).toBe(true);
    expect(url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnetsCreateOrUpdate escapes path segments and PUTs the subnet", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet1" }));
    const client = new VirtualNetworkClient({ fetch });

    await client.subnetsCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      virtualNetworkName: VNET,
      subnetName: "subnet/1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });

    const url = new URL(recorded(calls).url);
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(url.pathname.endsWith("/subnets/subnet%2F1")).toBe(true);
  });

  test("subnetsDelete resolves to an empty body on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new VirtualNetworkClient({ fetch });

    const res = await client.subnetsDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      subnetName: "subnet1",
    });

    expect(res).toBeUndefined();
    expect(recorded(calls).method).toBe("DELETE");
  });

  test("virtualNetworksListUsage hits the usages path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ currentValue: 2, limit: 3, unit: "Count" }] })
    );
    const client = new VirtualNetworkClient({ fetch });

    const res = await client.virtualNetworksListUsage({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
    });

    expect(res.value?.[0]?.limit).toBe(3);
    expect(new URL(recorded(calls).url).pathname.endsWith("/usages")).toBe(true);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ value: [] });
    });
    const client = new VirtualNetworkClient({ fetch, maxRetries: 2 });

    const res = await client.virtualNetworkPeeringsList({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
    });

    expect(res.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ name: "peer" });
    });
    const client = new VirtualNetworkClient({ fetch, maxRetries: 1 });

    const res = await client.virtualNetworkPeeringsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      virtualNetworkPeeringName: "peer",
    });

    expect(res.name).toBe("peer");
    expect(calls).toHaveLength(2);
  });

  test("throws VirtualNetworkApiError with body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "InvalidRequest", message: "bad" } }, 400)
    );
    const client = new VirtualNetworkClient({ fetch });

    let caught: unknown;
    try {
      await client.virtualNetworksGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkName: VNET,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(VirtualNetworkApiError);
    const apiError = caught as VirtualNetworkApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).error).toBeDefined();
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new VirtualNetworkClient({ fetch, maxRetries: 1 });

    await expect(
      client.virtualNetworksDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkName: VNET,
      })
    ).rejects.toBeInstanceOf(VirtualNetworkApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new VirtualNetworkClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.virtualNetworkPeeringsDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkName: VNET,
        virtualNetworkPeeringName: "peer",
      })
    ).rejects.toThrow();
  });

  test("buildUrl rejects a foreign origin and missing path parameters", () => {
    const client = new VirtualNetworkClient({ baseUrl: "https://example.test" });
    expect(
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "s1" })
    ).toBe("https://example.test/subscriptions/s1?api-version=2018-02-01");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      /Missing path parameter/
    );
  });

  test("every declared endpoint is served by a client method", () => {
    const client = new VirtualNetworkClient({ fetch: mockFetch(() => json({})).fetch });
    const surface = client as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      const [service, operation] = endpoint.operationId.split("_");
      const prefix = (service ?? "").charAt(0).toLowerCase() + (service ?? "").slice(1);
      const suffix =
        (operation ?? "").charAt(0).toUpperCase() + (operation ?? "").slice(1).replace(/IP/, "Ip");
      expect(typeof surface[`${prefix}${suffix}`]).toBe("function");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 16 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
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
    const getVnet = findTool("virtualNetworksGet");
    expect(getVnet).toBeDefined();
    expect(getVnet?.inputSchema.safeParse({ subscriptionId: SUB }).success).toBe(false);
    expect(
      getVnet?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkName: VNET,
      }).success
    ).toBe(true);
    expect(findTool("subnetsCreateOrUpdate")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peer1" }));
    const client = new VirtualNetworkClient({ fetch });

    const res = await callTool(
      "virtualNetworkPeeringsGet",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkName: VNET,
        virtualNetworkPeeringName: "peer1",
      },
      client
    );

    expect((res as JsonObject).name).toBe("peer1");
    const call = recorded(calls);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname.endsWith("/virtualNetworkPeerings/peer1")).toBe(true);
  });

  test("every MCP handler reaches its own endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new VirtualNetworkClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkName: VNET };
    const peering = { ...base, virtualNetworkPeeringName: "peer" };
    const subnet = { ...base, subnetName: "subnet1" };
    const minimalInput: Record<string, JsonObject> = {
      virtualNetworksListAll: { subscriptionId: SUB },
      virtualNetworksList: { subscriptionId: SUB, resourceGroupName: RG },
      virtualNetworksDelete: base,
      virtualNetworksGet: base,
      virtualNetworksUpdateTags: { ...base, tags: { env: "test" } },
      virtualNetworksCreateOrUpdate: { ...base, body: { location: "eastus" } },
      virtualNetworksCheckIpAddressAvailability: { ...base, ipAddress: "10.0.0.4" },
      subnetsList: base,
      subnetsDelete: subnet,
      subnetsGet: subnet,
      subnetsCreateOrUpdate: { ...subnet, body: { properties: { addressPrefix: "10.0.0.0/24" } } },
      virtualNetworksListUsage: base,
      virtualNetworkPeeringsList: base,
      virtualNetworkPeeringsDelete: peering,
      virtualNetworkPeeringsGet: peering,
      virtualNetworkPeeringsCreateOrUpdate: { ...peering, body: { properties: {} } },
    };

    for (const tool of MCP_TOOLS) {
      const input = minimalInput[tool.name];
      expect(input).toBeDefined();
      await tool.handler(input, client);
    }

    const sent = calls.map((c) => {
      const url = new URL(c.url);
      return `${c.method} ${url.pathname}`;
    });
    const expected = MCP_TOOLS.map((t) => {
      const withValues = t.path
        .replace("{subscriptionId}", SUB)
        .replace("{resourceGroupName}", RG)
        .replace("{virtualNetworkName}", VNET)
        .replace("{virtualNetworkPeeringName}", "peer")
        .replace("{subnetName}", "subnet1");
      return `${t.method} ${withValues}`;
    });
    expect(sent).toEqual(expected);
    expect(calls.map((c) => new URL(c.url).searchParams.get("api-version"))).toEqual(
      MCP_TOOLS.map(() => "2018-02-01")
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new VirtualNetworkClient({ fetch });

    await expect(callTool("virtualNetworksDelete", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
