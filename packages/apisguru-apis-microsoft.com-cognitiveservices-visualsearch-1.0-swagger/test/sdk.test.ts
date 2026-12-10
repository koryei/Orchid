import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VisualSearchClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  VisualSearchInput,
  createVisualSearchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: FormData | undefined;
}

const SAMPLE = {
  _type: "ImageKnowledge",
  image: {
    imageInsightsToken: "ccid_5raYvpmc*mid_28189CE73748FE8CB0AB80F7B377C4DA64EA132E",
  },
  tags: [
    {
      displayName: "Space Needle",
      actions: [
        {
          _type: "ImageAction",
          actionType: "ImageById",
          displayName: "Space Needle",
        },
      ],
      boundingBox: {
        displayRectangle: {
          topLeft: { x: 0, y: 0 },
          topRight: { x: 1, y: 0 },
          bottomRight: { x: 1, y: 1 },
          bottomLeft: { x: 0, y: 1 },
        },
        queryRectangle: {
          topLeft: { x: 0, y: 0 },
          topRight: { x: 1, y: 0 },
          bottomRight: { x: 1, y: 1 },
          bottomLeft: { x: 0, y: 1 },
        },
      },
    },
  ],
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

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body instanceof FormData ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ code: "None", message: "unexpected" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /images/visualsearch", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/images/visualsearch");
    expect(endpoint?.operationId).toBe("Images_VisualSearch");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "POST" && entry.path === "/images/visualsearch",
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("images_visual_search")?.operationId).toBe("Images_VisualSearch");
  });
});

describe("VisualSearchClient", () => {
  test("posts multipart form data with the subscription key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "secret-key" });
    const result = await client.visualSearch({
      knowledgeRequest: { imageInfo: { imageInsightsToken: "token-1" } },
      market: "en-US",
      safeSearch: "Moderate",
      setLang: "en",
    });

    expect(result._type).toBe("ImageKnowledge");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/images/visualsearch");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(url.searchParams.get("safeSearch")).toBe("Moderate");
    expect(url.searchParams.get("setLang")).toBe("en");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(call?.headers.get("X-BingApis-SDK")).toBe("true");
    expect(call?.body?.get("knowledgeRequest")).toBe(
      JSON.stringify({ imageInfo: { imageInsightsToken: "token-1" } }),
    );
  });

  test("parses the full visual search payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new VisualSearchClient({
      fetch: mock.fetch,
      subscriptionKey: "k",
      baseUrl: "https://example.test",
    });
    const result = await client.visualSearch({ image: new Uint8Array([1, 2, 3]) });

    expect(result.tags?.length).toBe(1);
    expect(result.tags?.[0]?.displayName).toBe("Space Needle");
    expect(result.tags?.[0]?.boundingBox?.queryRectangle?.topRight?.x).toBe(1);
    expect(result.image?.imageInsightsToken).toContain("ccid_");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/images/visualsearch");
    expect(mock.calls[0]?.body?.get("image")).toBeDefined();
  });

  test("retries a 429 response honoring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "RateLimitExceeded" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });
    const result = await client.visualSearch({ market: "en-US" });

    expect(result._type).toBe("ImageKnowledge");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "ServerError" }] }, 503),
      jsonResponse({ errors: [{ code: "ServerError" }] }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionKey: "k",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.visualSearch({});

    expect(result.tags?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: "InvalidAuthorization" }] }, 401)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.visualSearch({})).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.visualSearch({})).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.visualSearch({})).rejects.toThrow("subscriptionKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k" });

    await expect(
      client.visualSearch({ market: "en-US", acceptLanguage: "en\r\nX-Injected: 1" }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("images_visual_search handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createVisualSearchTool({ fetch: mock.fetch, subscriptionKey: "k" });
    const parsed = tool.inputSchema.safeParse({
      knowledgeRequest: { imageUrl: "https://example.com/cat.jpg", site: "bing.com" },
      market: "en-US",
      safeSearch: "Strict",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result._type).toBe("ImageKnowledge");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("safeSearch")).toBe("Strict");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    const sent = JSON.parse(String(mock.calls[0]?.body?.get("knowledgeRequest")));
    expect(sent.imageInfo.url).toBe("https://example.com/cat.jpg");
    expect(sent.knowledgeRequest.filters.site).toBe("bing.com");
  });

  test("images_visual_search handler decodes base64 image data", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createVisualSearchTool({ fetch: mock.fetch, subscriptionKey: "k" });
    await tool.handler({ imageBase64: btoa("hello") });

    const sent = mock.calls[0]?.body?.get("image");
    expect(sent).toBeInstanceOf(Blob);
    expect(await (sent as Blob).text()).toBe("hello");
  });

  test("schema rejects a non URL image reference", () => {
    const parsed = VisualSearchInput.safeParse({
      knowledgeRequest: { imageUrl: "not-a-url" },
    });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects unknown properties", () => {
    const parsed = VisualSearchInput.safeParse({ unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects an invalid safeSearch value", () => {
    const parsed = VisualSearchInput.safeParse({ safeSearch: "Extreme" });
    expect(parsed.success).toBe(false);
  });
});
