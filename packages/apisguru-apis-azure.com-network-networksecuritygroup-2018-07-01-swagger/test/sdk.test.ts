import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SUB = "subid";
const RG = "rg1";
const NSG = "testnsg";
const BASE = "https://management.azure.com";

const nsgPayload = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`,
  location: "westus",
  name: NSG,
  properties: { provisioningState: "Succeeded", securityRules: [] },
  type: "Microsoft.Network/networkSecurityGroups",
};

const rulePayload = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/securityRules/rule1`,
  name: "rule1",
  properties: {
    access: "Allow",
    destinationAddressPrefix: "*",
    destinationPortRange: "80",
    direction: "Inbound",
    priority: 130,
    protocol: "*",
    provisioningState: "Succeeded",
    sourceAddressPrefix: "*",
    sourcePortRange: "*",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 12 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(API_VERSION).toBe("2018-07-01");
  });
});

describe("OrchidClient", () => {
  test("lists all network security groups in a subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgPayload], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllNetworkSecurityGroups(SUB);
    expect(result.nextLink).toBe("next");
    expect(result.value?.[0]?.name).toBe(NSG);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists network security groups in a resource group and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listNetworkSecurityGroups(SUB, "rg one");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("gets a network security group forwarding $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getNetworkSecurityGroup(SUB, RG, NSG, { expand: "securityRules" });
    expect(result.name).toBe(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("creates a network security group with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgPayload, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateNetworkSecurityGroup(SUB, RG, NSG, {
      location: "westus",
      tags: { env: "test" },
    });
    expect(created.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("patches network security group tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...nsgPayload, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateNetworkSecurityGroupTags(SUB, RG, NSG, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletes a network security group returning void on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteNetworkSecurityGroup(SUB, RG, NSG)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("reads default security rules list and by name", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [rulePayload] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listDefaultSecurityRules(SUB, RG, NSG);
    expect(list.value?.[0]?.name).toBe("rule1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/defaultSecurityRules`
    );

    const single = mockFetch(() => json(rulePayload));
    const client2 = new OrchidClient({ fetch: single.fetch });
    const rule = await client2.getDefaultSecurityRule(SUB, RG, NSG, "AllowVnetInBound");
    expect(rule.name).toBe("rule1");
    expect(new URL(single.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/defaultSecurityRules/AllowVnetInBound`
    );
  });

  test("lists, creates, gets and deletes security rules", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT") {
        return json(rulePayload, 201);
      }
      if (url.pathname.endsWith("/rule1")) {
        return json(rulePayload);
      }
      return json({ value: [rulePayload] });
    });
    const client = new OrchidClient({ fetch });
    expect((await client.listSecurityRules(SUB, RG, NSG)).value).toHaveLength(1);
    expect((await client.getSecurityRule(SUB, RG, NSG, "rule1")).name).toBe("rule1");
    expect(
      (
        await client.createOrUpdateSecurityRule(SUB, RG, NSG, "rule1", {
          properties: { access: "Deny", direction: "Outbound", priority: 100, protocol: "*" },
        })
      ).name
    ).toBe("rule1");
    await expect(client.deleteSecurityRule(SUB, RG, NSG, "rule1")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkSecurityGroups(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllNetworkSecurityGroups(SUB).catch((err: unknown) => err);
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
    await expect(client.getNetworkSecurityGroup(SUB, RG, NSG)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and CRLF in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listNetworkSecurityGroups(SUB, "../other")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listNetworkSecurityGroups(SUB, "rg\r\nX-Injected: 1")).rejects.toThrow(
      "Invalid CRLF sequence in path parameter"
    );
    await expect(client.listNetworkSecurityGroups(SUB, "   ")).rejects.toThrow("Empty path parameter");
  });

  test("rejects CRLF header injection and cross-origin base URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok" } });
    await client.listAllNetworkSecurityGroups(SUB);
    expect(calls[0]?.headers.get("X-Trace")).toBe("ok");

    const hostile = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(hostile.listAllNetworkSecurityGroups(SUB)).rejects.toThrow("Invalid CRLF sequence");

    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
  });

  test("aborts an in-flight request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups(SUB, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per SDK endpoint with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(12);
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgPayload] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe(NSG);
    expect(calls[0]?.method).toBe("GET");
  });

  test("handlers validate input and forward api-version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("network_security_groups_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      apiVersion: "2019-01-01",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("HTTP failures surface as MCP tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("security_rules_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete and create tools execute and unknown tools return an error", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(rulePayload, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("security_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
    });
    expect(deleted.isError).toBeUndefined();
    const created = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
      body: { properties: { access: "Allow", direction: "Inbound", priority: 130, protocol: "*" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PUT"]);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
