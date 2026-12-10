import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers all 30 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /Metadata/SampleType/Barcode/{TCGA_Barcode}");
    expect(keys).toContain("GET /Samples/miRSeq");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("cohorts hits /Metadata/Cohorts and serializes array params", async () => {
    const payload = [{ cohort: "ACC", description: "Adrenocortical carcinoma" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.cohorts({ cohort: ["ACC", "BRCA"], format: "json" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/Metadata/Cohorts");
    expect(url.searchParams.get("cohort")).toBe("ACC,BRCA");
    expect(url.searchParams.get("format")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sampleTypeByBarcode fills and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ sample_type: "TP" }));
    const client = createClient({ fetch });
    await client.sampleTypeByBarcode("TCGA-GF-A4EO-06");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/Metadata/SampleType/Barcode/TCGA-GF-A4EO-06");
  });

  test("sampleTypeByCode joins list path params and sampleTypeByShortLetterCode encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.sampleTypeByCode(["01", "02"]);
    await client.sampleTypeByShortLetterCode(["TP", "NB"]);
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe("/api/v1/Metadata/SampleType/Code/01,02");
    expect(second.pathname).toBe("/api/v1/Metadata/SampleType/ShortLetterCode/TP,NB");
  });

  test("rejects path values containing CRLF", () => {
    const client = new OrchidClient();
    expect(() => client.sampleTypeByBarcode("TCGA\r\nX-Injected: 1")).toThrow("Invalid path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.heartBeat()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.dates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.patients()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sampleTypes()).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies for non-JSON payloads", async () => {
    const { fetch } = mockFetch(() => new Response("cohort\tgene\nACC\tTP53", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.featureTable({ format: "tsv" })).resolves.toBe("cohort\tgene\nACC\tTP53");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.mirSeqSamples({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and escaping paths", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/Metadata/Dates")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("/../admin")).toThrow("SSRF blocked");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("metadata_heart_beat handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "metadata_heart_beat");
    if (!tool) {
      throw new Error("metadata_heart_beat tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"ok\"}");
  });

  test("path-parameter tool forwards the barcode and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ sample_type: "TP" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("metadata_sample_type_barcode", {
      tcga_barcode: "TCGA-GF-A4EO-06",
      format: "json",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/Metadata/SampleType/Barcode/TCGA-GF-A4EO-06");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("metadata_counts", { page_size: 5000 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("metadata_counts", { cohort: "ACC" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
