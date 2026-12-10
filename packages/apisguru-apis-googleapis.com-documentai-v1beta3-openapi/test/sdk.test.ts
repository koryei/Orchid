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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SPEC_KEYS = [
  "POST /v1beta3/{dataset}:batchDeleteDocuments",
  "GET /v1beta3/{dataset}:getDocument",
  "POST /v1beta3/{dataset}:importDocuments",
  "POST /v1beta3/{dataset}:listDocuments",
  "POST /v1beta3/{humanReviewConfig}:reviewDocument",
  "DELETE /v1beta3/{name}",
  "GET /v1beta3/{name}",
  "PATCH /v1beta3/{name}",
  "GET /v1beta3/{name}/locations",
  "POST /v1beta3/{name}:batchProcess",
  "POST /v1beta3/{name}:cancel",
  "POST /v1beta3/{name}:deploy",
  "POST /v1beta3/{name}:disable",
  "POST /v1beta3/{name}:enable",
  "POST /v1beta3/{name}:process",
  "POST /v1beta3/{name}:undeploy",
  "GET /v1beta3/{parent}/evaluations",
  "GET /v1beta3/{parent}/processorTypes",
  "GET /v1beta3/{parent}/processorVersions",
  "POST /v1beta3/{parent}/processorVersions:importProcessorVersion",
  "POST /v1beta3/{parent}/processorVersions:train",
  "GET /v1beta3/{parent}/processors",
  "POST /v1beta3/{parent}/processors",
  "GET /v1beta3/{parent}:fetchProcessorTypes",
  "POST /v1beta3/{processorVersion}:evaluateProcessorVersion",
  "POST /v1beta3/{processor}:setDefaultProcessorVersion",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(SPEC_KEYS);
    expect(new Set(keys).size).toBe(26);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("documentai."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("process posts the document payload and bearer token to the right path", async () => {
    const { fetch, calls } = mockFetch(() => json({ document: { text: "hello" } }));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.process("projects/p/locations/l/processors/x", { rawDocument: { content: "abc" } });
    expect(result).toEqual({ document: { text: "hello" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://documentai.googleapis.com/v1beta3/projects%2Fp%2Flocations%2Fl%2Fprocessors%2Fx:process"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ rawDocument: { content: "abc" } });
  });

  test("listLocations forwards query params and encodes the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = createClient({ fetch, apiKey: "k1" });
    await client.listLocations("projects/p", { pageSize: 5, filter: "displayName=tokyo", empty: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta3/projects%2Fp/locations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.get("key")).toBe("k1");
  });

  test("call dispatches any manifest endpoint and rejects missing path params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const endpoint = SDK_ENDPOINTS.find((e) => e.path === "/v1beta3/{name}:cancel");
    if (!endpoint) {
      throw new Error("cancel endpoint missing");
    }
    await client.call(endpoint, { path: { name: "operations/1" } });
    expect(calls[0]?.url).toBe("https://documentai.googleapis.com/v1beta3/operations%2F1:cancel");
    expect(calls[0]?.method).toBe("POST");
    await expect(client.call(endpoint, {})).rejects.toThrow("Missing path parameter: name");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ processors: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProcessors("projects/p/locations/l")).resolves.toEqual({ processors: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchProcessorTypes("projects/p/locations/l").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listLocations("projects/p")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getResource("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getResource("projects/p", {}, { signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(calls).toHaveLength(0);

    const injecting = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injecting.getResource("projects/p")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta3/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_KEYS);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(entry.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("processor_version_process handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ document: { text: "hi" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "processor_version_process");
    if (!found) {
      throw new Error("processor_version_process tool missing");
    }
    const result = await found.handler({
      name: "projects/p/locations/l/processors/x",
      rawDocument: { content: "abc", mimeType: "application/pdf" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"document\":{\"text\":\"hi\"}}");
    expect(calls[0]?.url).toContain(":process");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ rawDocument: { content: "abc", mimeType: "application/pdf" } });
  });

  test("locations_list handler forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("locations_list", { name: "projects/p", pageSize: 10 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta3/projects%2Fp/locations");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("processor_version_process", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("processor_version_process", { name: "projects/p/locations/l/processors/x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
