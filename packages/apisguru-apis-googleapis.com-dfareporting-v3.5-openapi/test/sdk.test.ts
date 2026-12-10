import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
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

const ASSET_PATH = "/userprofiles/1234/creativeAssets/5678/creativeAssets";
const ASSET_TEMPLATE = "/userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`POST ${ASSET_TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("dfareporting.media.upload");
  });
});

describe("OrchidClient", () => {
  test("uploadCreativeAsset posts raw bytes to the templated path", async () => {
    const metadata = { id: "99", kind: "dfareporting#creativeAssetMetadata", richMedia: false };
    const { fetch, calls } = mockFetch(() => json(metadata));
    const client = new OrchidClient({ fetch });
    const result = await client.uploadCreativeAsset({
      profileId: "1234",
      advertiserId: "5678",
      body: new Uint8Array([1, 2, 3]),
    });
    expect(result).toEqual(metadata);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://dfareporting.googleapis.com/dfareporting/v3.5" + ASSET_PATH
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("forwards every documented query parameter and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, accessToken: "client-token", apiKey: "client-key" });
    await client.uploadCreativeAsset({
      profileId: "p 1",
      advertiserId: "a/2",
      body: "raw-bytes",
      xgafv: "2",
      alt: "json",
      callback: "cb",
      fields: "id,kind",
      key: "call-key",
      oauthToken: "oauth",
      prettyPrint: true,
      quotaUser: "quota",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/dfareporting/v3.5/userprofiles/p%201/creativeAssets/a%2F2/creativeAssets");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("id,kind");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
  });

  test("omits undefined query parameters and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/root/userprofiles/1/creativeAssets/2/creativeAssets");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ id: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" })
    ).resolves.toEqual({ id: "1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" })
    ).rejects.toThrow("Malformed JSON response");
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
      client.uploadCreativeAsset(
        { profileId: "1", advertiserId: "2", body: "x" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/a")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(
      client.uploadCreativeAsset({ profileId: "1", advertiserId: "2", body: "x" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`POST ${ASSET_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch } = mockFetch(() => json({ id: "42", richMedia: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dfareporting_media_upload");
    if (!tool) {
      throw new Error("dfareporting_media_upload tool missing");
    }
    const result = await tool.handler({
      profileId: "1",
      advertiserId: "2",
      body: "bytes",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":"42","richMedia":true}');
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dfareporting_media_upload", { profileId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dfareporting_media_upload", {
      profileId: "1",
      advertiserId: "2",
      body: "bytes",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
