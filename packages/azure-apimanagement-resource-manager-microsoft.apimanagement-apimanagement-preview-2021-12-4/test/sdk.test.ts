import { describe, expect, test } from "bun:test";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, buildPath } from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(payload: unknown, status = 200): { fetch: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = (async (input: string, init?: RequestInit) => {
    calls.push({
      url: input,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as unknown as typeof fetch;
  return { fetch: impl, calls };
}

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual([
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    ]);
  });

  test("buildPath substitutes and encodes path parameters", () => {
    expect(buildPath("/a/{b}/c/{d}", { b: "x y", d: "z" })).toBe("/a/x%20y/c/z");
    expect(() => buildPath("/a/{missing}", {})).toThrow("Missing path parameter: missing");
  });
});

describe("ApiManagementClient", () => {
  test("listDeletedServices issues a GET with api-version and auth header", async () => {
    const payload = { value: [{ name: "svc-1", location: "westus" }], nextLink: "next" };
    const { fetch: fetchImpl, calls } = mockFetch(payload);
    const client = new ApiManagementClient({ subscriptionId: SUBSCRIPTION, token: "tok", fetch: fetchImpl });
    const result = await client.listDeletedServices({ query: { skip: 5 } });
    expect(result.value?.[0]?.name).toBe("svc-1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toContain(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/deletedservices`);
    expect(call?.url).toContain("api-version=2021-12-01-preview");
    expect(call?.url).toContain("skip=5");
    expect(call?.headers.get("authorization")).toBe("Bearer tok");
  });

  test("getDeletedService targets the location scoped path", async () => {
    const { fetch: fetchImpl, calls } = mockFetch({ name: "svc-1", location: "westus" });
    const client = new ApiManagementClient({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    const result = await client.getDeletedService({ location: "westus", serviceName: "svc-1" });
    expect(result.name).toBe("svc-1");
    expect(calls[0]?.url).toContain("/locations/westus/deletedservices/svc-1");
    expect(calls[0]?.headers.get("authorization")).toBeNull();
  });

  test("purgeDeletedService sends DELETE and tolerates empty bodies", async () => {
    const { fetch: fetchImpl, calls } = mockFetch(null, 204);
    const client = new ApiManagementClient({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    const result = await client.purgeDeletedService({ location: "eastus", serviceName: "svc-2" });
    expect(result).toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain("/locations/eastus/deletedservices/svc-2");
  });

  test("non-2xx responses raise ApiError with the status", async () => {
    const { fetch: fetchImpl } = mockFetch({ error: "boom" }, 404);
    const client = new ApiManagementClient({ subscriptionId: SUBSCRIPTION, fetch: fetchImpl });
    const failure = client.getDeletedService({ location: "westus", serviceName: "missing" });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404 });
  });

  test("custom base URL is honoured", async () => {
    const { fetch: fetchImpl, calls } = mockFetch({ value: [] });
    const client = new ApiManagementClient({
      subscriptionId: SUBSCRIPTION,
      baseUrl: "https://example.test/",
      fetch: fetchImpl,
    });
    await client.listDeletedServices();
    expect(calls[0]?.url.startsWith("https://example.test/subscriptions/")).toBe(true);
  });
});

describe("MCP tools", () => {
  test("every MCP tool has a strict Zod schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("getTool resolves tools by name and rejects unknown ones", () => {
    expect(getTool("apimanagement_deleted_services_purge")?.method).toBe("DELETE");
    expect(getTool("does_not_exist")).toBeUndefined();
  });

  test("callTool runs the handler through the SDK client", async () => {
    const payload = { value: [{ name: "svc-9" }] };
    const original = globalThis.fetch;
    const { fetch: fetchImpl } = mockFetch(payload);
    globalThis.fetch = fetchImpl;
    try {
      const result = (await callTool("apimanagement_deleted_services_list_by_subscription", {
        subscriptionId: SUBSCRIPTION,
      })) as { value?: { name?: string }[] };
      expect(result.value?.[0]?.name).toBe("svc-9");
    } finally {
      globalThis.fetch = original;
    }
  });

  test("callTool validates input through the Zod schema", async () => {
    await expect(callTool("apimanagement_deleted_services_get_by_name", { subscriptionId: "" })).rejects.toThrow();
    await expect(callTool("unknown_tool", {})).rejects.toThrow("Unknown MCP tool");
  });
});
