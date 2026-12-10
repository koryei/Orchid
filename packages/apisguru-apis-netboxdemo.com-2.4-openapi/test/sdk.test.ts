import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (recorded: Recorded) => Response | Promise<Response>
): { fetch: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    const recorded: Recorded = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded);
  };
  return { fetch: impl as typeof fetch, calls };
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("SDK_ENDPOINTS", () => {
  test("exposes every operation with method, path and operationId", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(300);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /dcim/devices/")).toBe(true);
    expect(keys.has("POST /ipam/prefixes/{id}/available-ips/")).toBe(true);
    expect(keys.has("DELETE /virtualization/virtual-machines/{id}/")).toBe(true);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("buildUrl joins the base URL and query parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://netbox.example/api" });
    const url = client.buildUrl("/dcim/sites/", { limit: 5, offset: 0, q: "ams", skip: undefined });
    expect(url.toString()).toBe("https://netbox.example/api/dcim/sites/?limit=5&offset=0&q=ams");
  });

  test("buildUrl keeps hostile paths on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://netbox.example/api" });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("https://netbox.example");
    expect(url.host).not.toBe("evil.example");
  });

  test("expandPath encodes path parameters", () => {
    const client = new OrchidClient();
    expect(client.expandPath("/dcim/devices/{id}/", { id: 12 })).toBe("/dcim/devices/12/");
    expect(client.expandPath("/dcim/devices/{id}/napalm/", { id: "a b" })).toBe(
      "/dcim/devices/a%20b/napalm/"
    );
    expect(() => client.expandPath("/dcim/devices/{id}/")).toThrow(/Missing path parameter/);
  });

  test("request sends bearer auth, query params and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, name: "ams01" }, 201));
    const client = createClient({ baseUrl: "https://netbox.example/api", token: "tok", fetch });

    const created = await client.request<{ id: number; name: string }>("POST", "/dcim/sites/", {
      query: { limit: 1 },
      body: { name: "ams01", slug: "ams01" },
    });

    expect(created).toEqual({ id: 1, name: "ams01" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe("https://netbox.example/api/dcim/sites/?limit=1");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "ams01", slug: "ams01" });
  });

  test("request returns undefined for empty 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.request("DELETE", "/dcim/devices/{id}/", { path: { id: 3 } })).resolves.toBeUndefined();
  });

  test("request retries 429 then succeeds honouring Retry-After", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ok: true });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    await expect(client.request("GET", "/dcim/devices/")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("request throws ApiError on non-retryable failures", async () => {
    const { fetch } = mockFetch(() => json({ detail: "Not found." }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.request("GET", "/dcim/devices/{id}/", { path: { id: 99 } }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ detail: "Not found." });
  });

  test("request aborts via the forwarded AbortSignal", async () => {
    const { fetch } = mockFetch(
      (_recorded) =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new DOMException("Aborted", "AbortError")), 5);
        })
    );
    const controller = new AbortController();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const pending = client.request("GET", "/dcim/devices/", {}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow(/Aborted/);
  });

  test("callOperation dispatches by operation id", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch });
    await client.callOperation("ipam_prefixes_available-ips_read", { path: { id: 7 } });
    expect(calls[0]?.url).toBe("http://netboxdemo.com/api/ipam/prefixes/7/available-ips/");
    await expect(client.callOperation("does_not_exist")).rejects.toThrow(/Unknown operation/);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const specKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(specKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("handler validates input strictly and executes the operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 5, name: "core-sw" }));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const ok = await server.callTool("get_dcim_devices_read", { path: { id: 5 } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ id: 5, name: "core-sw" }));
    expect(calls[0]?.url).toBe("http://netboxdemo.com/api/dcim/devices/5/");

    const bad = await server.callTool("get_dcim_devices_read", { path: {} });
    expect(bad.isError).toBe(true);

    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("handler surfaces API errors as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "Server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_extras_tags_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("default MCP_SERVER lists tools with descriptions", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-netboxdemo.com-2.4-openapi");
    const parameterless = MCP_TOOLS.filter((tool) => !tool.path.includes("{"));
    expect(parameterless.length).toBeGreaterThan(0);
    for (const tool of parameterless.slice(0, 5)) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });
});
