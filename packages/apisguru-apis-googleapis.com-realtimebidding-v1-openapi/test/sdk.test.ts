import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain("GET /v1/bidders");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("POST /v1/{pretargetingConfig}:removeTargetedSites");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("biddersList issues GET /v1/bidders with paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ bidders: [{ name: "bidders/1" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.biddersList({ pageSize: 5, pageToken: "next" });
    expect(result.bidders?.[0]?.name).toBe("bidders/1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/bidders");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("access_token")).toBe("token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("userListsGet encodes the resource name and forwards the view", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "buyers/1/userLists/9" }));
    const client = createClient({ fetch });
    const list = await client.userListsGet({ name: "buyers/1/userLists/9", view: "FULL" });
    expect(list.name).toBe("buyers/1/userLists/9");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/buyers/1/userLists/9");
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("creativesPatch sends a JSON body and honours updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "buyers/1/creatives/2" }));
    const client = new OrchidClient({ fetch, headers: { "X-Custom": "yes" } });
    const creative = await client.creativesPatch({
      name: "buyers/1/creatives/2",
      updateMask: "advertiserName",
      body: { advertiserName: "Acme" },
    });
    expect(creative.name).toBe("buyers/1/creatives/2");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("advertiserName");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Custom")).toBe("yes");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ advertiserName: "Acme" });
  });

  test("custom operation verbs map to their templated paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ state: "ACTIVE" }));
    const client = new OrchidClient({ fetch });
    await client.pretargetingConfigsActivate({ name: "bidders/1/pretargetingConfig/7", body: {} });
    await client.publisherConnectionsBatchReject({ parent: "bidders/1", body: { names: [] } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/bidders/1/pretargetingConfig/7:activate");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/bidders/1/publisherConnections:batchReject");
  });

  test("maps camelCase common params to their wire names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.buyersList({ xgafv: "2", alt: "json", prettyPrint: true, uploadProtocol: "raw" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ endpoints: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.endpointsList({ parent: "bidders/1" })).resolves.toEqual({ endpoints: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.pretargetingConfigsList({ parent: "bidders/1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.biddersList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.userListsList({ parent: "buyers/1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.biddersList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/bidders")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("http://evil.test/v1/bidders")).toThrow("SSRF blocked");
    expect(httpsClient.buildUrl("/v1/bidders").toString()).toBe(
      "https://realtimebidding.googleapis.com/v1/bidders"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.biddersList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(28);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bidders_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ bidders: [{ name: "bidders/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bidders_list");
    if (!tool) {
      throw new Error("bidders_list tool missing");
    }
    const result = await tool.handler({ pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ bidders: [{ name: "bidders/1" }] }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_lists_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_lists_get", { name: "buyers/1/userLists/2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pretargeting tools route to the templated collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "bidders/1/pretargetingConfig/7" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("pretargeting_configs_add_targeted_sites", {
      pretargetingConfig: "bidders/1/pretargetingConfig/7",
      body: { sites: ["example.com"], targetingMode: "INCLUSIVE" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/bidders/1/pretargetingConfig/7:addTargetedSites"
    );
    expect(server.listTools()).toHaveLength(28);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
