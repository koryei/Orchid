import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiVersionSetClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SERVICE_PATH,
  VERSION_SET_PATH,
  callTool,
  createClient,
} from "../src/index.js";

const SUBSCRIPTION = "sub-1";
const RESOURCE_GROUP = "rg-1";
const SERVICE = "apim-1";
const BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/apiVersionSets`;

interface Recorded {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: Recorded[] = [];
let rateLimitHits = 0;
let server: ReturnType<typeof Bun.serve>;
let client: ApiVersionSetClient;

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.searchParams,
        headers: req.headers,
        body,
      });
      if (!url.pathname.startsWith(BASE)) {
        return json({ error: { message: "not found" } }, 404);
      }
      if (url.pathname === BASE) {
        if (req.method !== "GET") return json({ error: { message: "method" } }, 405);
        return json({ value: [{ id: "vs-1", properties: { displayName: "v1" } }], count: 1 });
      }
      const id = url.pathname.slice(BASE.length + 1);
      if (req.method === "GET" && id === "boom") {
        return json({ error: { message: "missing" } }, 404);
      }
      if (req.method === "GET" && id === "slow") {
        if (rateLimitHits === 0) {
          rateLimitHits++;
          return json({ error: { message: "throttled" } }, 429, { "retry-after": "0" });
        }
        return json({ id, properties: { displayName: "after-retry" } });
      }
      if (req.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: "\"tag-1\"" } });
      }
      if (req.method === "GET") {
        return json({ id, name: "vs", properties: { displayName: "v1" } }, 200, { etag: "\"tag-1\"" });
      }
      if (req.method === "PUT") {
        const parsed = JSON.parse(body) as { properties?: { displayName?: string } };
        return json({ id, properties: parsed.properties }, 201, { etag: "\"tag-2\"" });
      }
      if (req.method === "PATCH") {
        return json({ id, properties: { displayName: "patched" } }, 200, { etag: "\"tag-3\"" });
      }
      if (req.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json({ error: { message: "method" } }, 405);
    },
  });
  client = createClient({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceName: SERVICE,
    baseUrl: `http://localhost:${server.port}`,
    accessToken: "test-token",
    retryBaseMs: 1,
  });
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const expected = [
      `GET ${SERVICE_PATH}`,
      `HEAD ${VERSION_SET_PATH}`,
      `GET ${VERSION_SET_PATH}`,
      `PUT ${VERSION_SET_PATH}`,
      `PATCH ${VERSION_SET_PATH}`,
      `DELETE ${VERSION_SET_PATH}`,
    ].sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(sdkKeys).toEqual(expected);
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcpKeys).toEqual(expected);
    expect(SDK_ENDPOINTS.length).toBe(6);
  });
});

describe("client", () => {
  test("listByService sends filter, paging and api-version", async () => {
    recorded.length = 0;
    const res = await client.listByService({ filter: "name eq 'v1'", top: 5, skip: 2 });
    expect(res.status).toBe(200);
    expect(res.body?.count).toBe(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.query.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.query.get("$filter")).toBe("name eq 'v1'");
    expect(call?.query.get("$top")).toBe("5");
    expect(call?.query.get("$skip")).toBe("2");
    expect(call?.headers.get("authorization")).toBe("Bearer test-token");
  });

  test("getEntityTag returns the ETag header without a body", async () => {
    const res = await client.getEntityTag("vs-1");
    expect(res.status).toBe(200);
    expect(res.etag).toBe("\"tag-1\"");
    expect(res.body).toBeUndefined();
  });

  test("get returns the version set contract", async () => {
    const res = await client.get("vs-1");
    expect(res.status).toBe(200);
    expect(res.body?.properties?.displayName).toBe("v1");
  });

  test("createOrUpdate PUTs the body and forwards if-match", async () => {
    recorded.length = 0;
    const res = await client.createOrUpdate(
      "vs-1",
      { properties: { displayName: "created", versioningScheme: "Segment" } },
      "\"tag-1\"",
    );
    expect(res.status).toBe(201);
    expect(res.etag).toBe("\"tag-2\"");
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("if-match")).toBe("\"tag-1\"");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      properties: { displayName: "created", versioningScheme: "Segment" },
    });
  });

  test("update and remove use PATCH and DELETE with if-match", async () => {
    recorded.length = 0;
    const updated = await client.update("vs-1", { properties: { displayName: "patched" } }, "\"tag-2\"");
    expect(updated.body?.properties?.displayName).toBe("patched");
    const removed = await client.remove("vs-1", "\"tag-3\"");
    expect(removed.status).toBe(204);
    expect(recorded.map((r) => r.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries a 429 using Retry-After before succeeding", async () => {
    const res = await client.get("slow");
    expect(res.status).toBe(200);
    expect(rateLimitHits).toBe(1);
    expect(res.body?.properties?.displayName).toBe("after-retry");
  });

  test("throws ApiError on a non-retryable failure", async () => {
    let caught: unknown;
    try {
      await client.get("boom");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });
});

describe("MCP tools", () => {
  test("every tool has a strict Zod schema with safeParse", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("callTool validates input and executes the SDK handler", async () => {
    recorded.length = 0;
    const result = await callTool("ApiVersionSet_Get", { versionSetId: "vs-9" }, client);
    expect(result.status).toBe(200);
    expect(recorded[0]?.path).toBe(`${BASE}/vs-9`);

    const created = await callTool(
      "ApiVersionSet_CreateOrUpdate",
      { versionSetId: "vs-9", body: { properties: { displayName: "mcp", versioningScheme: "Header" } } },
      client,
    );
    expect(created.status).toBe(201);

    const deleted = await callTool("ApiVersionSet_Delete", { versionSetId: "vs-9", ifMatch: "\"tag-3\"" }, client);
    expect(deleted.status).toBe(204);
  });

  test("callTool rejects invalid payloads and unknown tools", async () => {
    await expect(callTool("ApiVersionSet_Get", { versionSetId: "" }, client)).rejects.toThrow();
    await expect(callTool("Nope_Tool", {}, client)).rejects.toThrow();
  });
});
