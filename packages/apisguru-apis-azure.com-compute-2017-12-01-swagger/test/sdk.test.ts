import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  pathParameterNames,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys: string[] = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.Compute/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("derives path parameter names from templates", () => {
    expect(pathParameterNames("/subscriptions/{subscriptionId}/providers")).toEqual(["subscriptionId"]);
    expect(
      pathParameterNames(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}"
      )
    ).toEqual(["subscriptionId", "resourceGroupName", "vmName"]);
    expect(pathParameterNames("/providers/Microsoft.Compute/operations")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("calls a simple operation and sends the api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Compute/virtualMachines/read" }] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.call<{ value: { name: string }[] }>("Operations_List");
    expect(result.value[0]?.name).toBe("Microsoft.Compute/virtualMachines/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Compute/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fills path parameters from the client subscription and per-call values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "sub-123" });
    await client.call("VirtualMachines_List", { path: { resourceGroupName: "my rg" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/my%20rg/providers/Microsoft.Compute/virtualMachines"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-12-01");
  });

  test("rejects a call whose path parameters are missing", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images")).toThrow(
      "Missing path parameter(s): subscriptionId"
    );
  });

  test("sends JSON bodies for PUT operations and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "set-1", name: "mySet" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const body = { location: "westus", properties: { platformFaultDomainCount: 2 } };
    await client.call("AvailabilitySets_CreateOrUpdate", {
      path: { resourceGroupName: "rg", availabilitySetName: "mySet" },
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg/providers/Microsoft.Compute/availabilitySets/mySet"
    );
  });

  test("retries 429 using Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Images_List", { path: { subscriptionId: "s" } })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Operations_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("VirtualMachines_Get", { path: { subscriptionId: "s", resourceGroupName: "rg", vmName: "vm" } })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Operations_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations")).toThrow("Unsupported protocol");
  });

  test("follows nextLink pages until exhausted", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === null
        ? json({ value: ["a", "b"], nextLink: "https://management.azure.com/next?page=2" })
        : json({ value: ["c"] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const items = await client.listAll<string>("VirtualMachines_ListAll");
    expect(items).toEqual(["a", "b", "c"]);
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Operations_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys: string[] = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Operations_List");
    if (!tool) {
      throw new Error("Operations_List tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("vm get tool requires its path parameters and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub" }));
    const invalid = await server.callTool("virtual_machines_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_machines_get", { resourceGroupName: "rg", vmName: "vm" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
