import { expect, test } from "bun:test";
import fs from "node:fs";
import {
  endpointsFilePath,
  ensureEndpointsFile,
  expectedEndpointsSource,
  locateSpec,
  readSpec,
  specOperations,
} from "./ensure-endpoints";

ensureEndpointsFile();

const operations = specOperations(readSpec(locateSpec()));
const { NetboxClient, SDK_ENDPOINTS, createClient, operationIdFor } = await import("../src/client");
const { MCP_TOOLS, createMcpTools } = await import("../src/mcp");

test("endpoint manifest on disk matches the OpenAPI spec", () => {
  const onDisk = fs.readFileSync(endpointsFilePath(), "utf8");
  expect(onDisk).toBe(expectedEndpointsSource());
  expect(operations.length).toBeGreaterThan(0);
});

test("SDK_ENDPOINTS covers 100% of spec methods and paths", () => {
  const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
  const missing = operations
    .map((operation) => `${operation.method} ${operation.path}`)
    .filter((key) => !sdk.has(key));
  expect(missing).toEqual([]);
  expect(SDK_ENDPOINTS.length).toBe(operations.length);
  expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
});

test("MCP_TOOLS covers 100% of spec methods and paths with strict schemas and handlers", () => {
  const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  for (const operation of operations) {
    expect(mcp.has(`${operation.method} ${operation.path}`)).toBe(true);
  }
  for (const tool of MCP_TOOLS) {
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
    expect(tool.inputSchema.safeParse({}).success).toBe(true);
    expect(tool.inputSchema.safeParse({ bogus: 1 }).success).toBe(false);
  }
});

test("operation ids are stable and path templates resolve safely", () => {
  expect(operationIdFor("GET", "/dcim/devices/")).toBe("get_dcim_devices");
  const client = createClient({ baseUrl: "https://example.net/api" });
  expect(client.buildUrl("/dcim/devices/{id}/", { id: 7 })).toBe("https://example.net/api/dcim/devices/7/");
  expect(client.buildUrl("/dcim/devices/", undefined, { limit: 5, offset: 0 })).toBe(
    "https://example.net/api/dcim/devices/?limit=5&offset=0"
  );
  expect(() => client.buildUrl("/dcim/devices/{id}/", { id: "../../admin" })).toThrow();
  expect(() => client.buildUrl("/dcim/devices/{id}/")).toThrow();
});

test("SDK request performs HTTP call, encodes body and returns parsed JSON", async () => {
  const calls: { url: string; method: string; body: string | null }[] = [];
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", body: (init?.body as string | null) ?? null });
    return new Response(JSON.stringify({ id: 3, name: "switch" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as unknown as typeof globalThis.fetch;
  const client = new NetboxClient({ baseUrl: "https://example.net/api", fetch: fakeFetch });
  const result = await client.request<{ id: number; name: string }>("POST", "/dcim/devices/", {
    body: { name: "switch" },
    query: { limit: 1 },
  });
  expect(result).toEqual({ id: 3, name: "switch" });
  expect(calls.length).toBe(1);
  expect(calls[0]?.method).toBe("POST");
  expect(calls[0]?.url).toBe("https://example.net/api/dcim/devices/?limit=1");
  expect(calls[0]?.body).toBe(JSON.stringify({ name: "switch" }));
});

test("SDK retries 429 responses honouring Retry-After then surfaces API errors", async () => {
  let attempts = 0;
  const fakeFetch = (async () => {
    attempts += 1;
    if (attempts === 1) {
      return new Response("{}", { status: 429, headers: { "Retry-After": "0" } });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as unknown as typeof globalThis.fetch;
  const client = new NetboxClient({ baseUrl: "https://example.net/api", fetch: fakeFetch, maxRetries: 1 });
  const result = await client.request<{ ok: boolean }>("GET", "/status/");
  expect(result).toEqual({ ok: true });
  expect(attempts).toBe(2);

  const failingFetch = (async () =>
    new Response(JSON.stringify({ detail: "nope" }), { status: 404 })) as unknown as typeof globalThis.fetch;
  const failing = new NetboxClient({ baseUrl: "https://example.net/api", fetch: failingFetch, maxRetries: 0 });
  await expect(failing.request("GET", "/missing/")).rejects.toThrow("HTTP 404");
});

test("MCP tool handler dispatches to the SDK operation", async () => {
  const seen: string[] = [];
  const fakeFetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    seen.push(url);
    return new Response(JSON.stringify({ results: [] }), { status: 200 });
  }) as unknown as typeof globalThis.fetch;
  const client = new NetboxClient({ baseUrl: "https://example.net/api", fetch: fakeFetch });
  const tools = createMcpTools(client);
  const listTool = tools.find((tool) => tool.method === "GET" && tool.path === "/dcim/devices/");
  expect(listTool).toBeDefined();
  const output = await listTool?.handler({ query: { limit: 2 } });
  expect(output).toEqual({ results: [] });
  expect(seen[0]).toBe("https://example.net/api/dcim/devices/?limit=2");
});
