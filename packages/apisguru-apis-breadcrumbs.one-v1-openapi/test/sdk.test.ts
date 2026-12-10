import { describe, expect, test } from "bun:test";
import { ApiError, BreadcrumbsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  NodeInput,
  RiskAddressInput,
  SanctionedAddressInput,
  createNodeTool,
  createRiskAddressTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const NODE_SAMPLE = {
  entity_tags: ["Exchange"],
  incoming: [{ address: "0x4e9ce36e442e55ecd9025b9a6e0d88485d628a67" }],
  outgoing: [{ address: "0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be" }],
};

const RISK_SAMPLE = {
  entity_tags: ["Hack"],
  risk_score: "High",
  closest_incoming_exposure: { entity_attributes: ["Hack"], hop: 7 },
  closest_outgoing_exposure: { entity_attributes: ["Hack"], hop: 3 },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (init?.headers) {
      const entries = new Headers(init.headers as HeadersInit).entries();
      for (const [key, value] of entries) {
        headers[key] = value;
      }
    }
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all five documented operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([
      "GET /risk/address",
      "GET /risk/transaction",
      "POST /node",
      "POST /pathfinder",
      "POST /sanctioned_address",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("pathfinder")?.path).toBe("/pathfinder");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("BreadcrumbsClient", () => {
  test("posts the node request body with the API key header", async () => {
    const mock = makeFetch([jsonResponse(NODE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.node({ address: "0xabc", chain: "ETH", token_address: "0xdef" });

    expect(result.entity_tags?.[0]).toBe("Exchange");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.breadcrumbs.one");
    expect(url.pathname).toBe("/node");
    expect(call?.headers["x-api-key"]).toBe("secret-key");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      address: "0xabc",
      chain: "ETH",
      token_address: "0xdef",
    });
  });

  test("posts pathfinder parameters and parses result paths", async () => {
    const mock = makeFetch([
      jsonResponse({ path_found: true, result_hops: 2, result_paths: [["0xa", "0xb", "0xc"]] }),
    ]);
    const client = new BreadcrumbsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.pathfinder({
      chain: "ETH",
      direction_type: "Incoming",
      search_type: "ShortestPath",
      source_address: "0xa",
      destination_addresses: ["0xc"],
    });

    expect(result.path_found).toBe(true);
    expect(result.result_hops).toBe(2);
    expect(result.result_paths?.[0]?.length).toBe(3);
    const call = mock.calls[0];
    expect(call?.url).toBe("https://example.test/pathfinder");
    expect(call?.headers["x-api-key"]).toBeUndefined();
    expect(JSON.parse(call?.body ?? "{}").source_address).toBe("0xa");
  });

  test("serialises risk address query parameters including include_exposure", async () => {
    const mock = makeFetch([jsonResponse(RISK_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.riskAddress({
      chain: "BTC",
      address: "bc1qxyz",
      include_exposure: true,
    });

    expect(result.risk_score).toBe("High");
    expect(result.closest_incoming_exposure?.hop).toBe(7);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/risk/address");
    expect(url.searchParams.get("chain")).toBe("BTC");
    expect(url.searchParams.get("address")).toBe("bc1qxyz");
    expect(url.searchParams.get("include_exposure")).toBe("true");
  });

  test("omits include_exposure when it is not supplied", async () => {
    const mock = makeFetch([jsonResponse({ entity_tags: [], risk_score: "Low" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.riskAddress({ chain: "SOL", address: "So1ana" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("include_exposure")).toBe(false);
  });

  test("fetches transaction risk and sanctioned addresses", async () => {
    const mock = makeFetch([
      jsonResponse({ addresses: [{ address: "0x1", entity_tags: ["Exchange"], risk_score: "Low" }] }),
      jsonResponse({ address: "0x1", chain: "ETH", isSanctioned: false }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const risk = await client.riskTransaction({ chain: "ETH", hash: "0xdeadbeef" });
    expect(risk.addresses?.[0]?.risk_score).toBe("Low");
    const riskUrl = new URL(mock.calls[0]?.url ?? "");
    expect(riskUrl.searchParams.get("hash")).toBe("0xdeadbeef");

    const sanctioned = await client.sanctionedAddress([{ address: "0x1", chain: "ETH" }]);
    expect(sanctioned.isSanctioned).toBe(false);
    expect(JSON.parse(mock.calls[1]?.body ?? "[]")).toEqual([{ address: "0x1", chain: "ETH" }]);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(NODE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.node({ address: "0xabc", chain: "ETH" });

    expect(result.outgoing?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(NODE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.node({ address: "0xabc", chain: "ETH" });

    expect(result.entity_tags?.[0]).toBe("Exchange");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "Unauthorize access", status: 401 }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.node({ address: "0xabc", chain: "ETH" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.node({ address: "0xabc", chain: "ETH" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a base URL with an unsupported protocol", async () => {
    const mock = makeFetch([jsonResponse(NODE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.node({ address: "0xabc", chain: "ETH" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences injected through a header value", async () => {
    const mock = makeFetch([jsonResponse(NODE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key\r\nX-Injected: 1" });

    await expect(client.node({ address: "0xabc", chain: "ETH" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("node_transactions handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(NODE_SAMPLE)]);
    const tool = createNodeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ address: "0xabc", chain: "ETH" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.incoming?.[0]?.address).toBe("0x4e9ce36e442e55ecd9025b9a6e0d88485d628a67");
    expect(mock.calls.length).toBe(1);
  });

  test("risk_address handler forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(RISK_SAMPLE)]);
    const tool = createRiskAddressTool({ fetch: mock.fetch });
    const result = await tool.handler({ chain: "ETH", address: "0xabc", include_exposure: false });

    expect(result.entity_tags?.[0]).toBe("Hack");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("include_exposure")).toBe("false");
  });

  test("schemas reject invalid enumerations and unknown properties", () => {
    expect(NodeInput.safeParse({ address: "0xabc", chain: "DOGE" }).success).toBe(false);
    expect(NodeInput.safeParse({ address: "0xabc", chain: "ETH", unexpected: 1 }).success).toBe(false);
    expect(RiskAddressInput.safeParse({ chain: "ETH" }).success).toBe(false);
    expect(SanctionedAddressInput.safeParse({ addresses: [] }).success).toBe(false);
  });
});
