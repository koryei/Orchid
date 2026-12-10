import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, HaloMetadataClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

function specEndpoints(): string[] {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-haloapi.com-metadata-1.0-swagger.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(specEndpoints());
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HaloMetadataClient", () => {
  test("halo5Maps hits the metadata path and decodes a JSON array", async () => {
    const payload = [{ name: "Truth", id: "abc" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HaloMetadataClient({ fetch });
    await expect(client.halo5Maps()).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.haloapi.com/metadata/h5/metadata/maps");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and Accept-Language header", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.halo5Weapons({ language: "fr" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("fr");
  });

  test("supports query-parameter key placement", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new HaloMetadataClient({ fetch, apiKey: "q-key", apiKeyPlacement: "query" });
    await client.halo5Skulls();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("subscription-key")).toBe("q-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("encodes path parameters and forwards startAt paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "map-1" }));
    const client = new HaloMetadataClient({ fetch });
    await client.halo5MapVariant("map/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/h5/metadata/map-variants/map%2F1");

    await client.haloWars2Cards({ startAt: 200 });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe("/metadata/hw2/cards");
    expect(url.searchParams.get("startAt")).toBe("200");
  });

  test("rejects an empty path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new HaloMetadataClient({ fetch });
    await expect(client.halo5GameVariant("")).rejects.toThrow("Missing path parameter: id");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new HaloMetadataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.halo5Medals()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HaloMetadataClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.halo5Playlists().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new HaloMetadataClient({ fetch, maxRetries: 3 });
    await expect(client.halo5Enemies()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new HaloMetadataClient({ fetch, maxRetries: 0 });
    await expect(client.haloWars2Techs()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HaloMetadataClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.halo5Vehicles({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() => new HaloMetadataClient({ baseUrl: "ftp://example.test" }).buildUrl("/hw2/maps")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new HaloMetadataClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.halo5Seasons()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(specEndpoints());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("halo5Maps handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ name: "Empire" }]));
    const tools = createMcpTools(new HaloMetadataClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "halo5Maps");
    if (!tool) {
      throw new Error("halo5Maps tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"Empire\"}]");
  });

  test("item tool validates its id and forwards it to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "pack-1" }));
    const server = createMcpServer(new HaloMetadataClient({ fetch }));
    const invalid = await server.callTool("halo5RequisitionPack", { id: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("halo5RequisitionPack", { id: "pack-1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/metadata/h5/metadata/requisition-packs/pack-1");
  });

  test("reports HTTP failures as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new HaloMetadataClient({ fetch }));
    const failure = await server.callTool("haloWars2Maps", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new HaloMetadataClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
