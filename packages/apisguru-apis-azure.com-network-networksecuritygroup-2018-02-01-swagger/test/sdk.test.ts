import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "subid";
const RG = "rg1";
const NSG = "testnsg";
const MGMT = "/subscriptions/subid";
const SUB_TPL = "/subscriptions/{subscriptionId}";
const RG_TPL = `${SUB_TPL}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`;
const NSG_TPL = `${RG_TPL}/{networkSecurityGroupName}`;

const nsgFixture = {
  id: `${MGMT}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`,
  location: "westus",
  name: NSG,
  properties: { provisioningState: "Succeeded", securityRules: [] },
  type: "Microsoft.Network/networkSecurityGroups",
};

const ruleFixture = {
  id: `${MGMT}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/securityRules/rule1`,
  name: "rule1",
  properties: {
    access: "Allow" as const,
    destinationAddressPrefix: "*",
    destinationPortRange: "80",
    direction: "Inbound" as const,
    priority: 130,
    protocol: "*" as const,
    provisioningState: "Succeeded",
    sourceAddressPrefix: "*",
    sourcePortRange: "*",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      [
        `GET ${SUB_TPL}/providers/Microsoft.Network/networkSecurityGroups`,
        `GET ${RG_TPL}`,
        `DELETE ${NSG_TPL}`,
        `GET ${NSG_TPL}`,
        `PATCH ${NSG_TPL}`,
        `PUT ${NSG_TPL}`,
        `GET ${NSG_TPL}/defaultSecurityRules`,
        `GET ${NSG_TPL}/defaultSecurityRules/{defaultSecurityRuleName}`,
        `GET ${NSG_TPL}/securityRules`,
        `DELETE ${NSG_TPL}/securityRules/{securityRuleName}`,
        `GET ${NSG_TPL}/securityRules/{securityRuleName}`,
        `PUT ${NSG_TPL}/securityRules/{securityRuleName}`,
      ].sort()
    );
  });
});

describe("OrchidClient", () => {
  test("lists all network security groups in a subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgFixture] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listAllNetworkSecurityGroups();
    expect(result.value?.[0]?.name).toBe(NSG);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${MGMT}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and lists groups in a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgFixture], nextLink: "next" }));
    const client = createClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.listNetworkSecurityGroups(RG);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${MGMT}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("gets a network security group with the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgFixture));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.getNetworkSecurityGroup(RG, NSG, { expand: "securityRules" });
    expect(result.name).toBe(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${MGMT}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("creates or updates a network security group with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgFixture, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateNetworkSecurityGroup(RG, NSG, {
      location: "westus",
      properties: {},
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: {} });
  });

  test("updates tags with PATCH and deletes a group returning no body", async () => {
    const patch = mockFetch(() => json({ ...nsgFixture, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch: patch.fetch, subscriptionId: SUB });
    const updated = await client.updateNetworkSecurityGroupTags(RG, NSG, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleteClient = new OrchidClient({ fetch: del.fetch, subscriptionId: SUB });
    await expect(deleteClient.deleteNetworkSecurityGroup(RG, NSG)).resolves.toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("lists and gets default security rules", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/defaultSecurityRules")
        ? json({ value: [ruleFixture] })
        : json(ruleFixture)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const list = await client.listDefaultSecurityRules(RG, NSG);
    expect(list.value).toHaveLength(1);
    const single = await client.getDefaultSecurityRule(RG, NSG, "AllowVnetInBound");
    expect(single.name).toBe("rule1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${MGMT}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}/defaultSecurityRules/AllowVnetInBound`
    );
  });

  test("creates, gets, lists and deletes security rules", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "PUT") return json(ruleFixture, 201);
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/securityRules")) return json({ value: [ruleFixture] });
      return json(ruleFixture);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateSecurityRule(RG, NSG, "rule1", ruleFixture);
    expect(created.properties?.priority).toBe(130);
    const fetched = await client.getSecurityRule(RG, NSG, "rule1");
    expect(fetched.name).toBe("rule1");
    const list = await client.listSecurityRules(RG, NSG);
    expect(list.value).toHaveLength(1);
    await expect(client.deleteSecurityRule(RG, NSG, "rule1")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "GET", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(nsgFixture)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNetworkSecurityGroup(RG, NSG)).resolves.toMatchObject({ name: NSG });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSecurityRules(RG, NSG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.listAllNetworkSecurityGroups({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const unsafe = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(unsafe.listAllNetworkSecurityGroups()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId)).size).toBe(12);
  });

  test("get_network_security_group handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(nsgFixture));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "get_network_security_group");
    if (!tool) {
      throw new Error("get_network_security_group tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, networkSecurityGroupName: NSG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(NSG);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("get_network_security_group", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_network_security_group", {
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tools report success and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const deleted = await server.callTool("delete_security_rule", {
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("OK");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
