import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const blob = (): Blob => new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const unique = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(unique.size).toBe(18);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(unique.has("GET /api/validation/v1/campaign/settings/{campaignId}")).toBe(true);
    expect(unique.has("DELETE /api/validation/v1/campaign/settings/delete/{campaignId}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends the apikey header and parses a receipt transcription", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ confidenceLevel: 0.72, merchantName: { data: "Walmart" }, totalAmount: { data: 23.3 } })
    );
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.transcribeSimpleUrl({ url: "https://example.test/receipt.jpg" });
    expect(result.merchantName?.data).toBe("Walmart");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.taggun.io/api/receipt/v1/simple/url");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("apikey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: "https://example.test/receipt.jpg" });
  });

  test("guards path parameters and uses the verb of the operation", async () => {
    const { fetch, calls } = mockFetch(() => json(["campaign-a", "campaign-b"]));
    const client = createClient({ fetch });
    const list = await client.listCampaignSettings();
    expect(list).toEqual(["campaign-a", "campaign-b"]);
    expect(calls[0]?.method).toBe("GET");

    const deleting = mockFetch(() => new Response("", { status: 200 }));
    const deleteClient = new OrchidClient({ fetch: deleting.fetch, maxRetries: 0 });
    await expect(deleteClient.deleteCampaignSettings("camp/1")).rejects.toThrow("Invalid path parameter");
    expect(deleting.calls).toHaveLength(0);
    await expect(deleteClient.deleteCampaignSettings("camp1")).resolves.toBeUndefined();
    expect(deleting.calls[0]?.method).toBe("DELETE");
    expect(deleting.calls[0]?.url).toBe("https://api.taggun.io/api/validation/v1/campaign/settings/delete/camp1");
  });

  test("writes campaign settings as JSON on create and update", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.createCampaignSettings("camp1", { balanceOwing: { min: 0, max: 100 } });
    await client.updateCampaignSettings("camp1", { merchantNames: { list: ["Walmart"] } });
    expect(calls.map((call) => call.method)).toEqual(["POST", "PUT"]);
    expect(calls[0]?.url).toBe("https://api.taggun.io/api/validation/v1/campaign/settings/create/camp1");
    expect(calls[1]?.url).toBe("https://api.taggun.io/api/validation/v1/campaign/settings/update/camp1");
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ merchantNames: { list: ["Walmart"] } });
  });

  test("builds multipart uploads with file and optional fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ confidenceLevel: 0.5 }));
    const client = new OrchidClient({ fetch });
    await client.transcribeVerboseFile({ file: blob(), language: "en", refresh: true, filename: "r.png" });
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    const form = body as FormData;
    expect(form.get("language")).toBe("en");
    expect(form.get("refresh")).toBe("true");
    expect(form.get("file") instanceof Blob).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: "OK" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.addMerchantName({ merchantName: "Walmart" })).resolves.toEqual({ result: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCampaignSettings().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors and exposes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Bad Request", message: "File is required" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.transcribeSimpleFile({ file: blob() }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: "Bad Request", message: "File is required" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCampaignSettings()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and cross-origin base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const headerClient = new OrchidClient({ fetch, apiKey: "a\r\nb", maxRetries: 0 });
    await expect(headerClient.listCampaignSettings()).rejects.toThrow("Invalid CRLF sequence");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/validation/v1/campaign/settings/list")).toThrow("Unsupported protocol");
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCampaignSettings({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(18);
  });

  test("list_campaign_settings handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["campaign-a"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_campaign_settings");
    if (!tool) {
      throw new Error("list_campaign_settings tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"campaign-a\"]");
  });

  test("transcribe_simple_url validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transcribe_simple_url", { url: "not-a-url" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("transcribe_simple_url", { url: "https://example.test/r.jpg" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_campaign_settings tool forwards path and body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "create_campaign_settings");
    if (!tool) {
      throw new Error("create_campaign_settings tool missing");
    }
    const rejected = await tool.handler({ campaignId: "camp1", unknownField: 1 });
    expect(rejected.isError).toBe(true);
    const result = await tool.handler({ campaignId: "camp1", balanceOwing: { min: 0, max: 50 } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.taggun.io/api/validation/v1/campaign/settings/create/camp1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ balanceOwing: { min: 0, max: 50 } });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(MCP_SERVER.name).toBe("apisguru-apis-taggun.io-1.15.0-swagger");
  });
});
