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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /data",
      "GET /data/hmda",
      "GET /data/hmda/concept/{concept}",
      "GET /data/hmda/slice/{slice}",
      "GET /data/hmda/slice/{slice}/metadata",
      "GET /data/{dataset}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDatasets requests /data and decodes the dataset list", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "hmda" }, { name: "complaints" }]));
    const client = new OrchidClient({ fetch });
    const datasets = await client.getDatasets();
    expect(datasets).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.consumerfinance.gov/data");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDatasetHmda hits /data/hmda", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hmda", description: "mortgage" }));
    const client = createClient({ fetch });
    const meta = await client.getDatasetHmda();
    expect(meta.name).toBe("hmda");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/data/hmda");
  });

  test("getConceptHmda escapes the concept path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "loan amount" }));
    const client = new OrchidClient({ fetch });
    await client.getConceptHmda("loan amount/rate");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/hmda/concept/loan%20amount%2Frate");
  });

  test("querySliceHmda forwards every slice query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 2, size: 2 }));
    const client = new OrchidClient({ fetch });
    const result = await client.querySliceHmda("lars", {
      select: "loan_amount,state",
      where: "state = 'CA'",
      group: "state",
      limit: 10,
      offset: 5,
      orderBy: "loan_amount DESC",
      callback: "cb",
    });
    expect(result).toEqual({ total: 2, size: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/hmda/slice/lars");
    expect(url.searchParams.get("$select")).toBe("loan_amount,state");
    expect(url.searchParams.get("$where")).toBe("state = 'CA'");
    expect(url.searchParams.get("$group")).toBe("state");
    expect(url.searchParams.get("$limit")).toBe("10");
    expect(url.searchParams.get("$offset")).toBe("5");
    expect(url.searchParams.get("$orderBy")).toBe("loan_amount DESC");
    expect(url.searchParams.get("$callback")).toBe("cb");
  });

  test("querySliceHmda omits undefined parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 0, size: 0 }));
    const client = new OrchidClient({ fetch });
    await client.querySliceHmda("lars");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("getSliceMetadataHmda and getDataset hit the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lars" }));
    const client = new OrchidClient({ fetch });
    await client.getSliceMetadataHmda("lars");
    await client.getDataset("hmda");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/data/hmda/slice/lars/metadata");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/data/hmda");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ name: "hmda" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const datasets = await client.getDatasets();
    expect(datasets).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDatasets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDataset("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDatasets()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDatasets({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/data")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getDatasets()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /data",
      "GET /data/hmda",
      "GET /data/hmda/concept/{concept}",
      "GET /data/hmda/slice/{slice}",
      "GET /data/hmda/slice/{slice}/metadata",
      "GET /data/{dataset}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_datasets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ name: "hmda" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_datasets");
    if (!tool) {
      throw new Error("get_datasets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"hmda\"}]");
  });

  test("query_slice_hmda validates input and forwards params", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 1, size: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_slice_hmda", { slice: "lars", limit: -1 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("query_slice_hmda", { slice: "lars", limit: 3, select: "state" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$limit")).toBe("3");
    expect(url.searchParams.get("$select")).toBe("state");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_dataset_hmda", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
