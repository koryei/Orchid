import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  collectAllPages,
  createClient,
  hasMorePages,
  type FetchLike,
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

const LB_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}";
const LB_ACTUAL = "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain(`GET ${LB_TEMPLATE}`);
    expect(keys).toContain(`PUT ${LB_TEMPLATE}/inboundNatRules/{inboundNatRuleName}`);
    expect(keys).toContain(`GET ${LB_TEMPLATE}/probes/{probeName}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllLoadBalancers builds the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "lb" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listAllLoadBalancers("subid");
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLoadBalancer encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const client = createClient({ fetch });
    await client.getLoadBalancer("subid", "rg 1", "lb", { expand: "properties" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/loadBalancers/lb");
    expect(url.searchParams.get("$expand")).toBe("properties");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("createOrUpdateLoadBalancer sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { location: "eastus", properties: { probes: [] } };
    const created = await client.createOrUpdateLoadBalancer("subid", "rg1", "lb", payload);
    expect(created.name).toBe("lb");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateLoadBalancerTags issues a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb", tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateLoadBalancerTags("subid", "rg1", "lb", { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LB_ACTUAL);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete operations resolve on 202 and 204 without a body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.deleteLoadBalancer("subid", "rg1", "lb")).resolves.toBeUndefined();
    await expect(client.deleteInboundNatRule("subid", "rg1", "lb", "natRule1.1")).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${LB_ACTUAL}/inboundNatRules/natRule1.1`);
  });

  test("child list operations hit their nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listBackendAddressPools("subid", "rg1", "lb");
    await client.listFrontendIPConfigurations("subid", "rg1", "lb");
    await client.listInboundNatRules("subid", "rg1", "lb");
    await client.listLoadBalancingRules("subid", "rg1", "lb");
    await client.listNetworkInterfaces("subid", "rg1", "lb");
    await client.listOutboundRules("subid", "rg1", "lb");
    await client.listProbes("subid", "rg1", "lb");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `${LB_ACTUAL}/backendAddressPools`,
      `${LB_ACTUAL}/frontendIPConfigurations`,
      `${LB_ACTUAL}/inboundNatRules`,
      `${LB_ACTUAL}/loadBalancingRules`,
      `${LB_ACTUAL}/networkInterfaces`,
      `${LB_ACTUAL}/outboundRules`,
      `${LB_ACTUAL}/probes`,
    ]);
  });

  test("child get operations encode the child name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "child" }));
    const client = new OrchidClient({ fetch });
    await client.getBackendAddressPool("subid", "rg1", "lb", "be pool");
    await client.getFrontendIPConfiguration("subid", "rg1", "lb", "fe");
    await client.getInboundNatRule("subid", "rg1", "lb", "natRule1.1");
    await client.getLoadBalancingRule("subid", "rg1", "lb", "rule1");
    await client.getOutboundRule("subid", "rg1", "lb", "rule1");
    await client.getProbe("subid", "rg1", "lb", "probe1");
    const paths = calls.map((c) => new URL(c.url).pathname);
    expect(paths[0]).toBe(`${LB_ACTUAL}/backendAddressPools/be%20pool`);
    expect(paths.slice(1)).toEqual([
      `${LB_ACTUAL}/frontendIPConfigurations/fe`,
      `${LB_ACTUAL}/inboundNatRules/natRule1.1`,
      `${LB_ACTUAL}/loadBalancingRules/rule1`,
      `${LB_ACTUAL}/outboundRules/rule1`,
      `${LB_ACTUAL}/probes/probe1`,
    ]);
  });

  test("createOrUpdateInboundNatRule PUTs the rule body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "natRule1.1" }, 200));
    const client = new OrchidClient({ fetch });
    const rule = { properties: { frontendPort: 3390, protocol: "Tcp" } };
    const saved = await client.createOrUpdateInboundNatRule("subid", "rg1", "lb1", "natRule1.1", rule);
    expect(saved.name).toBe("natRule1.1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(rule);
  });

  test("collectPages follows nextLink within the configured origin", async () => {
    const next = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/loadBalancers?page=2";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "a" }], nextLink: next }) : json({ value: [{ name: "b" }] })
    );
    const client = new OrchidClient({ fetch });
    const first = await client.listAllLoadBalancers("subid");
    expect(hasMorePages(first)).toBe(true);
    const all = await client.collectPages(first);
    expect(all).toEqual([{ name: "a" }, { name: "b" }]);
    expect(calls[1]?.url).toBe(next);
  });

  test("collectAllPages stops when a page repeats its nextLink", async () => {
    const loop = "https://management.azure.com/loop";
    const pages = await collectAllPages({ value: [1], nextLink: loop }, async () => ({
      value: [2],
      nextLink: loop,
    }));
    expect(pages).toEqual([1, 2]);
    expect(hasMorePages({ value: [] })).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProbes("subid", "rg1", "lb")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProbe("subid", "rg1", "lb", "probe1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listLoadBalancers("subid", "rg1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBackendAddressPool("subid", "rg1", "lb", "be")).rejects.toThrow("Malformed JSON response");
  });

  test("missing path parameters and hostile base URLs are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/a/{b}")).toThrow("Missing path parameter: b");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("CRLF header values are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listProbes("subid", "rg1", "lb")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProbes("subid", "rg1", "lb", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("tool names are unique and listed by the server", () => {
    const server = createMcpServer(new OrchidClient());
    const names = server.listTools().map((tool) => tool.name);
    expect(new Set(names).size).toBe(21);
    expect(names).toContain("load_balancers_get");
    expect(names).toContain("inbound_nat_rules_create_or_update");
  });

  test("load_balancers_get handler executes the SDK call with expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "load_balancers_get");
    if (!tool) {
      throw new Error("load_balancers_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
      expand: "p",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"lb\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("p");
  });

  test("inbound_nat_rules_create_or_update sends the provided body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "natRule1.1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inbound_nat_rules_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb1",
      inboundNatRuleName: "natRule1.1",
      body: { properties: { frontendPort: 3390 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { frontendPort: 3390 } });
  });

  test("load_balancers_delete handler reports a deletion envelope", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      loadBalancerName: "lb",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("load_balancers_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
