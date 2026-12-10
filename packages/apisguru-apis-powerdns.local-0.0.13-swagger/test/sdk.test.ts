import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PowerDnsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { empty, json, mockFetch } from "./patch.tmp";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(32);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain("GET /servers");
    expect(keys).toContain("PUT /servers/{server_id}/cache/flush");
    expect(keys).toContain("PATCH /servers/{server_id}/zones/{zone_id}");
    expect(keys).toContain("DELETE /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("PowerDnsClient", () => {
  test("listServers hits /servers and sends the X-API-Key header", async () => {
    const servers = [{ id: "localhost", type: "Server", daemon_type: "authoritative" }];
    const { fetch, calls } = mockFetch(() => json(servers));
    const client = new PowerDnsClient({ fetch, apiKey: "secret-key" });
    const result = await client.listServers();
    expect(result).toEqual(servers);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://localhost:8081/api/v1/servers");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServer encodes the server id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "localhost" }));
    const client = createClient({ fetch });
    const server = await client.listServer("localhost");
    expect(server.id).toBe("localhost");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/servers/localhost");
    expect(calls[0]?.headers.get("X-API-Key")).toBeNull();
  });

  test("cacheFlushByName sends a PUT with the domain query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, result: "Flushed cache" }));
    const client = new PowerDnsClient({ fetch });
    const result = await client.cacheFlushByName("localhost", "example.com.");
    expect(result.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/api/v1/servers/localhost/cache/flush");
    expect(url.searchParams.get("domain")).toBe("example.com.");
  });

  test("searchData forwards q, max and object_type", async () => {
    const { fetch, calls } = mockFetch(() => json([{ object_type: "zone", zone_id: "example.com." }]));
    const client = new PowerDnsClient({ fetch });
    await client.searchData("localhost", { q: "example", max: 10, object_type: "zone" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/servers/localhost/search-data");
    expect(url.searchParams.get("q")).toBe("example");
    expect(url.searchParams.get("max")).toBe("10");
    expect(url.searchParams.get("object_type")).toBe("zone");
  });

  test("getStats serialises boolean includerings and omits undefined values", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "uptime", type: "StatisticItem", value: "42" }]));
    const client = new PowerDnsClient({ fetch });
    await client.getStats("localhost", { includerings: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("includerings")).toBe("false");
    expect(url.searchParams.has("statistic")).toBe(false);
  });

  test("createTSIGKey posts a JSON body and returns the created key", async () => {
    const payload = { name: "key1", algorithm: "hmac-md5", key: "" };
    const { fetch, calls } = mockFetch(() => json({ id: "abc", ...payload }, 201));
    const client = new PowerDnsClient({ fetch });
    const created = await client.createTSIGKey("localhost", payload);
    expect(created.id).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("deleteZone resolves with no payload on 204", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new PowerDnsClient({ fetch });
    await expect(client.deleteZone("localhost", "example.com.")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/servers/localhost/zones/example.com.");
  });

  test("patchZone sends a PATCH body with rrsets", async () => {
    const zone = {
      rrsets: [
        { name: "www.example.com.", type: "A", ttl: 60, changetype: "REPLACE", records: [{ content: "1.2.3.4" }] },
      ],
    };
    const { fetch, calls } = mockFetch(() => empty());
    const client = new PowerDnsClient({ fetch });
    await client.patchZone("localhost", "example.com.", zone);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(zone);
  });

  test("axfrExportZone returns the raw zone text", async () => {
    const axfr = "example.com. 3600 IN SOA ns1. hostmaster. 1 2 3 4 5";
    const { fetch } = mockFetch(() => new Response(axfr, { status: 200 }));
    const client = new PowerDnsClient({ fetch });
    const exported = await client.axfrExportZone("localhost", "example.com.");
    expect(exported).toBe(axfr);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new PowerDnsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listZones("localhost")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "backend down" }, 503));
    const client = new PowerDnsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "backend down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Unauthorized" }, 401));
    const client = new PowerDnsClient({ fetch, maxRetries: 3 });
    await expect(client.getConfig("localhost")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PowerDnsClient({ fetch, maxRetries: 0 });
    await expect(client.listServers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PowerDnsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new PowerDnsClient({ baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("blocks path traversal in the request path", () => {
    const client = new PowerDnsClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("/../..//evil.test/x")).toThrow("Path traversal blocked");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new PowerDnsClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listServers()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsafe path parameters", () => {
    const client = new PowerDnsClient();
    expect(() => client.listServer("..")).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected_key: true }).success).toBe(false);
    }
  });

  test("list_servers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "localhost" }]));
    const tools = createMcpTools(new PowerDnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_servers");
    if (!tool) {
      throw new Error("list_servers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"localhost\"}]");
  });

  test("get_stats handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "no such statistic" }, 422));
    const server = createMcpServer(new PowerDnsClient({ fetch }));
    const invalid = await server.callTool("get_stats", { server_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_stats", { server_id: "localhost", statistic: "nope" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("modify_metadata handler sends the metadata body", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "ALLOW-AXFR-FROM", metadata: ["192.0.2.1"] }));
    const server = createMcpServer(new PowerDnsClient({ fetch }));
    const result = await server.callTool("modify_metadata", {
      server_id: "localhost",
      zone_id: "example.com.",
      metadata_kind: "ALLOW-AXFR-FROM",
      metadata: { kind: "ALLOW-AXFR-FROM", metadata: ["192.0.2.1"] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/v1/servers/localhost/zones/example.com./metadata/ALLOW-AXFR-FROM"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ kind: "ALLOW-AXFR-FROM", metadata: ["192.0.2.1"] });
  });

  test("no-content handlers report ok", async () => {
    const { fetch } = mockFetch(() => empty());
    const server = createMcpServer(new PowerDnsClient({ fetch }));
    const result = await server.callTool("notify_zone", { server_id: "localhost", zone_id: "example.com." });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new PowerDnsClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
