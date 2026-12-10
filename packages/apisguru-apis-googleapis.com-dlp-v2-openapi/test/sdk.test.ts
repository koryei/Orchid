import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  DlpClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  encodePathSegment,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares 28 unique operations covering every DLP v2 method/path pair", () => {
    expect(SDK_ENDPOINTS.length).toBe(28);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(28);
    expect(keys.has("GET /v2/infoTypes")).toBe(true);
    expect(keys.has("DELETE /v2/{name}")).toBe(true);
    expect(keys.has("PATCH /v2/{name}")).toBe(true);
    expect(keys.has("POST /v2/{name}:activate")).toBe(true);
    expect(keys.has("POST /v2/{parent}/image:redact")).toBe(true);
    expect(keys.has("GET /v2/{parent}/tableDataProfiles")).toBe(true);
  });
});

describe("DlpClient", () => {
  test("lists infoTypes with query parameters and parses JSON", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ infoTypes: [{ name: "EMAIL_ADDRESS" }] }) }]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch });
    const result = (await client.listInfoTypes({ languageCode: "en-US", filter: "supported_by=INSPECT" })) as {
      infoTypes: Array<{ name: string }>;
    };
    expect(result.infoTypes[0]?.name).toBe("EMAIL_ADDRESS");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/infoTypes");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(url.searchParams.get("filter")).toBe("supported_by=INSPECT");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/p/storedInfoTypes/1" }) }]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch });
    await client.getStoredInfoType("projects/p/storedInfoTypes/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/storedInfoTypes/1");
    expect(encodePathSegment("projects/a b")).toBe("projects/a%20b");
    expect(() => encodePathSegment("../admin")).toThrow();
    expect(() => encodePathSegment("")).toThrow();
    expect(() => encodePathSegment("a\\b")).toThrow();
    expect(() => buildUrl("https://dlp.sandbox.test", "/v2/{name}", { name: "a\r\nb" })).toThrow();
  });

  test("posts a JSON body to a custom-method endpoint", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ findings: [] }) }]);
    const client = new DlpClient({ baseUrl: "https://dlp.sandbox.test", fetch });
    await client.inspectContent("projects/demo/locations/europe-west3", {
      item: { value: "hello" },
      inspectConfig: { includeQuote: true },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/demo/locations/europe-west3/content:inspect");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      item: { value: "hello" },
      inspectConfig: { includeQuote: true },
    });
  });

  test("retries 503 responses with backoff and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ jobs: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.listDlpJobs("projects/demo/locations/global");
    expect(result).toEqual({ jobs: [] });
    expect(calls.length).toBe(3);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([
      { status: 404, body: JSON.stringify({ error: { code: 404, message: "not found" } }) },
    ]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch, baseDelayMs: 1, maxRetries: 0 });
    const failure = client.getStoredInfoType("projects/p/storedInfoTypes/404");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  it("sends auth headers and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({
      baseUrl: "https://dlp.sandbox.test",
      fetch,
      accessToken: "ya29.token",
      apiKey: "api-key",
    });
    await client.getStoredInfoType("projects/p/storedInfoTypes/1");
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer ya29.token");
    expect(calls[0]?.headers.get("x-goog-api-key")).toBe("api-key");
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://dlp.sandbox.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.listInfoTypes()).rejects.toThrow();
  });

  test("uses DELETE and PATCH verbs for stored infoType management", async () => {
    const { fetch, calls } = mockFetch([
      { body: "{}" },
      { body: JSON.stringify({ name: "projects/p/storedInfoTypes/1" }) },
    ]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch });
    await client.deleteStoredInfoType("projects/p/storedInfoTypes/1");
    await client.patchStoredInfoType("projects/p/storedInfoTypes/1", {
      config: { displayName: "ssn" },
      updateMask: "config",
    });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}").updateMask).toBe("config");
  });

  test("redacts an image through the binary-safe endpoint", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ redactedImage: "AAAA" }) }]);
    const client = createClient({ baseUrl: "https://dlp.sandbox.test", fetch });
    const result = (await client.redactImage("projects/demo/locations/global", {
      byteItem: { type: "IMAGE_PNG", data: "AAAA" },
    })) as { redactedImage: string };
    expect(result.redactedImage).toBe("AAAA");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/demo/locations/global/image:redact");
  });
});

describe("MCP server tools", () => {
  test("exposes one strict tool per endpoint with an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "projects/p/storedInfoTypes/9" }) }]);
    const context = createToolContext({ baseUrl: "https://dlp.sandbox.test", fetch });
    const result = await callTool(
      "dlp_projects_storedInfoTypes_get",
      { name: "projects/p/storedInfoTypes/9" },
      context
    );
    expect(result).toEqual({ name: "projects/p/storedInfoTypes/9" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/storedInfoTypes/9");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://dlp.sandbox.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("dlp_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("dlp_projects_storedInfoTypes_get", { name: "" }, context)).rejects.toThrow();
    await expect(callTool("dlp_projects_storedInfoTypes_get", { extra: 1, name: "x" }, context)).rejects.toThrow();
    await expect(callTool("dlp_infoTypes_list", { alt: "yaml" }, context)).rejects.toThrow();
  });

  test("activates a job trigger with a typed body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ state: "ACTIVE" }) }]);
    const context = createToolContext({ baseUrl: "https://dlp.sandbox.test", fetch });
    const result = await callTool(
      "dlp_projects_locations_jobTriggers_activate",
      { name: "projects/p/locations/global/jobTriggers/1", body: { triggerId: "1" } },
      context
    );
    expect(result).toEqual({ state: "ACTIVE" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v2/projects/p/locations/global/jobTriggers/1:activate"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ triggerId: "1" });
  });
});
