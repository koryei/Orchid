import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VisageCloudClient,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  contentType: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(
  responses: Response[]
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    let body: string | undefined;
    if (typeof init?.body === "string") body = init.body;
    else if (init?.body instanceof URLSearchParams) body = init.body.toString();
    else if (init?.body instanceof FormData) body = `form-data:${Array.from(init.body.keys()).join(",")}`;
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body,
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(52);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(52);
    expect(keys.has("GET /rest/v1.1/account/account")).toBe(true);
    expect(keys.has("PATCH /rest/v1.1/stream/{streamId}")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(52);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(findTool("get_collection")?.operationId).toBe("getCollectionUsingGET");
  });
});

describe("VisageCloudClient", () => {
  test("uses the documented default base URL", () => {
    expect(DEFAULT_BASE_URL).toBe("https://visagecloud.com");
    expect(new VisageCloudClient().constructor.name).toBe("VisageCloudClient");
  });

  test("sends authentication query parameters on GET", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", payload: { id: 7 } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAccountByAccessKey({ accessKey: "ak", secretKey: "sk" });

    expect(result.payload?.id).toBe(7);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://visagecloud.com");
    expect(url.pathname).toBe("/rest/v1.1/account/account");
    expect(url.searchParams.get("accessKey")).toBe("ak");
    expect(url.searchParams.get("secretKey")).toBe("sk");
  });

  test("substitutes path parameters and keeps the rest as query", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getCollection({ accessKey: "ak", secretKey: "sk", id: "col/1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1.1/collection/col%2F1");
    expect(url.searchParams.get("id")).toBeNull();
    expect(url.searchParams.get("accessKey")).toBe("ak");
  });

  test("repeats array parameters once per element", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.presenceTotal({
      accessKey: "ak",
      secretKey: "sk",
      streamIds: ["s1", "s2"],
      attributes: ["age", "gender"],
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.getAll("streamIds")).toEqual(["s1", "s2"]);
    expect(url.searchParams.getAll("attributes")).toEqual(["age", "gender"]);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("encodes the collection creation body as form data", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.addCollection({
      accessKey: "ak",
      secretKey: "sk",
      name: "staff",
      purposes: ["FEATURES", "ATTRIBUTES"],
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.get("name")).toBe("staff");
    expect(body.getAll("purposes")).toEqual(["FEATURES", "ATTRIBUTES"]);
    expect(new URL(call?.url ?? "").search).toBe("");
  });

  test("uploads a picture as multipart form data", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", payload: { analysisId: "a1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.performRecognition({
      accessKey: "ak",
      secretKey: "sk",
      collectionId: "col",
      picture: "base64-bytes",
      skipEXIF: true,
    });

    expect(result.payload?.analysisId).toBe("a1");
    const call = mock.calls[0];
    expect(call?.body).toBe("form-data:picture");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("collectionId")).toBe("col");
    expect(url.searchParams.get("skipEXIF")).toBe("true");
    expect(url.searchParams.get("picture")).toBeNull();
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ status: "OK" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAllCollections({ accessKey: "ak", secretKey: "sk" });

    expect(result.status).toBe("OK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ status: "OK" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.streamsByAccount({ accessKey: "ak", secretKey: "sk" });

    expect(result.status).toBe("OK");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "missing" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCollection({ accessKey: "ak", secretKey: "sk", id: "x" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("returns raw text for the CSV export", async () => {
    const mock = makeFetch([new Response("profileId,faceHash\np1,f1\n", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const csv = await client.exportCSV({ accessKey: "ak", secretKey: "sk", collectionId: "col" });

    expect(csv).toContain("profileId,faceHash");
  });

  test("returns raw bytes for frame images", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const mock = makeFetch([new Response(bytes, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const image = await client.getFrameImage({ accessKey: "ak", secretKey: "sk", streamId: "s", timestamp: 42 });

    expect(Array.from(image)).toEqual([0xff, 0xd8, 0xff, 0xe0]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("timestamp")).toBe("42");
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getStream({ accessKey: "ak", secretKey: "sk", streamId: "" })
    ).rejects.toThrow("Missing path parameter: streamId");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAllCollections({ accessKey: "ak", secretKey: "sk" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences in headers", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getAllCollections({ accessKey: "ak", secretKey: "sk" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_collection handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", payload: { name: "staff" } })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "get_collection");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ accessKey: "ak", secretKey: "sk", id: "col-1" });
    expect(parsed?.success).toBe(true);

    const result = await tool?.handler({ accessKey: "ak", secretKey: "sk", id: "col-1" });
    expect((result as { payload?: { name?: string } }).payload?.name).toBe("staff");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/rest/v1.1/collection/col-1");
  });

  test("add_stream handler forwards array and enum options", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK" })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "add_stream");
    await tool?.handler({
      accessKey: "ak",
      secretKey: "sk",
      name: "lobby",
      url: "rtsp://camera/stream",
      method: "WEBRTC_PULL",
      associatedCollections: ["c1", "c2"],
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("method")).toBe("WEBRTC_PULL");
    expect(url.searchParams.getAll("associatedCollections")).toEqual(["c1", "c2"]);
  });

  test("schemas reject empty credentials and unknown properties", () => {
    const tool = findTool("get_account_by_access_key");
    expect(tool?.inputSchema.safeParse({ accessKey: "", secretKey: "sk" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ accessKey: "ak", secretKey: "sk", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ accessKey: "ak", secretKey: "sk" }).success).toBe(true);
  });
});
