import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenTargetsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const BASE = "https://platform-api.opentargets.io";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(31);
    expect(keys).toContain("GET /platform/public/utils/ping");
    expect(keys).toContain("POST /platform/public/evidence/filter");
    expect(keys).toContain("GET /platform/private/drug/{DRUG_ID}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpenTargetsClient", () => {
  test("getVersion and getPing hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ping") ? json({ ping: "pong" }) : json({ version: "19.02.1" })
    );
    const client = new OpenTargetsClient({ fetch });
    expect(await client.getVersion()).toEqual({ version: "19.02.1" });
    expect(await client.getPing()).toEqual({ ping: "pong" });
    expect(calls.map((call) => call.url)).toEqual([
      `${BASE}/platform/public/utils/version`,
      `${BASE}/platform/public/utils/ping`,
    ]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSearch forwards q, size, from and filter as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ id: "ENSG00000167207" }] }));
    const client = createClient({ fetch });
    const result = await client.getSearch({ q: "NOD2", size: "1", from: "0", filter: "target" });
    expect(result).toEqual({ data: [{ id: "ENSG00000167207" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/platform/public/search");
    expect(url.searchParams.get("q")).toBe("NOD2");
    expect(url.searchParams.get("size")).toBe("1");
    expect(url.searchParams.get("filter")).toBe("target");
  });

  test("getDiseaseById encodes the path parameter and getDrugByID sets the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "EFO_0003767" }));
    const client = new OpenTargetsClient({ fetch });
    await client.getDiseaseById("EFO_0003767");
    await client.getDrugByID("CHEMBL1201583", { drug_id: "CHEMBL1201583" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/platform/private/disease/EFO_0003767");
    const drugUrl = new URL(calls[1]?.url ?? "");
    expect(drugUrl.pathname).toBe("/platform/private/drug/CHEMBL1201583");
    expect(drugUrl.searchParams.get("drug_id")).toBe("CHEMBL1201583");
  });

  test("postAssociationFilter sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ accepted: true }));
    const client = new OpenTargetsClient({ fetch });
    const payload = { target: ["ENSG00000094755"], disease: ["EFO_0003767"] };
    expect(await client.postAssociationFilter(payload)).toEqual({ accepted: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/platform/public/association/filter");
  });

  test("getEvidenceFilter maps typed query fields onto the wire parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OpenTargetsClient({ fetch });
    await client.getEvidenceFilter({ target: "ENSG00000167207", disease: "EFO_0003767", size: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/platform/public/evidence/filter");
    expect(url.searchParams.get("target")).toBe("ENSG00000167207");
    expect(url.searchParams.get("disease")).toBe("EFO_0003767");
    expect(url.searchParams.get("size")).toBe("5");
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OpenTargetsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTargetByENSGID("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTargetByENSGID("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/platform/private/eco/{ECO_ID}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() =>
      new OpenTargetsClient({ baseUrl: "ftp://example.test" }).buildUrl("/platform/swagger")
    ).toThrow("Unsupported protocol");
    expect(
      new OpenTargetsClient({ baseUrl: "https://example.test/api/" })
        .buildUrl("/platform/swagger")
        .toString()
    ).toBe("https://example.test/api/platform/swagger");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ping: "pong" })
    );
    const client = new OpenTargetsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPing()).resolves.toEqual({ ping: "pong" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OpenTargetsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OpenTargetsClient({ fetch, maxRetries: 3 });
    await expect(client.getDiseaseById("EFO_0000000")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OpenTargetsClient({ fetch, maxRetries: 0 });
    await expect(client.getPing()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and honours the caller abort signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new OpenTargetsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getPing({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OpenTargetsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getPing()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_ping handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ping: "pong" }));
    const tools = createMcpTools(new OpenTargetsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_ping");
    if (!tool) {
      throw new Error("get_ping tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ping\":\"pong\"}");
  });

  test("get_disease_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new OpenTargetsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_disease_by_id", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_disease_by_id", { disease: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_disease_by_id", { disease: "EFO_0003767" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_evidence_filter forwards its JSON body through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OpenTargetsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_evidence_filter");
    if (!tool) {
      throw new Error("post_evidence_filter tool missing");
    }
    const result = await tool.handler({ body: { disease: ["EFO_0003767"] } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("{\"disease\":[\"EFO_0003767\"]}");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OpenTargetsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-opentargets.io-19.02.1-openapi");
  });
});
