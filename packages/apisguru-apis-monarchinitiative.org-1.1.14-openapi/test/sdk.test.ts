import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BioLinkClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

function mockFetch(
  responder: (call: Recorded) => { status?: number; body?: string; headers?: Record<string, string> }
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetch: FetchLike = async (input, init) => {
    const call: Recorded = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    const result = responder(call);
    return new Response(result.body ?? "", {
      status: result.status ?? 200,
      headers: { "Content-Type": "application/json", ...(result.headers ?? {}) },
    });
  };
  return { fetch, calls };
}

describe("SDK_ENDPOINTS", () => {
  test("covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(168);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(168);
  });

  test("includes representative non-GET operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("POST /mme/disease")).toBe(true);
    expect(keys.has("PUT /variation/set/{id}")).toBe(true);
    expect(keys.has("DELETE /variation/set/{id}")).toBe(true);
    expect(keys.has("GET /ontology/term/{id}")).toBe(true);
  });
});

describe("BioLinkClient.buildUrl", () => {
  test("interpolates path parameters and encodes them", () => {
    const client = new BioLinkClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/bioentity/gene/{id}/diseases", { id: "NCBIGene:4750" });
    expect(url.pathname).toBe("/api/bioentity/gene/NCBIGene%3A4750/diseases");
  });

  test("repeats array query parameters and skips empty values", () => {
    const client = new BioLinkClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl(
      "/bioentity/{id}",
      { id: "HP:0000118" },
      { slim: ["a", "b"], rows: 5, q: "", direct: false }
    );
    expect(url.searchParams.getAll("slim")).toEqual(["a", "b"]);
    expect(url.searchParams.get("rows")).toBe("5");
    expect(url.searchParams.get("direct")).toBe("false");
    expect(url.searchParams.has("q")).toBe(false);
  });

  test("throws when a path parameter is missing", () => {
    const client = new BioLinkClient();
    expect(() => client.buildUrl("/ontology/term/{id}")).toThrow(/Missing required path parameter/);
  });

  test("rejects path traversal values", () => {
    const client = new BioLinkClient();
    expect(() => client.buildUrl("/ontology/term/{id}", { id: "../../secrets" })).toThrow(
      /Unsafe path parameter/
    );
  });

  test("rejects non-http protocols", () => {
    const client = new BioLinkClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/x")).toThrow(/Unsupported protocol/);
  });
});

describe("BioLinkClient requests", () => {
  test("performs a GET with path parameters", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: JSON.stringify({ id: "HP:0000118" }) }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch });
    const result = await client.call("get_ontology_term", { path: { id: "HP:0000118" } });
    expect(result).toEqual({ id: "HP:0000118" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://example.test/api/ontology/term/HP%3A0000118");
    expect(calls[0]?.headers["accept"]).toBe("application/json");
  });

  test("sends JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: JSON.stringify({ score: 0.5 }) }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch });
    const result = await client.compareSimilarity({ query_ids: ["a"], reference_ids: ["b"] });
    expect(result).toEqual({ score: 0.5 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ query_ids: ["a"], reference_ids: ["b"] });
  });

  test("retries 503 responses then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? { status: 503, body: "unavailable" } : { body: "[]" };
    });
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch, baseDelayMs: 1 });
    const result = await client.datasets();
    expect(result).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1
        ? { status: 429, body: "slow down", headers: { "Retry-After": "0" } }
        : { body: JSON.stringify({ ok: true }) };
    });
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch, baseDelayMs: 1 });
    expect(await client.variantSets()).toEqual({ ok: true });
    expect(calls.length).toBe(2);
  });

  test("throws ApiError on non-retryable status", async () => {
    const { fetch } = mockFetch(() => ({ status: 404, body: JSON.stringify({ error: "missing" }) }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch, maxRetries: 0 });
    const error = await client
      .call("get_ontology_term", { path: { id: "HP:0000001" } })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: "missing" });
  });

  test("aborts via caller signal", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const controller = new AbortController();
    const client = new BioLinkClient({
      baseUrl: "https://example.test/api",
      fetch,
      maxRetries: 0,
      timeoutMs: 5_000,
    });
    const pending = client.call("get_metadata_for_datasets", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/);
  });

  test("rejects CRLF in header values", async () => {
    const { fetch } = mockFetch(() => ({ body: "{}" }));
    const client = new BioLinkClient({
      baseUrl: "https://example.test/api",
      fetch,
      headers: { "X-Bad": "a\r\nb" },
    });
    await expect(client.datasets()).rejects.toThrow(/CRLF/);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict schema", () => {
    expect(MCP_TOOLS.length).toBe(168);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toMatch(/^(GET|POST|PUT|DELETE)$/);
    }
  });

  test("validates required path parameters", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "get_ontology_term");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: { id: "HP:0000118" } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ path: { id: "x" }, extra: 1 }).success).toBe(false);
  });

  test("rejects unknown enum values", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "get_edge_resource");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ path: { id: "x" }, query: { direction: "SIDEWAYS" } }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ path: { id: "x" }, query: { direction: "OUTGOING" } }).success).toBe(
      true
    );
  });

  test("callTool routes by name and executes the SDK", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: JSON.stringify([1, 2, 3]) }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch });
    const server = createMcpServer(client);
    const ok = await server.callTool("get_metadata_for_datasets", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("[1,2,3]");
    expect(calls[0]?.url).toBe("https://example.test/api/metadata/datasets");
    const missing = await server.callTool("nope", {});
    expect(missing.isError).toBe(true);
  });

  test("callTool surfaces validation errors as tool errors", async () => {
    const { fetch } = mockFetch(() => ({ body: "{}" }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch });
    const server = createMcpServer(client);
    const bad = await server.callTool("get_ontology_term", {});
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain("path");
  });

  test("callTool reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => ({ status: 500, body: "boom" }));
    const client = new BioLinkClient({ baseUrl: "https://example.test/api", fetch, maxRetries: 0 });
    const server = createMcpServer(client);
    const failed = await server.callTool("get_ontology_term", { path: { id: "HP:0000001" } });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("500");
  });

  test("listTools returns name, description and schema", () => {
    const listed = MCP_SERVER.listTools();
    expect(listed.length).toBe(168);
    expect(listed.every((t) => t.name.length > 0 && t.description.length > 0)).toBe(true);
  });
});
