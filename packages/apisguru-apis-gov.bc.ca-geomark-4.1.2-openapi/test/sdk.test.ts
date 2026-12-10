import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /geomarks/copy",
      "POST /geomarks/new",
      "GET /geomarks/{geomarkId}.{fileFormatExtension}",
      "GET /geomarks/{geomarkId}/boundingBox.{fileFormatExtension}",
      "GET /geomarks/{geomarkId}/feature.{fileFormatExtension}",
      "GET /geomarks/{geomarkId}/parts.{fileFormatExtension}",
      "GET /geomarks/{geomarkId}/point.{fileFormatExtension}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getGeomark fills path parameters and forwards the srid query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gm-abc", area: 12.5 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getGeomark("gm-abc", "json", { srid: 3005 });
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ id: "gm-abc", area: 12.5 });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://apps.gov.bc.ca");
    expect(url.pathname).toBe("/pub/geomark/geomarks/gm-abc.json");
    expect(url.searchParams.get("srid")).toBe("3005");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getBoundingBox, getFeature, getParts and getPoint hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch });
    await client.getBoundingBox("gm-1", "geojson");
    await client.getFeature("gm-1", "kml");
    await client.getParts("gm-1", "wkt");
    await client.getPoint("gm-1", "gpkg");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/pub/geomark/geomarks/gm-1/boundingBox.geojson",
      "/pub/geomark/geomarks/gm-1/feature.kml",
      "/pub/geomark/geomarks/gm-1/parts.wkt",
      "/pub/geomark/geomarks/gm-1/point.gpkg",
    ]);
    expect(calls.every((call) => new URL(call.url).searchParams.get("srid") === null)).toBe(true);
  });

  test("copyGeomark repeats geomarkUrl for every source and sends a POST", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.copyGeomark({
      geomarkUrl: ["https://apps.gov.bc.ca/pub/geomark/geomarks/gm-a", "gm-b"],
      resultFormat: "json",
      allowOverlap: true,
      bufferMetres: 10,
    });
    expect(result.status).toBe(200);
    expect(result.data).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/geomark/geomarks/copy");
    expect(url.searchParams.getAll("geomarkUrl")).toEqual([
      "https://apps.gov.bc.ca/pub/geomark/geomarks/gm-a",
      "gm-b",
    ]);
    expect(url.searchParams.get("allowOverlap")).toBe("true");
    expect(url.searchParams.get("bufferMetres")).toBe("10");
    expect(calls[0]?.method).toBe("POST");
  });

  test("createGeomark form-encodes fields into the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "gm-new" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createGeomark({ body: "POINT(1 2)", format: "wkt", srid: 4326, multiple: true });
    expect(result.data).toEqual({ id: "gm-new" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("body")).toBe("POINT(1 2)");
    expect(form.get("format")).toBe("wkt");
    expect(form.get("srid")).toBe("4326");
    expect(form.get("multiple")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "gm-ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGeomark("gm-ok", "json")).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFeature("gm-x", "json").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "The geomark could not be found." }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getGeomark("gm-missing", "json")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getParts("gm-1", "json")).rejects.toThrow("Malformed JSON response");
  });

  test("returns non-JSON payloads as text", async () => {
    const { fetch } = mockFetch(
      () => new Response("<geomark/>", { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getGeomark("gm-1", "xml");
    expect(result.contentType).toBe("application/xml");
    expect(result.data).toBe("<geomark/>");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/geomark" });
    expect(() => client.buildUrl("/geomarks/new")).toThrow("Unsupported protocol");
    const ok = new OrchidClient();
    await expect(ok.getGeomark("", "json")).rejects.toThrow('Missing path parameter "geomarkId"');
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPoint("gm-1", "json", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("sanitizes CRLF header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "evil\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getGeomark("gm-1", "json")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_geomark handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json({ id: "gm-abc" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_geomark");
    if (!tool) {
      throw new Error("get_geomark tool missing");
    }
    const result = await tool.handler({ geomarkId: "gm-abc", fileFormatExtension: "json", srid: 3005 });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.status).toBe(200);
    expect(parsed.data).toEqual({ id: "gm-abc" });
  });

  test("create_geomark validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "No Polygon provided" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_geomark", { body: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_geomark", { body: "POINT(0 0)", format: "wkt" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("copy_geomark handler forwards a single geomarkUrl", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("copy_geomark", { geomarkUrl: "gm-source" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.getAll("geomarkUrl")).toEqual(["gm-source"]);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
