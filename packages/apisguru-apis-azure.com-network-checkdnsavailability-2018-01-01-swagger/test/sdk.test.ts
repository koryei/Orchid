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

const SUBSCRIPTION = "subid";
const LOCATION = "westus";
const LABEL = "testdns";
const AZURE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(`${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`).toBe(`GET ${AZURE_PATH}`);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability decodes the result and builds the Azure URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: LABEL,
    });
    expect(result).toEqual({ available: false });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/CheckDnsNameAvailability`
    );
    expect(url.searchParams.get("domainNameLabel")).toBe(LABEL);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and honours an explicit api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({
      fetch,
      accessToken: "token-value",
      baseUrl: "https://example.test/arm",
    });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: LABEL,
      apiVersion: "2020-01-01",
    });
    expect(result.available).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/arm/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/CheckDnsNameAvailability`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("percent-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = new OrchidClient({ fetch });
    await client.checkDnsNameAvailability({
      subscriptionId: "sub id",
      location: "west/us",
      domainNameLabel: LABEL,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/subscriptions/sub%20id/");
    expect(url.pathname).toContain("/locations/west%2Fus/");
  });

  test("rejects empty path parameters before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: "",
        location: LOCATION,
        domainNameLabel: LABEL,
      })
    ).rejects.toThrow("Path parameter must not be empty");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ available: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: LABEL,
    });
    expect(result.available).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: LABEL,
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: LABEL,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: LABEL,
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a non-boolean availability flag", async () => {
    const { fetch } = mockFetch(() => json({ available: "yes" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: LABEL,
      })
    ).rejects.toThrow("Unexpected value for `available`");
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
      client.checkDnsNameAvailability(
        { subscriptionId: SUBSCRIPTION, location: LOCATION, domainNameLabel: LABEL },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/CheckDnsNameAvailability")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(AZURE_PATH);
    expect(tool?.operationId).toBe("CheckDnsNameAvailability");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("rejects invalid domain name labels", () => {
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("tool missing");
    }
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: "-bad-",
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: LABEL,
      }).success
    ).toBe(true);
  });

  test("handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: LABEL,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"available":true}');
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", {
      domainNameLabel: LABEL,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: LABEL,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-checkdnsavailability-2018-01-01-swagger"
    );
  });
});
