import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrafficDirectorClient,
  buildUrl,
  createClient,
} from "../src/client.js";
import {
  ClientStatusRequestInput,
  MCP_TOOLS,
  createClientStatusTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const SAMPLE = {
  config: [
    {
      node: {
        id: "envoy-sidecar-1",
        cluster: "edge-cluster",
        userAgentName: "envoy",
        userAgentVersion: "1.29.1",
        locality: { region: "europe-west1", zone: "europe-west1-b" },
      },
      clientScope: "grpc-server",
      genericXdsConfigs: [
        {
          typeUrl: "type.googleapis.com/envoy.config.cluster.v3.Cluster",
          name: "outbound|443||example.com",
          versionInfo: "42",
          clientStatus: "ACKED",
          configStatus: "SYNCED",
          isStaticResource: false,
          lastUpdated: "2024-05-01T10:00:00Z",
        },
      ],
      xdsConfig: [{ status: "SYNCED", clientStatus: "CLIENT_ACKED" }],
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

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /v3/discovery:client_status", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/v3/discovery:client_status");
    expect(endpoint?.operationId).toBe("trafficdirector.discovery.client_status");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "POST" && entry.path === "/v3/discovery:client_status"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("trafficdirector_client_status")?.operationId).toBe(
      "trafficdirector.discovery.client_status"
    );
  });
});

describe("TrafficDirectorClient", () => {
  test("posts the request body to the default host", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.clientStatus({
      node: { id: "envoy-sidecar-1" },
      excludeResourceContents: true,
    });

    expect(result.config?.length).toBe(1);
    expect(result.config?.[0]?.node?.id).toBe("envoy-sidecar-1");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://trafficdirector.googleapis.com/v3/discovery:client_status");
    expect(call?.body).toBe(
      JSON.stringify({ node: { id: "envoy-sidecar-1" }, excludeResourceContents: true })
    );
    expect(call?.headers["content-type"]).toBe("application/json");
  });

  test("serializes Google system query parameters", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new TrafficDirectorClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.clientStatus({}, { alt: "json", prettyPrint: true, quotaUser: "tenant-a", key: "k-1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/discovery:client_status");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tenant-a");
    expect(url.searchParams.get("key")).toBe("k-1");
  });

  test("sends a bearer token when configured", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "ya29.token-value" });
    await client.clientStatus({});

    expect(mock.calls[0]?.headers["authorization"]).toBe("Bearer ya29.token-value");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.clientStatus({});

    expect(result.config?.[0]?.clientScope).toBe("grpc-server");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.clientStatus({});

    expect(result.config?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { message: "forbidden" } }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.clientStatus({})).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.clientStatus({})).rejects.toBeInstanceOf(ApiError);
  });

  test("buildUrl rejects non-HTTP protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v3/discovery:client_status")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.clientStatus({})).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("trafficdirector_client_status validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createClientStatusTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      request: { nodeMatchers: [{ nodeId: { prefix: "envoy" } }] },
      options: { alt: "json" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.config?.[0]?.genericXdsConfigs?.[0]?.clientStatus).toBe("ACKED");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(call?.body).toBe(JSON.stringify({ nodeMatchers: [{ nodeId: { prefix: "envoy" } }] }));
  });

  test("tool input schema rejects unknown properties", () => {
    const parsed = ClientStatusRequestInput.safeParse({ unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("tool input schema rejects an invalid protocol enum", () => {
    const parsed = ClientStatusRequestInput.safeParse({
      node: { listeningAddresses: [{ socketAddress: { protocol: "SCTP" } }] },
    });
    expect(parsed.success).toBe(false);
  });

  test("tool handler applies per-call client overrides", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createClientStatusTool({ fetch: mock.fetch });
    await tool.handler({ client: { baseUrl: "https://override.test", bearerToken: "tok" } });

    const call = mock.calls[0];
    expect(call?.url).toBe("https://override.test/v3/discovery:client_status");
    expect(call?.headers["authorization"]).toBe("Bearer tok");
  });
});
