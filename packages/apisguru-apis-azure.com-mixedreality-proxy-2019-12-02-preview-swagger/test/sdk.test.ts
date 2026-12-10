import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MixedRealityProxyClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityRequest,
  type CheckNameAvailabilityResponse,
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
const LOCATION = "eastus2euap";
const NAME_REQUEST: CheckNameAvailabilityRequest = {
  name: "my-spatial-anchors-account",
  type: "Microsoft.MixedReality/spatialAnchorsAccounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.MixedReality/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MixedRealityProxyClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.MixedReality/register/action" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MixedRealityProxyClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MixedReality/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listOperations honours an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listOperations({ apiVersion: "2019-02-28-preview" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-02-28-preview");
  });

  test("checkNameAvailabilityLocal posts the body to the templated location path", async () => {
    const payload: CheckNameAvailabilityResponse = {
      nameAvailable: "false",
      reason: "AlreadyExists",
      message: "taken",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailabilityLocal(
      { subscriptionId: SUBSCRIPTION, location: LOCATION },
      NAME_REQUEST
    );
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.MixedReality/locations/${LOCATION}/checkNameAvailability`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NAME_REQUEST);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const page = { value: [{ name: "op" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(page)
    );
    const client = new MixedRealityProxyClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(page);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MixedRealityProxyClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MixedRealityProxyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.checkNameAvailabilityLocal({ subscriptionId: SUBSCRIPTION, location: ".." }, NAME_REQUEST)
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      traversal.checkNameAvailabilityLocal({ subscriptionId: "", location: LOCATION }, NAME_REQUEST)
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new MixedRealityProxyClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new MixedRealityProxyClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts a request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new MixedRealityProxyClient({ fetch: hanging, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listOperations({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new MixedRealityProxyClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new MixedRealityProxyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("check_name_availability_local validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MixedRealityProxyClient({ fetch }));
    const invalid = await server.callTool("check_name_availability_local", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      body: { name: "only-name" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("check_name_availability_local", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      body: NAME_REQUEST,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("check_name_availability_local forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: "true" }));
    const server = createMcpServer(new MixedRealityProxyClient({ fetch }));
    const result = await server.callTool("check_name_availability_local", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      body: NAME_REQUEST,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"nameAvailable\":\"true\"}");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NAME_REQUEST);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
