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

const SAMPLE_IMAGES = {
  _type: "Images",
  totalEstimatedMatches: 760,
  nextOffset: 43,
  value: [
    {
      name: "Photo gallery | Shakira",
      contentUrl: "http://www.shakira.com/uploaded/gallery/1.jpg",
      thumbnailUrl: "https://tse3.mm.bing.net/th?id=OIP.F7xp1YpZ&pid=Api",
      height: 800,
      width: 620,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /images/search"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("customInstanceImageSearch hits /images/search and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_IMAGES));
    const client = new OrchidClient({ fetch });
    const result = await client.customInstanceImageSearch({ customConfig: "cfg-1", q: "shakira" });
    expect(result.value).toHaveLength(1);
    expect(result.nextOffset).toBe(43);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.cognitive.microsoft.com/bingcustomsearch/v7.0/images/search?customConfig=cfg-1&q=shakira"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-BingApis-SDK")).toBe("true");
  });

  test("forwards every optional filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.customInstanceImageSearch({
      customConfig: "cfg-1",
      q: "orchids",
      aspect: "Wide",
      color: "Purple",
      countryCode: "US",
      count: 20,
      freshness: "Week",
      height: 150,
      id: "abc",
      imageContent: "Portrait",
      imageType: "Photo",
      license: "Public",
      market: "en-US",
      maxFileSize: 520192,
      maxHeight: 900,
      maxWidth: 900,
      minFileSize: 1024,
      minHeight: 100,
      minWidth: 100,
      offset: 40,
      safeSearch: "Strict",
      setLang: "en",
      size: "Medium",
      width: 150,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bingcustomsearch/v7.0/images/search");
    expect(url.searchParams.get("aspect")).toBe("Wide");
    expect(url.searchParams.get("color")).toBe("Purple");
    expect(url.searchParams.get("cc")).toBe("US");
    expect(url.searchParams.get("count")).toBe("20");
    expect(url.searchParams.get("freshness")).toBe("Week");
    expect(url.searchParams.get("height")).toBe("150");
    expect(url.searchParams.get("id")).toBe("abc");
    expect(url.searchParams.get("imageContent")).toBe("Portrait");
    expect(url.searchParams.get("imageType")).toBe("Photo");
    expect(url.searchParams.get("license")).toBe("Public");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(url.searchParams.get("maxFileSize")).toBe("520192");
    expect(url.searchParams.get("maxHeight")).toBe("900");
    expect(url.searchParams.get("maxWidth")).toBe("900");
    expect(url.searchParams.get("minFileSize")).toBe("1024");
    expect(url.searchParams.get("minHeight")).toBe("100");
    expect(url.searchParams.get("minWidth")).toBe("100");
    expect(url.searchParams.get("offset")).toBe("40");
    expect(url.searchParams.get("safeSearch")).toBe("Strict");
    expect(url.searchParams.get("setLang")).toBe("en");
    expect(url.searchParams.get("size")).toBe("Medium");
    expect(url.searchParams.get("width")).toBe("150");
  });

  test("sends the subscription key and optional request headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.customInstanceImageSearch({
      customConfig: "cfg",
      q: "cats",
      headers: {
        accept: "application/ld+json",
        acceptLanguage: "en-US",
        userAgent: "orchid-test",
        clientId: "edge-id",
        clientIp: "10.0.0.1",
        location: "lat:47.6;long:-122.3;re:22",
      },
    });
    const headers = calls[0]?.headers;
    expect(headers?.get("Ocp-Apim-Subscription-Key")).toBe("client-key");
    expect(headers?.get("Accept")).toBe("application/ld+json");
    expect(headers?.get("Accept-Language")).toBe("en-US");
    expect(headers?.get("User-Agent")).toBe("orchid-test");
    expect(headers?.get("X-MSEdge-ClientID")).toBe("edge-id");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
    expect(headers?.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
  });

  test("per-call api key overrides the client key", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.customInstanceImageSearch({ customConfig: "cfg", q: "dogs", apiKey: "call-key" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
  });

  test("rejects empty required parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.customInstanceImageSearch({ customConfig: "", q: "x" })).rejects.toThrow(
      "customConfig is required"
    );
    await expect(client.customInstanceImageSearch({ customConfig: "cfg", q: "" })).rejects.toThrow(
      "q is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: "RateLimitExceeded" }] }, 429, { "Retry-After": "0" }) : json(SAMPLE_IMAGES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.customInstanceImageSearch({ customConfig: "cfg", q: "x" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "ServerError" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.customInstanceImageSearch({ customConfig: "cfg", q: "x" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "ServerError" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "InvalidAuthorization" }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.customInstanceImageSearch({ customConfig: "cfg", q: "x" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.customInstanceImageSearch({ customConfig: "cfg", q: "x" })).rejects.toThrow(
      "Malformed JSON response"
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
      client.customInstanceImageSearch({ customConfig: "cfg", q: "x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/api" });
    expect(() => client.buildUrl("/images/search")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ baseUrl: "https://example.test/api" });
    const url = traversal.buildUrl("/images/search", { q: "../../evil" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/images/search");
    expect(url.searchParams.get("q")).toBe("../../evil");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.customInstanceImageSearch({ customConfig: "cfg", q: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /images/search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ customConfig: "cfg" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ customConfig: "cfg", q: "x" }).success).toBe(true);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_IMAGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "custom_instance_image_search");
    if (!tool) {
      throw new Error("custom_instance_image_search tool missing");
    }
    const result = await tool.handler({ customConfig: "cfg", q: "shakira", count: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_IMAGES);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("count")).toBe("5");
  });

  test("reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "InvalidAuthorization" }] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("custom_instance_image_search", { customConfig: "cfg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("custom_instance_image_search", {
      customConfig: "cfg",
      q: "x",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
