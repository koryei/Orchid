import { describe, expect, test } from "bun:test";
import { ApiError, ApiKeysClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const KEY = {
  name: "projects/123456867718/locations/global/keys/b7ff1f9f-8275-410a-94dd-3855ee9b5dd2",
  uid: "b7ff1f9f-8275-410a-94dd-3855ee9b5dd2",
  displayName: "Example key",
  createTime: "2020-01-01T00:00:00Z",
  updateTime: "2020-01-02T00:00:00Z",
  etag: "abc==",
  annotations: { owner: "platform" },
  restrictions: { serverKeyRestrictions: { allowedIps: ["203.0.113.7"] } },
};

const OPERATION = {
  name: "operations/abc",
  done: true,
  response: { "@type": "type.googleapis.com/google.protobuf.Empty" },
};

const PARENT = "projects/123456867718/locations/global";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function headerRecord(headers: HeadersInit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  new Headers(headers).forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    expect(MCP_TOOLS.length).toBe(8);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(sdkKeys.size).toBe(8);
    expect(mcpKeys.size).toBe(8);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("createKey")?.path).toBe("/v2/{parent}/keys");
    expect(findTool("getKey")?.method).toBe("GET");
    expect(findTool("doesNotExist")).toBeUndefined();
  });
});

describe("ApiKeysClient", () => {
  test("lists keys with pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ keys: [KEY], nextPageToken: "next" })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.listKeys(PARENT, { pageSize: 5, showDeleted: true });

    expect(result.keys?.[0]?.displayName).toBe("Example key");
    expect(result.nextPageToken).toBe("next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apikeys.googleapis.com");
    expect(url.pathname).toBe(`/v2/${PARENT}/keys`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("showDeleted")).toBe("true");
  });

  test("creates a key with a JSON body and keyId query parameter", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    const operation = await client.createKey(PARENT, { displayName: "New key" }, { keyId: "my-key" });

    expect(operation.name).toBe("operations/abc");
    expect(operation.done).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ displayName: "New key" });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("keyId")).toBe("my-key");
  });

  test("keeps hierarchical resource names structural in the path", async () => {
    const mock = makeFetch([jsonResponse({ keyString: "encrypted" })]);
    const client = createClient({ fetch: mock.fetch });
    const name = "projects/123/locations/global/keys/abc";

    const result = await client.getKeyString(name);

    expect(result.keyString).toBe("encrypted");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v2/${name}/keyString`);
  });

  test("percent-encodes unsafe characters inside resource name segments", async () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = createClient({ fetch: mock.fetch });

    await client.getKey("projects/1/locations/global/keys/a b?c");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/v2/projects/1/locations/global/keys/a%20b%3Fc"
    );
  });

  test("patches a key with an update mask", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    await client.patchKey(`${PARENT}/keys/abc`, { displayName: "Renamed" }, { updateMask: "display_name" });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ displayName: "Renamed" });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("display_name");
  });

  test("undeletes a key with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const client = createClient({ fetch: mock.fetch });

    await client.undeleteKey(`${PARENT}/keys/abc`, {});

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v2/${PARENT}/keys/abc:undelete`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({});
  });

  test("looks up a key by key string", async () => {
    const mock = makeFetch([jsonResponse({ name: KEY.name, parent: "projects/123456867718" })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.lookupKey({ keyString: "AIzaSyExample" });

    expect(result.parent).toBe("projects/123456867718");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/keys:lookupKey");
    expect(url.searchParams.get("keyString")).toBe("AIzaSyExample");
  });

  test("sends the bearer token and the api key query parameter", async () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = new ApiKeysClient({ fetch: mock.fetch, token: "ya29.token", apiKey: "AIzaKey" });

    const result = await client.getKey(KEY.name);

    expect(result.etag).toBe("abc==");
    expect(mock.calls[0]?.headers.authorization).toBe("Bearer ya29.token");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("key")).toBe("AIzaKey");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 429 } }, 429, { "Retry-After": "0" }),
      jsonResponse({ keys: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.listKeys(PARENT);

    expect(result.keys).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 503 } }, 503),
      jsonResponse({ error: { code: 503 } }, 503),
      jsonResponse(KEY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.getKey(KEY.name);

    expect(result.displayName).toBe("Example key");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404, message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getKey(`${PARENT}/keys/missing`)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getKey(`${PARENT}/keys/a`)).rejects.toBeInstanceOf(ApiError);
  });

  test("handles an empty 204 response body", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.deleteKey(`${PARENT}/keys/a`);

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("rejects a missing path parameter before issuing a request", () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.getKey("")).toThrow("Missing path parameter: name");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal segments in resource names", () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.getKey("projects/../../admin")).toThrow("traversal segment");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a stalled request once the timeout elapses", async () => {
    const stalledFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        if (signal.aborted) {
          reject(new DOMException("aborted", "AbortError"));
          return;
        }
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: stalledFetch, maxRetries: 0, timeoutMs: 5 });

    await expect(client.getKey(`${PARENT}/keys/a`)).rejects.toBeDefined();
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(client.getKey(`${PARENT}/keys/a`)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("createKey handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "createKey");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({
      parent: PARENT,
      displayName: "New key",
      keyId: "my-key",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as { name?: string };
    expect(result.name).toBe("operations/abc");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("getKey handler interpolates the path parameter", async () => {
    const mock = makeFetch([jsonResponse(KEY)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "getKey");
    if (!tool) throw new Error("getKey tool missing");

    const result = (await tool.handler({ name: KEY.name })) as { displayName?: string };

    expect(result.displayName).toBe("Example key");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v2/${KEY.name}`);
  });

  test("listKeys handler forwards pagination options", async () => {
    const mock = makeFetch([jsonResponse({ keys: [KEY] })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "listKeys");
    if (!tool) throw new Error("listKeys tool missing");

    await tool.handler({ parent: PARENT, pageSize: 10, showDeleted: false });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/${PARENT}/keys`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("showDeleted")).toBe("false");
  });

  test("patchKey handler builds the body from validated fields", async () => {
    const mock = makeFetch([jsonResponse(OPERATION)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "patchKey");
    if (!tool) throw new Error("patchKey tool missing");

    await tool.handler({
      name: `${PARENT}/keys/abc`,
      updateMask: "display_name",
      displayName: "Renamed",
    });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ displayName: "Renamed" });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("display_name");
  });

  test("input schemas reject invalid payloads", () => {
    const tool = findTool("createKey");
    expect(tool?.inputSchema.safeParse({ parent: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, keyId: "Invalid-Key" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: PARENT, extra: 1 }).success).toBe(false);
    expect(findTool("getKey")?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler rejects input that fails schema validation", async () => {
    const tool = findTool("getKeyString");
    if (!tool) throw new Error("getKeyString tool missing");

    await expect(tool.handler({ name: 42 })).rejects.toBeDefined();
  });
});
