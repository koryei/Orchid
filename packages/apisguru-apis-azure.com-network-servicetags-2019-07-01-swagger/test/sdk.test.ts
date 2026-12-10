import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceTagsClient,
  createClient,
  type FetchLike,
  type ServiceTagsListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type MockResponse = Response | Promise<Response>;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => MockResponse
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "westcentralus";
const ENDPOINT_PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/serviceTags`;

const SAMPLE: ServiceTagsListResult = {
  changeNumber: "63",
  cloud: "Public",
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/serviceTags/public`,
  name: "public",
  type: "Microsoft.Network/serviceTags",
  values: [
    {
      id: "ApiManagement",
      name: "ApiManagement",
      properties: {
        addressPrefixes: ["13.64.39.16/32", "40.74.146.80/31"],
        changeNumber: "7",
        region: "",
        systemService: "AzureApiManagement",
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags",
        operationId: "ServiceTags_List",
      },
    ]);
  });
});

describe("ServiceTagsClient", () => {
  test("listServiceTags targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new ServiceTagsClient({ fetch, token: "secret-token" });
    const result = await client.listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result).toEqual(SAMPLE);
    expect(result.values?.[0]?.properties?.addressPrefixes).toEqual(["13.64.39.16/32", "40.74.146.80/31"]);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ENDPOINT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("encodes path segments and honours a custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/", apiVersion: "2020-01-01" });
    await client.listServiceTags({ subscriptionId: "sub id/1", location: "west central us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/v1/subscriptions/sub%20id%2F1/providers/Microsoft.Network/locations/west%20central%20us/serviceTags"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new ServiceTagsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).resolves.toEqual(SAMPLE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ServiceTagsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("retries 502 and 504 responses before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "bad gateway" }, 502)
        : call === 2
          ? json({ message: "timeout" }, 504)
          : json(SAMPLE)
    );
    const client = new ServiceTagsClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(
      client.listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(3);
  });

  test("rejects path traversal, missing params, malformed JSON and unsupported protocols", async () => {
    const traversal = new ServiceTagsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.listServiceTags({ subscriptionId: "..", location: LOCATION })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(traversal.listServiceTags({ subscriptionId: "", location: LOCATION })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new ServiceTagsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new ServiceTagsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts on a forwarded signal", async () => {
    const injected = new ServiceTagsClient({
      token: "bad\r\nX-Injected: 1",
      fetch: mockFetch(() => json(SAMPLE)).fetch,
      maxRetries: 0,
    });
    await expect(
      injected.listServiceTags({ subscriptionId: SUBSCRIPTION, location: LOCATION })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const { fetch } = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );
    const controller = new AbortController();
    const client = new ServiceTagsClient({ fetch, maxRetries: 0 });
    const pending = client.listServiceTags(
      { subscriptionId: SUBSCRIPTION, location: LOCATION },
      { signal: controller.signal }
    );
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, location: LOCATION }).success).toBe(
        true
      );
    }
  });

  test("service_tags_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new ServiceTagsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_tags_list");
    if (!tool) {
      throw new Error("service_tags_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENDPOINT_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ServiceTagsClient({ fetch }));
    const invalid = await server.callTool("service_tags_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_tags_list", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new ServiceTagsClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("service_tags_list");
    expect(server.name).toBe("apisguru-apis-azure.com-network-servicetags-2019-07-01-swagger");
  });
});
