import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type ClientOptions } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: Record<string, string>;
  authorization: string | null;
  body: string | null;
}

const recorded: Recorded[] = [];
const attempts = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        authorization: request.headers.get("authorization"),
        body,
      });
      const seen = (attempts.get(url.pathname) ?? 0) + 1;
      attempts.set(url.pathname, seen);
      if (url.pathname.endsWith("/skus") && seen === 1) {
        return json({ message: "throttled" }, 429, { "Retry-After": "0" });
      }
      if (url.pathname.endsWith("/usages")) {
        return json({ message: "down" }, 503);
      }
      if (url.pathname.endsWith("/vmSizes")) {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname.endsWith("/Microsoft.Compute/images")) {
        return json({ message: "denied" }, 401);
      }
      return json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    token: "test-token",
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Compute spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(77);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus")).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start"
      )
    ).toBe(true);
  });
});

describe("OrchidClient against a local mock server", () => {
  test("calls an operation by id, expanding path params and api-version", async () => {
    recorded.length = 0;
    const result = await client().call<{ ok: boolean }>("AvailabilitySets_List", {
      pathParams: { subscriptionId: "sub-1", resourceGroupName: "rg-1" },
    });
    expect(result.ok).toBe(true);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/availabilitySets"
    );
    expect(recorded[0]?.query["api-version"]).toBe("2017-03-30");
    expect(recorded[0]?.authorization).toBe("Bearer test-token");
  });

  test("sends a JSON body for PUT operations", async () => {
    recorded.length = 0;
    await createClient({ baseUrl }).call("AvailabilitySets_CreateOrUpdate", {
      pathParams: { subscriptionId: "s", resourceGroupName: "r", availabilitySetName: "as-1" },
      body: { location: "westus" },
    });
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.body).toBe('{"location":"westus"}');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    recorded.length = 0;
    const result = await client().call<{ ok: boolean }>("ResourceSkus_List", {
      pathParams: { subscriptionId: "sub-1" },
    });
    expect(result.ok).toBe(true);
    expect(recorded).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const error = await client({ maxRetries: 1 })
      .call("Usage_List", { pathParams: { subscriptionId: "s", location: "eastus" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
  });

  test("does not retry 4xx client errors", async () => {
    recorded.length = 0;
    await expect(
      client({ maxRetries: 3 }).call("Images_List", { pathParams: { subscriptionId: "s" } })
    ).rejects.toThrow("HTTP 401");
    expect(recorded).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(
      client({ maxRetries: 0 }).call("VirtualMachineSizes_List", {
        pathParams: { subscriptionId: "s", location: "eastus" },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and path traversal", () => {
    const sdk = client();
    expect(() => sdk.expandPath("/subscriptions/{subscriptionId}/skus", {})).toThrow(
      'Missing path parameter "subscriptionId"'
    );
    expect(() =>
      sdk.expandPath("/subscriptions/{subscriptionId}/skus", { subscriptionId: "../../etc/passwd" })
    ).toThrow("path traversal");
    expect(() => sdk.endpoint("Nope_Missing")).toThrow("Unknown operationId");
  });

  test("rejects non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "AvailabilitySets_Get");
    if (!tool) {
      throw new Error("AvailabilitySets_Get tool missing");
    }
    expect(
      tool.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "r", availabilitySetName: "a" })
        .success
    ).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.operationId === "AvailabilitySets_List");
    if (!tool) {
      throw new Error("AvailabilitySets_List tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ ok: true });
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const invalid = await mcp.callTool("images_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("images_list", { subscriptionId: "sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
