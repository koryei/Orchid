import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApisGuruClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const sampleApis = {
  "apis.guru": {
    added: "2017-01-01T00:00:00.000Z",
    preferred: "2.2.0",
    versions: {
      "2.2.0": {
        added: "2017-01-01T00:00:00.000Z",
        updated: "2024-01-01T00:00:00.000Z",
        swaggerUrl: "https://api.apis.guru/v2/specs/apis.guru/2.2.0/openapi.json",
        swaggerYamlUrl: "https://api.apis.guru/v2/specs/apis.guru/2.2.0/openapi.yaml",
        openapiVer: "3.0.0",
        info: { title: "APIs.guru", version: "2.2.0" },
      },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /list.json",
      "GET /metrics.json",
      "GET /providers.json",
      "GET /specs/{provider}/{api}.json",
      "GET /specs/{provider}/{service}/{api}.json",
      "GET /{provider}.json",
      "GET /{provider}/services.json",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("ApisGuruClient", () => {
  test("getProviders hits /providers.json and decodes the data envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: ["apis.guru", "adyen.com"] }));
    const client = new ApisGuruClient({ fetch });
    const providers = await client.getProviders();
    expect(providers.data).toEqual(["apis.guru", "adyen.com"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.apis.guru/v2/providers.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listApis and getMetrics decode their typed payloads", async () => {
    const metrics = { numSpecs: 3329, numAPIs: 2501, numEndpoints: 106448, numProviders: 659 };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/list.json") ? json(sampleApis) : json(metrics)
    );
    const client = createClient({ fetch });
    const directory = await client.listApis();
    expect(directory["apis.guru"]?.preferred).toBe("2.2.0");
    const result = await client.getMetrics();
    expect(result.numEndpoints).toBe(106448);
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.apis.guru/v2/list.json",
      "https://api.apis.guru/v2/metrics.json",
    ]);
  });

  test("getApi encodes provider and api into the spec path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleApis["apis.guru"]));
    const client = new ApisGuruClient({ fetch });
    const entry = await client.getApi("apis.guru", "2.2.0");
    expect(entry.versions["2.2.0"]?.openapiVer).toBe("3.0.0");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/specs/apis.guru/2.2.0.json");
  });

  test("getServiceApi resolves the three-segment spec path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleApis["apis.guru"]));
    const client = new ApisGuruClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getServiceApi("googleapis.com", "drive", "v3");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/specs/googleapis.com/drive/v3.json");
  });

  test("getProvider and getServices share the provider path segment", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/services.json") ? json({ data: ["drive", "gmail"] }) : json(sampleApis)
    );
    const client = new ApisGuruClient({ fetch });
    const provider = await client.getProvider("apis.guru");
    expect(Object.keys(provider)).toEqual(["apis.guru"]);
    const services = await client.getServices("googleapis.com");
    expect(services.data).toEqual(["drive", "gmail"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/apis.guru.json",
      "/v2/googleapis.com/services.json",
    ]);
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new ApisGuruClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getProvider("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getProvider("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{provider}.json", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new ApisGuruClient({ baseUrl: "ftp://example.test" }).buildUrl("/list.json")).toThrow(
      "Unsupported protocol"
    );
    const client = new ApisGuruClient({ baseUrl: "https://example.test/v2" });
    expect(client.buildUrl("/list.json").toString()).toBe("https://example.test/v2/list.json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new ApisGuruClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProviders()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ApisGuruClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getProviders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ApisGuruClient({ fetch, maxRetries: 3 });
    await expect(client.getApi("apis.guru", "0.0.0")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApisGuruClient({ fetch, maxRetries: 0 });
    await expect(client.getProviders()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ApisGuruClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getProviders({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ApisGuruClient({
      fetch: mockFetch(() => json({ data: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getProviders()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_providers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: ["apis.guru"] }));
    const tools = createMcpTools(new ApisGuruClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_providers");
    if (!tool) {
      throw new Error("get_providers tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":[\"apis.guru\"]}");
  });

  test("get_service_api validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ApisGuruClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_service_api", { provider: "googleapis.com" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_service_api", {
      provider: "googleapis.com",
      service: "../secret",
      api: "v3",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_service_api", {
      provider: "googleapis.com",
      service: "drive",
      api: "v3",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ApisGuruClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-apis.guru-2.2.0-openapi");
  });
});
