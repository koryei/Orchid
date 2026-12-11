import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, findEndpoint, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("is non-empty, unique and fully described", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(findEndpoint("VirtualMachines_Get")?.method).toBe("GET");
    expect(findEndpoint("does_not_exist")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "virtualMachines/write" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.request<{ value: { name: string }[] }>("GET", "/providers/Microsoft.Compute/operations");
    expect(result.value[0]?.name).toBe("virtualMachines/write");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Compute/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("paths are expanded from the configured subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB, accessToken: "token-123" });
    await client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/virtualMachines`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("explicit path params override defaults and are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "vm1" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}",
      {
        path: { resourceGroupName: "my group", vmName: "vm/1" },
        query: { $expand: "instanceView" },
      }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group/providers/Microsoft.Compute/virtualMachines/vm%2F1`
    );
    expect(url.searchParams.get("$expand")).toBe("instanceView");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images")
    ).rejects.toThrow('Missing path parameter "subscriptionId"');
    expect(calls).toHaveLength(0);
  });

  test("PUT sends a JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "as1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const payload = { location: "westus", properties: { platformFaultDomainCount: 2 } };
    await client.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}",
      { path: { resourceGroupName: "rg", availabilitySetName: "as1" }, body: payload }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("GET never sends a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/proximityPlacementGroups", {
      body: { ignored: true },
    });
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/providers/Microsoft.Compute/operations").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns undefined for an empty 204 body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.request("DELETE", "/providers/Microsoft.Compute/operations")).resolves.toBeUndefined();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.request("GET", "/providers/Microsoft.Compute/operations", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injectable = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injectable.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(toolKeys).toEqual(sdkKeys);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_machines_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myVM", location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.operationId === "VirtualMachines_Get");
    if (!tool) {
      throw new Error("VirtualMachines_Get tool missing");
    }
    const result = await tool.handler({ path: { resourceGroupName: "rg", vmName: "myVM" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"myVM","location":"westus"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/myVM`
    );
  });

  test("schemas reject unknown keys and missing required path params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const unknownKey = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "vm" },
      bogus: 1,
    });
    expect(unknownKey.isError).toBe(true);
    const missingParam = await server.callTool("virtual_machines_get", { path: { resourceGroupName: "rg" } });
    expect(missingParam.isError).toBe(true);
  });

  test("HTTP failures are reported as tool errors with status prefixes", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 }));
    const failure = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "vm" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("pathless operations accept an empty input object", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Compute/operations");
  });

  test("unknown tools return an error result while listTools covers everything", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
