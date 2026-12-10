import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceTagsListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SERVICE_TAGS_PATH, SERVICE_TAGS_TEMPLATE } from "./fixtures";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const sampleResult: ServiceTagsListResult = {
  changeNumber: "63",
  cloud: "Public",
  id: "/subscriptions/subId/providers/Microsoft.Network/serviceTags/public",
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${SERVICE_TAGS_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("ServiceTags_List");
  });
});

describe("OrchidClient", () => {
  test("listServiceTags hits the documented path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceTags({
      subscriptionId: "sub1",
      location: "westcentralus",
    });
    expect(result).toEqual(sampleResult);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SERVICE_TAGS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards the access token and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.listServiceTags({
      subscriptionId: "sub1",
      location: "westcentralus",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("percent-encodes path segments and rejects empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch });
    await client.listServiceTags({ subscriptionId: "a/b", location: "east us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/a%2Fb/providers/Microsoft.Network/locations/east%20us/serviceTags"
    );
    await expect(client.listServiceTags({ subscriptionId: "", location: "x" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listServiceTags({ subscriptionId: "sub1", location: "westcentralus" })
    ).resolves.toEqual(sampleResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listServiceTags({ subscriptionId: "sub1", location: "westcentralus" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listServiceTags({ subscriptionId: "sub1", location: "westcentralus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listServiceTags({ subscriptionId: "sub1", location: "westcentralus" })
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
      client.listServiceTags(
        { subscriptionId: "sub1", location: "westcentralus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SERVICE_TAGS_PATH)).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(
      injected.listServiceTags({ subscriptionId: "sub1", location: "westcentralus" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SERVICE_TAGS_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "s", location: "l" }).success).toBe(true);
    }
  });

  test("service_tags_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_tags_list");
    if (!tool) {
      throw new Error("service_tags_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub1", location: "westcentralus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleResult));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_tags_list", { subscriptionId: "sub1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_tags_list", {
      subscriptionId: "sub1",
      location: "westcentralus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
