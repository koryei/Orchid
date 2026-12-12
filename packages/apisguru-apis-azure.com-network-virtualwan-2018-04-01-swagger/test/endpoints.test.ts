import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { ENDPOINTS } from "../src/endpoints";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { camel, snake } from "../src/names";
import { sampleBody } from "./samples";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function recorder(handler: (url: URL, call: number) => Response = () => json({ value: [] })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Fill every `{placeholder}` of a path template with a distinct value. */
function pathParams(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = `${name}1`;
  }
  return params;
}

/** The generated method of a row, bound to its client. */
function methodOf(client: OrchidClient, operationId: string): (p: Record<string, unknown>) => Promise<unknown> {
  const table = client as unknown as Record<string, (p: Record<string, unknown>) => Promise<unknown>>;
  const fn = table[camel(operationId)];
  if (typeof fn !== "function") {
    throw new Error(`missing client method for ${operationId}`);
  }
  return fn.bind(client);
}

describe("endpoint table", () => {
  test("has one unique row per operation and matches SDK_ENDPOINTS", () => {
    expect(ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINTS.length);
    const rows = ENDPOINTS.map(([method, path]) => `${method} ${path}`);
    expect(new Set(rows).size).toBe(rows.length);
    const ids = ENDPOINTS.map(([, , operationId]) => operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`)).toEqual(
      ENDPOINTS.map(([method, path, operationId]) => `${method} ${path} ${operationId}`)
    );
  });

  test("names are derived consistently for camelCase and snake_case", () => {
    expect(camel("VirtualWANs_ListByResourceGroup")).toBe("virtualWansListByResourceGroup");
    expect(camel("VpnSitesConfiguration_Download")).toBe("vpnSitesConfigurationDownload");
    expect(snake("HubVirtualNetworkConnections_Get")).toBe("hub_virtual_network_connections_get");
    expect(snake("VirtualHANs_UpdateTags")).toBe("virtual_hans_update_tags");
  });
});

describe("generated client methods", () => {
  for (const [method, path, operationId] of ENDPOINTS) {
    test(`${operationId} dispatches ${method} ${path}`, async () => {
      const { fetch, calls } = recorder();
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      const params: Record<string, unknown> = pathParams(path);
      if (method !== "GET" && method !== "DELETE") {
        params.body = sampleBody(method);
      }
      await methodOf(client, operationId)(params);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(method);
      expect(calls[0]?.url.pathname).toBe(path.replace(/\{([^}]+)\}/g, (_m, key: string) => `${key}1`));
      expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
    });

    test(`${operationId} requires and encodes its path parameters`, async () => {
      const { fetch, calls } = recorder();
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      const params: Record<string, unknown> = pathParams(path);
      const first = path.match(/\{([^}]+)\}/)?.[1] ?? "";
      const missing: Record<string, unknown> = { ...params };
      delete missing[first];
      expect(() => methodOf(client, operationId)(missing)).toThrow("Missing required path parameter");
      await methodOf(client, operationId)({ ...params, [first]: "a/b c" });
      expect(calls[0]?.url.pathname).toContain("a%2Fb%20c");
    });
  }

  test("apiVersion parameter overrides the client default", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, apiVersion: "2018-04-01" });
    await client.vpnSitesGet({
      subscriptionId: "s",
      resourceGroupName: "g",
      vpnSiteName: "v",
      apiVersion: "2020-01-01",
    });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("response handling", () => {
  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = recorder(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.virtualHubsDelete({ subscriptionId: "s", resourceGroupName: "g", virtualHubName: "h" })
    ).resolves.toBe(undefined);
  });

  test("a 202 on delete resolves to undefined and keeps the recorded method", async () => {
    const { fetch, calls } = recorder(() => new Response(null, { status: 202, headers: { Location: "/poll" } }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.virtualHubsDelete({ subscriptionId: "s", resourceGroupName: "g", virtualHubName: "h" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("a non-JSON error body is surfaced verbatim on the ApiError", async () => {
    const { fetch } = recorder(() => new Response("gateway timeout", { status: 504, statusText: "Gateway Timeout" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.vpnGatewaysList({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toBe("gateway timeout");
      expect(error.message).toContain("HTTP 504");
    }
  });

  test("a JSON array body is returned unchanged", async () => {
    const { fetch } = recorder(() => json([{ name: "a" }, { name: "b" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.vpnConnectionsListByVpnGateway({
      subscriptionId: "s",
      resourceGroupName: "g",
      gatewayName: "gw",
    });
    expect(Array.isArray(result)).toBe(true);
  });

  test("Retry-After seconds are honoured", async () => {
    const { fetch, calls } = recorder((_url, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await expect(client.vpnSitesList({ subscriptionId: "s" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("a per-attempt timeout aborts a hanging request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: "s" })).rejects.toThrow("aborted by timeout");
  });

  test("an oversized body is refused before fetch", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 32; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    await expect(
      client.virtualHubsCreateOrUpdate({
        subscriptionId: "s",
        resourceGroupName: "g",
        virtualHubName: "h",
        body: deep,
      })
    ).rejects.toThrow("Payload nesting is too deep");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP catalogue", () => {
  test("tool names are unique snake_case versions of the operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(snake(tool.operationId));
      expect(tool.name).toMatch(/^[a-z0-9]+(?:_[a-z0-9]+)*$/);
    }
  });

  for (const tool of MCP_TOOLS) {
    test(`${tool.name} schema accepts valid input and rejects hostile input`, () => {
      const base: Record<string, unknown> = pathParams(tool.path);
      const valid =
        tool.method === "GET" || tool.method === "DELETE" ? base : { ...base, body: sampleBody(tool.method) };
      expect(tool.inputSchema.safeParse(valid).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...valid, unexpected: true }).success).toBe(false);
      const first = tool.path.match(/\{([^}]+)\}/)?.[1] ?? "";
      const missing: Record<string, unknown> = { ...valid };
      delete missing[first];
      expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...valid, [first]: "../escape" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...valid, [first]: "x".repeat(300) }).success).toBe(false);
    });
  }

  test("body-carrying tools reject a missing or unexpected body", () => {
    const download = MCP_TOOLS.find((tool) => tool.operationId === "VpnSitesConfiguration_Download");
    if (!download) {
      throw new Error("download tool missing");
    }
    const base = pathParams(download.path);
    expect(download.inputSchema.safeParse(base).success).toBe(false);
    expect(download.inputSchema.safeParse({ ...base, body: { outputBlobSasUrl: "https://blob.example/x" } }).success).toBe(
      true
    );
    expect(download.inputSchema.safeParse({ ...base, body: { outputBlobSasUrl: 42 } }).success).toBe(false);
    expect(download.inputSchema.safeParse({ ...base, body: { unexpected: true } }).success).toBe(false);
  });

  test("the download tool posts the body to the vpnConfiguration route", async () => {
    const { fetch, calls } = recorder(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const bound = tools.find((entry) => entry.operationId === "VpnSitesConfiguration_Download");
    if (!bound) {
      throw new Error("download tool missing");
    }
    const result = await bound.handler({
      subscriptionId: "s",
      resourceGroupName: "g",
      virtualWANName: "wan1",
      body: { vpnSites: [{ id: "/site1" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/s/resourceGroups/g/providers/Microsoft.Network/virtualWans/wan1/vpnConfiguration"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ vpnSites: [{ id: "/site1" }] });
  });
});
