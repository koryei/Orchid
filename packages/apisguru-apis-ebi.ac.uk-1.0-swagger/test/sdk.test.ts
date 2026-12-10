import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CrossbarClient,
  ENDPOINT_PARAMS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, paramsSchema } from "../src/mcp";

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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /activities",
      "GET /assays",
      "GET /drugs",
      "GET /efo",
      "GET /hpo",
      "GET /intact",
      "GET /molecules",
      "GET /proteins",
      "GET /pubchem/bioassays",
      "GET /pubchem/bioassays/sids",
      "GET /pubchem/compounds",
      "GET /pubchem/substances",
      "GET /targets",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("declares documented query parameters for every operation", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const specs = ENDPOINT_PARAMS[endpoint.operationId] ?? [];
      expect(specs.length).toBeGreaterThan(0);
      expect(specs.some((s) => s.name === "limit")).toBe(true);
      expect(specs.some((s) => s.name === "page")).toBe(true);
    }
  });
});

describe("CrossbarClient", () => {
  test("getProteins forwards array parameters and paging", async () => {
    const payload = { proteins: [{ accession: "A0A023GRW5" }], pageMeta: { currentPage: 0, limit: 5 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CrossbarClient({ fetch });
    const result = await client.getProteins({ accession: ["A0A023GRW5", "P12345"], taxId: [9606], limit: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.ebi.ac.uk");
    expect(url.pathname).toBe("/Tools/crossbar/proteins");
    expect(url.searchParams.getAll("accession")).toEqual(["A0A023GRW5", "P12345"]);
    expect(url.searchParams.getAll("taxId")).toEqual(["9606"]);
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("getActivities sends a scalar pchemblValue and omits undefined params", async () => {
    const { fetch, calls } = mockFetch(() => json({ activities: [], pageMeta: {} }));
    const client = createClient({ fetch });
    await client.getActivities({ pchemblValue: 6.5, assayChemblId: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Tools/crossbar/activities");
    expect(url.searchParams.get("pchemblValue")).toBe("6.5");
    expect(url.searchParams.has("assayChemblId")).toBe(false);
  });

  test("getAssays honours a custom baseUrl for every operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ assays: [], pageMeta: {} }));
    const client = new CrossbarClient({ fetch, baseUrl: "https://example.test/api" });
    await client.getAssays({ assayType: ["binding"], page: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/assays");
    expect(url.searchParams.get("assayType")).toBe("binding");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("routes every endpoint method to its documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ pageMeta: {} }));
    const client = new CrossbarClient({ fetch });
    await client.getDrugs();
    await client.getEfo();
    await client.getHpo();
    await client.getIntact();
    await client.getMolecules();
    await client.getBioassays();
    await client.getBioassaySids({ outcome: "active" });
    await client.getCompounds();
    await client.getSubstances();
    await client.getTargets();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/Tools/crossbar/drugs",
      "/Tools/crossbar/efo",
      "/Tools/crossbar/hpo",
      "/Tools/crossbar/intact",
      "/Tools/crossbar/molecules",
      "/Tools/crossbar/pubchem/bioassays",
      "/Tools/crossbar/pubchem/bioassays/sids",
      "/Tools/crossbar/pubchem/compounds",
      "/Tools/crossbar/pubchem/substances",
      "/Tools/crossbar/targets",
    ]);
  });

  test("rejects unknown query parameters", () => {
    const client = new CrossbarClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/targets", { bogus: "x" }, "getTargetsUsingGET")).toThrow(
      'Unknown query parameter "bogus"'
    );
  });

  test("rejects wrongly typed query parameters", () => {
    const client = new CrossbarClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/targets", { limit: 1.5 }, "getTargetsUsingGET")).toThrow(
      "limit must be an integer"
    );
    expect(() => client.buildUrl("/targets", { accession: 5 }, "getTargetsUsingGET")).toThrow(
      "accession must be an array"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ pageMeta: {} })
    );
    const client = new CrossbarClient({ fetch, baseDelayMs: 1 });
    await expect(client.getTargets()).resolves.toEqual({ pageMeta: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new CrossbarClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTargets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "Not Found" }, 404));
    const client = new CrossbarClient({ fetch, maxRetries: 3 });
    await expect(client.getEfo({ label: ["asthma"] })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CrossbarClient({ fetch, maxRetries: 0 });
    await expect(client.getHpo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CrossbarClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getIntact({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const client = new CrossbarClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/targets")).toThrow("Unsupported protocol");
    const https = new CrossbarClient({ baseUrl: "https://example.test" });
    expect(() => https.buildUrl("https://evil.test/targets")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CrossbarClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getTargets()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("call() rejects unknown operationIds", async () => {
    const client = new CrossbarClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("nopeUsingGET")).rejects.toThrow("Unknown operation: nopeUsingGET");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description).toContain(tool.path);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_chembl_targets handler executes the SDK call and forwards params", async () => {
    const payload = { targets: [{ accession: "P12345", target_chembl_id: "CHEMBL1" }], pageMeta: {} };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new CrossbarClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_chembl_targets");
    if (!tool) {
      throw new Error("get_chembl_targets tool missing");
    }
    const result = await tool.handler({ accession: ["P12345"], limit: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Tools/crossbar/targets");
    expect(url.searchParams.getAll("accession")).toEqual(["P12345"]);
  });

  test("handlers validate input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ pageMeta: {} }));
    const server = createMcpServer(new CrossbarClient({ fetch }));
    const invalid = await server.callTool("get_proteins", { taxId: ["human"] });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_proteins", { gene: ["TP53"], page: 1 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("gene")).toBe("TP53");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new CrossbarClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_pubchem_compounds", { cid: ["2244"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CrossbarClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("paramsSchema is strict per operation", () => {
    const schema = paramsSchema("getBioassaysUsingGET_1");
    expect(schema.safeParse({ outcome: "active", limit: 5 }).success).toBe(true);
    expect(schema.safeParse({ unknown: 1 }).success).toBe(false);
    expect(schema.safeParse({ limit: "5" }).success).toBe(false);
  });
});
