import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationSecurityGroup,
  type ApplicationSecurityGroupListResult,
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

const GROUP: ApplicationSecurityGroup = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg",
  location: "westus",
  name: "test-asg",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
  type: "Microsoft.Network/applicationSecurityGroups",
};

const GROUP_LIST: ApplicationSecurityGroupListResult = {
  value: [GROUP],
  nextLink: "https://management.azure.com/next",
};

const ITEM_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationSecurityGroups/test-asg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listAll({ subscriptionId: "subid" });
    expect(result).toEqual(GROUP_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/applicationSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list interpolates and encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch });
    const result = await client.list({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    expect(result).toEqual(GROUP_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/applicationSecurityGroups"
    );
  });

  test("get uses GET on the item path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      parameters: { location: "westus" },
    });
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("updateTags issues PATCH with the tags payload", async () => {
    const tagged: ApplicationSecurityGroup = { ...GROUP, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      parameters: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("delete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: "s", resourceGroupName: "rg", applicationSecurityGroupName: "asg" })
    ).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAll({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.Network/applicationSecurityGroups")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.list({ subscriptionId: "", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(6);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups"
    );
    expect(keys).toContain("PUT " + ITEM_PATH.replace("subid", "{subscriptionId}")
      .replace("rg1", "{resourceGroupName}")
      .replace("test-asg", "{applicationSecurityGroupName}"));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("application_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_list_all");
    if (!tool) {
      throw new Error("application_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP_LIST));
  });

  test("application_security_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("application_security_groups_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("application_security_groups_create_or_update sends the parameters body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      parameters: { location: "westus", tags: { env: "test" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP));
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ location: "westus", tags: { env: "test" } }));
    expect(server.listTools()).toHaveLength(6);
  });

  test("application_security_groups_update_tags patches tags and unknown tools error", async () => {
    const tagged: ApplicationSecurityGroup = { ...GROUP, tags: { tag2: "value2" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_security_groups_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
      parameters: { tags: { tag2: "value2" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(tagged));
    expect(calls[0]?.method).toBe("PATCH");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("application_security_groups_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_delete");
    if (!tool) {
      throw new Error("application_security_groups_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      applicationSecurityGroupName: "test-asg",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
