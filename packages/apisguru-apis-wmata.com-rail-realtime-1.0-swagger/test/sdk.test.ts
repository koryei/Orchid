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

const SAMPLE = {
  Trains: [
    {
      Car: "6",
      Destination: "SilvrSpg",
      DestinationCode: "B08",
      DestinationName: "Silver Spring",
      Group: "1",
      Line: "RD",
      LocationCode: "A01",
      LocationName: "Metro Center",
      Min: "3",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /GetPrediction/{StationCodes}",
      "GET /json/GetPrediction/{StationCodes}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPredictionJson decodes the Trains envelope and hits the JSON path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.getPredictionJson({ stationCodes: "A01" });
    expect(result.Trains).toHaveLength(1);
    expect(result.Trains[0]?.DestinationName).toBe("Silver Spring");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.wmata.com/StationPrediction.svc/json/GetPrediction/A01"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("comma-separated station codes stay in a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Trains: [] }));
    const client = createClient({ fetch });
    await client.getPredictionJson({ stationCodes: "A01,B03" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/StationPrediction.svc/json/GetPrediction/A01,B03");
  });

  test("getPrediction returns raw XML text and sends the API key header", async () => {
    const xml = "<AIMPredictionResp><Trains /></AIMPredictionResp>";
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "text/xml" } })
    );
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const text = await client.getPrediction({ stationCodes: "All" });
    expect(text).toBe(xml);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/StationPrediction.svc/GetPrediction/All");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.headers.get("api_key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("text/xml");
  });

  test("per-call apiKey overrides the client key and custom baseUrl is honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Trains: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client" });
    await client.getPredictionJson({ stationCodes: "B03", apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/GetPrediction/B03");
    expect(url.searchParams.get("api_key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPredictionJson({ stationCodes: "All" })).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPredictionJson({ stationCodes: "All" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPredictionJson({ stationCodes: "All" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPredictionJson({ stationCodes: "All" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects empty station codes and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    await expect(client.getPredictionJson({ stationCodes: "  " })).rejects.toThrow(
      "stationCodes must not be empty"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getPredictionJson({ stationCodes: "All" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /GetPrediction/{StationCodes}",
      "GET /json/GetPrediction/{StationCodes}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ stationCodes: "" }).success).toBe(false);
    }
  });

  test("get_prediction_json handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_prediction_json");
    if (!tool) {
      throw new Error("get_prediction_json tool missing");
    }
    const result = await tool.handler({ stationCodes: "A01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE));
  });

  test("get_prediction_xml handler returns the XML payload", async () => {
    const xml = "<AIMPredictionResp />";
    const { fetch } = mockFetch(() => new Response(xml, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_prediction_xml");
    if (!tool) {
      throw new Error("get_prediction_xml tool missing");
    }
    const result = await tool.handler({ stationCodes: "All" });
    expect(result.content[0]?.text).toBe(xml);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_prediction_json", { stationCodes: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_prediction_json", { stationCodes: "All" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
