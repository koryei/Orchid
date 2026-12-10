import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const sampleGroup = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg",
  location: "westus",
  name: "test-asg",
  type: "Microsoft.Network/applicationSecurityGroups",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGroup] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAll();
    expect(result.value).toEqual([sampleGroup]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/applicationSecurityGroups"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list scopes to a resource group and encodes the group name", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = createClient({ fetch, subscriptionId: "subid", apiVersion: "2018-02-01" });
    const result = await client.list({ resourceGroupName: "rg 1" });
    expect(result.nextLink).toBe("https://next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/applicationSecurityGroups"
    );
  });

  test("get returns a single application security group", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const group = await client.get({ resourceGroupName: "rg1", applicationSecurityGroupName: "test-asg" });
    expect(group).toEqual(sampleGroup);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg"
    );
  });

  test("createOrUpdate PUTs the JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "redacted-token" });
    const created = await client.createOrUpdate({
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { location: "westus" },
    });
    expect(created).toEqual(sampleGroup);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer redacted-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.delete({ resourceGroupName: "rg1", applicationSecurityGroupName: "test-asg" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects cross-origin base URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.listAll()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("requires a subscription id and rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAll()).rejects.toThrow("subscriptionId is required");
    const injecting = new OrchidClient({ fetch, subscriptionId: "subid", headers: { "x-test": "a\r\nb" } });
    await expect(injecting.listAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json(sampleGroup));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", applicationSecurityGroupName: "test-asg" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleGroup);
  });

  test("create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("application_security_groups_create_or_update", {
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_security_groups_create_or_update", {
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete and list handlers return successful results", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.includes("applicationSecurityGroups/") ? new Response(null, { status: 200 }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const deleted = await server.callTool("application_security_groups_delete", {
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(deleted.isError).toBeUndefined();
    const listed = await server.callTool("application_security_groups_list_all", {});
    expect(listed.content[0]?.text).toBe("{\"value\":[]}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
