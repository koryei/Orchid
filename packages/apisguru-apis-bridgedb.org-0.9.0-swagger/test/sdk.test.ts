import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  formatBatch,
  formatIdentifierBatch,
  parseTabDelimited,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain", ...headers },
  });
}

const EXPECTED = [
  "GET /{organism}/attributeSearch/{query}",
  "GET /{organism}/attributeSet",
  "GET /{organism}/attributes/{systemCode}/{identifier}",
  "GET /{organism}/isFreeSearchSupported",
  "GET /{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}",
  "GET /{organism}/properties",
  "GET /{organism}/search/{query}",
  "GET /{organism}/sourceDataSources",
  "GET /{organism}/targetDataSources",
  "GET /{organism}/xrefExists/{systemCode}/{identifier}",
  "GET /{organism}/xrefs/{systemCode}/{identifier}",
  "POST /{organism}/xrefsBatch",
  "POST /{organism}/xrefsBatch/{systemCode}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("xrefs builds the path, encodes segments and forwards the dataSource filter", async () => {
    const { fetch, calls } = mockFetch(() => text("En\tENSG00000122375\tEnsembl\nL\t22375\tEntrez Gene"));
    const client = new OrchidClient({ fetch });
    const result = await client.xrefs("Homo sapiens", "En", "ENSG/0001", { dataSource: "L" });
    expect(result).toContain("ENSG00000122375");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://webservice.bridgedb.org/Homo%20sapiens/xrefs/En/ENSG%2F0001?dataSource=L"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("text/plain");
  });

  test("search and attributeSearch send their query parameters", async () => {
    const { fetch, calls } = mockFetch(() => text(""));
    const client = createClient({ fetch });
    await client.search("Human", "1234", { limit: 5 });
    await client.attributeSearch("Human", "kinase", { limit: 2, attrName: "Symbol" });
    expect(calls[0]?.url).toBe("https://webservice.bridgedb.org/Human/search/1234?limit=5");
    expect(calls[1]?.url).toBe(
      "https://webservice.bridgedb.org/Human/attributeSearch/kinase?limit=2&attrName=Symbol"
    );
  });

  test("every read helper targets its own path", async () => {
    const { fetch, calls } = mockFetch(() => text("ok"));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.attributeSet("Human");
    await client.attributes("Human", "En", "ENSG1", { attrName: "Chromosome" });
    await client.isFreeSearchSupported("Human");
    await client.isMappingSupported("Human", "En", "L");
    await client.properties("Human");
    await client.sourceDataSources("Human");
    await client.targetDataSources("Human");
    await client.xrefExists("Human", "L", "1234");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}${new URL(call.url).search}`)).toEqual([
      "GET /root/Human/attributeSet",
      "GET /root/Human/attributes/En/ENSG1?attrName=Chromosome",
      "GET /root/Human/isFreeSearchSupported",
      "GET /root/Human/isMappingSupported/En/L",
      "GET /root/Human/properties",
      "GET /root/Human/sourceDataSources",
      "GET /root/Human/targetDataSources",
      "GET /root/Human/xrefExists/L/1234",
    ]);
  });

  test("batch POSTs serialize textual bodies", async () => {
    const { fetch, calls } = mockFetch(() => text("En\tENSG1"));
    const client = new OrchidClient({ fetch });
    await client.xrefsBatch("Human", [
      { id: "17716", systemCode: "L" },
      { id: "17717", systemCode: "L" },
    ]);
    await client.xrefsBatchBySource("Human", "En", ["ENSMUSG1", "ENSMUSG2"], { dataSource: "L" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://webservice.bridgedb.org/Human/xrefsBatch");
    expect(calls[0]?.body).toBe("17716\tL\n17717\tL");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(calls[1]?.url).toBe("https://webservice.bridgedb.org/Human/xrefsBatch/En?dataSource=L");
    expect(calls[1]?.body).toBe("ENSMUSG1\nENSMUSG2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? text("slow down", 429, { "Retry-After": "0" }) : text("true")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.xrefExists("Human", "L", "1")).resolves.toBe("true");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => text("down", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.properties("Human").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => text("bad organism", 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.attributeSet("Nope")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects invalid protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Human/properties")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => text("ok"));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.properties("Human")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.properties("Human", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("parseTabDelimited and batch formatters handle BridgeDb payloads", () => {
    expect(parseTabDelimited("En\tENSG1\tEnsembl\n\nL\t1\tEntrez")).toEqual([
      ["En", "ENSG1", "Ensembl"],
      ["L", "1", "Entrez"],
    ]);
    expect(formatBatch([{ id: "1", systemCode: "L" }])).toBe("1\tL");
    expect(formatBatch("raw\ttabs")).toBe("raw\ttabs");
    expect(formatIdentifierBatch(["a", "b"])).toBe("a\nb");
    expect(formatIdentifierBatch("a\nb")).toBe("a\nb");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("xrefs tool executes the SDK call and returns parsed rows", async () => {
    const { fetch, calls } = mockFetch(() => text("En\tENSG1\tEnsembl"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "xrefs");
    if (!tool) {
      throw new Error("xrefs tool missing");
    }
    const result = await tool.handler({ organism: "Human", systemCode: "En", identifier: "ENSG1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([["En", "ENSG1", "Ensembl"]]));
    expect(calls[0]?.url).toBe("https://webservice.bridgedb.org/Human/xrefs/En/ENSG1");
  });

  test("xrefs_batch_by_source handler posts identifiers and validates input", async () => {
    const { fetch, calls } = mockFetch(() => text("En\tENSG1"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("xrefs_batch_by_source", { organism: "Human", systemCode: "En", identifiers: [] });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("xrefs_batch_by_source", {
      organism: "Human",
      systemCode: "En",
      identifiers: ["ENSG1"],
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("ENSG1");
    expect(calls[0]?.url).toBe("https://webservice.bridgedb.org/Human/xrefsBatch/En");
  });

  test("HTTP failures are reported as tool errors and unknown tools error", async () => {
    const { fetch } = mockFetch(() => text("missing", 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("properties", { organism: "Human" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
  });
});
