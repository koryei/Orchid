import { afterAll, expect, test } from "bun:test";
import { OrthancClient, OrthancError, SDK_ENDPOINTS, createClient } from "../src/client";
import { ENDPOINTS, pathParamsFor } from "../src/endpoints";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface Hit {
  method: string;
  path: string;
  query: string;
  body: string;
}

const hits: Hit[] = [];
let flakyCount = 0;
let limitedCount = 0;

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
    hits.push({ method: request.method, path: url.pathname, query: url.search, body });
    if (url.pathname === "/flaky") {
      flakyCount += 1;
      if (flakyCount === 1) return new Response("busy", { status: 503 });
      return Response.json({ ok: true, attempt: flakyCount });
    }
    if (url.pathname === "/rate-limited") {
      limitedCount += 1;
      if (limitedCount === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return Response.json({ ok: true, attempt: limitedCount });
    }
    if (url.pathname === "/missing") return new Response("absent", { status: 404 });
    if (url.pathname === "/system") return Response.json({ Name: "Mock Orthanc", Version: "1.12.0" });
    if (url.pathname === "/changes") return Response.json({ Changes: [], Done: true, Last: 0 });
    const instanceMatch = /^\/instances\/([^/]+)$/.exec(url.pathname);
    if (instanceMatch) {
      const raw = instanceMatch[1] ?? "";
      return Response.json({ ID: decodeURIComponent(raw), Type: "Instance" });
    }
    return Response.json({ path: url.pathname, search: url.search, body });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

function lastHit(): Hit {
  const hit = hits.at(-1);
  if (!hit) throw new Error("no request recorded");
  return hit;
}

test("SDK_ENDPOINTS manifest is complete and free of duplicates", () => {
  expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
  expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
  const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
  expect(keys.size).toBe(SDK_ENDPOINTS.length);
  expect(keys.has("GET /system")).toBe(true);
  expect(keys.has("POST /instances")).toBe(true);
  expect(keys.has("GET /instances/{id}/frames/{frame}/rendered")).toBe(true);
  expect(keys.has("POST /tools/bulk-anonymize")).toBe(true);
});

test("MCP_TOOLS mirrors the SDK manifest with real schemas and handlers", () => {
  expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
  const names = new Set<string>();
  for (const tool of MCP_TOOLS) {
    expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    expect(typeof tool.inputSchema.safeParse).toBe("function");
    expect(typeof tool.handler).toBe("function");
    expect(names.has(tool.name)).toBe(false);
    names.add(tool.name);
    const params: Record<string, string> = {};
    for (const name of pathParamsFor(tool.path)) params[name] = "sample";
    expect(tool.inputSchema.safeParse({ params }).success).toBe(true);
  }
});

test("client performs a GET and parses the JSON answer", async () => {
  const client = createClient({ baseUrl });
  const system = await client.requestJson<{ Name: string }>("GET", "/system");
  expect(system.Name).toBe("Mock Orthanc");
  expect(lastHit().path).toBe("/system");
});

test("client substitutes and encodes path parameters", async () => {
  const client = new OrthancClient({ baseUrl });
  const instance = await client.requestJson<{ ID: string }>("GET", "/instances/{id}", { id: "abc def/1" });
  expect(instance.ID).toBe("abc def/1");
  expect(lastHit().path).toBe("/instances/abc%20def%2F1");
});

test("client appends query parameters and rejects missing path parameters", async () => {
  const client = createClient({ baseUrl });
  await client.requestJson("GET", "/changes", {}, { query: { limit: 5, since: 2, expand: undefined } });
  const query = lastHit().query;
  expect(query).toContain("limit=5");
  expect(query).toContain("since=2");
  expect(query).not.toContain("expand");
  expect(() => client.buildPath("/instances/{id}", {})).toThrow("Missing path parameter");
});

test("client sends JSON request bodies", async () => {
  const client = createClient({ baseUrl });
  const echoed = await client.requestJson<{ body: string }>("POST", "/tools/find", {}, {
    body: { Level: "Patient", Query: { PatientName: "*" } },
  });
  expect(JSON.parse(echoed.body)).toEqual({ Level: "Patient", Query: { PatientName: "*" } });
  expect(lastHit().method).toBe("POST");
});

test("client retries transient 503 answers", async () => {
  const client = createClient({ baseUrl, retries: 2, retryDelayMs: 1 });
  const result = await client.requestJson<{ ok: boolean; attempt: number }>("GET", "/flaky");
  expect(result.ok).toBe(true);
  expect(result.attempt).toBe(2);
});

test("client honors Retry-After on 429 answers", async () => {
  const client = createClient({ baseUrl, retries: 1, retryDelayMs: 1000 });
  const started = Date.now();
  const result = await client.requestJson<{ ok: boolean }>("GET", "/rate-limited");
  expect(result.ok).toBe(true);
  expect(Date.now() - started).toBeLessThan(900);
});

test("client throws OrthancError on error statuses", async () => {
  const client = createClient({ baseUrl, retries: 0 });
  let caught: unknown;
  try {
    await client.requestJson("GET", "/missing");
  } catch (error) {
    caught = error;
  }
  expect(caught instanceof OrthancError).toBe(true);
  expect((caught as OrthancError).status).toBe(404);
});

test("MCP tool handler executes the underlying endpoint", async () => {
  const client = createClient({ baseUrl });
  expect(findTool("get_system")).toBeDefined();
  const result = await callTool("get_system", { params: {} }, client);
  expect((result as Record<string, unknown>).Name).toBe("Mock Orthanc");
});

test("MCP tool handler forwards path parameters and rejects invalid input", async () => {
  const client = createClient({ baseUrl });
  const tool = findTool("get_instances_id");
  expect(tool).toBeDefined();
  if (!tool) return;
  expect(tool.inputSchema.safeParse({ params: {} }).success).toBe(false);
  const result = await callTool("get_instances_id", { params: { id: "p-1" } }, client);
  expect((result as Record<string, unknown>).ID).toBe("p-1");
  expect(lastHit().path).toBe("/instances/p-1");
});
