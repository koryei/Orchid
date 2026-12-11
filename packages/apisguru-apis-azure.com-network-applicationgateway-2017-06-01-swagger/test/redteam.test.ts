import { describe, expect, test } from "bun:test";
import {
  ApplicationGatewayClient,
  ApiError,
  createClient,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const GATEWAY = "appGw1";
const TOKEN = "supersecret-token-value-1234";
const LIST_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";
const GATEWAY_KEY = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, applicationGatewayName: GATEWAY };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function recordingFetch(handler: () => Response): { fetchImpl: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return handler();
  };
  return { fetchImpl, urls };
}

async function rejectWithPathParam(value: string, pattern: RegExp): Promise<void> {
  const client = createClient({ fetch: recordingFetch(() => json({})).fetchImpl, maxRetries: 0 });
  await expect(
    client.call("GET", GATEWAY_TEMPLATE, { path: { ...GATEWAY_KEY, applicationGatewayName: value } })
  ).rejects.toThrow(pattern);
}

describe("redteam: SSRF and origin handling", () => {
  test("path segments and protocol-relative paths cannot move the request to another host", async () => {
    const client = createClient({ fetch: recordingFetch(() => json({})).fetchImpl });
    const url = client.buildUrl("/subscriptions/x//evil.test/steal");
    expect(url.host).toBe("management.azure.com");
    expect(url.protocol).toBe("https:");

    await expect(
      client.call("GET", GATEWAY_TEMPLATE, { path: { ...GATEWAY_KEY, applicationGatewayName: "https://evil.test" } })
    ).rejects.toThrow(/Path separator/);
    await expect(
      client.call("GET", GATEWAY_TEMPLATE, { path: { ...GATEWAY_KEY, applicationGatewayName: "//evil.test" } })
    ).rejects.toThrow(/Path separator/);
  });

  test("non-http schemes are refused and query values cannot override api-version", async () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => createClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow("Unsupported protocol");

    const recorded = recordingFetch(() => json({}));
    const client = createClient({ fetch: recorded.fetchImpl });
    await client.call("GET", GATEWAY_TEMPLATE, {
      path: { ...GATEWAY_KEY, applicationGatewayName: "appGw1?api-version=1999-01-01#frag" },
    });
    const sent = new URL(recorded.urls[0] ?? "");
    expect(sent.host).toBe("management.azure.com");
    expect(sent.searchParams.get("api-version")).toBe("2017-06-01");
    expect(sent.searchParams.get("frag")).toBeNull();
    expect(sent.pathname).toContain("appGw1%3Fapi-version%3D1999-01-01%23frag");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots, encoded slashes and backslashes are rejected", async () => {
    await rejectWithPathParam("..", /Path traversal segment rejected/);
    await rejectWithPathParam(".", /Path traversal segment rejected/);
    await rejectWithPathParam("..%2f..%2fsubscriptions", /Path separator/);
    await rejectWithPathParam("%2e%2e%2f", /Path separator/);
    await rejectWithPathParam("%252e%252e%252f", /Path separator/);
    await rejectWithPathParam("..%5c..%5cwindows", /Path separator/);
    await rejectWithPathParam("appGw1/../../other", /Path separator/);
    await rejectWithPathParam("appGw1\\..\\other", /Path separator/);
  });

  test("control characters and oversized path parameters are rejected", async () => {
    await rejectWithPathParam("appGw\r\nX-Injected: 1", /Control character in path parameter/);
    await rejectWithPathParam("appGw%0d%0aX-Injected:%201", /Control character in path parameter/);
    await rejectWithPathParam("a".repeat(300), /Path parameter too long/);

    const recorded = recordingFetch(() => json({}));
    const client = createClient({ fetch: recorded.fetchImpl });
    await client.call("GET", GATEWAY_TEMPLATE, { path: GATEWAY_KEY });
    expect(new URL(recorded.urls[0] ?? "").host).toBe("management.azure.com");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype in a JSON body are refused before any request", async () => {
    const recorded = recordingFetch(() => json({}));
    const client = createClient({ fetch: recorded.fetchImpl });
    const protoBody: unknown = JSON.parse('{"location":"westus","__proto__":{"polluted":"yes"}}');
    await expect(client.call("PUT", GATEWAY_TEMPLATE, { path: GATEWAY_KEY, body: protoBody })).rejects.toThrow(
      /Prototype pollution key rejected/
    );
    const constructorBody: unknown = JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}}}');
    await expect(client.call("PUT", GATEWAY_TEMPLATE, { path: GATEWAY_KEY, body: constructorBody })).rejects.toThrow(
      /Prototype pollution key rejected/
    );
    expect(recorded.urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys are refused", () => {
    const client = createClient();
    const protoQuery: Record<string, QueryValue> = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/providers", protoQuery)).toThrow(/Prototype pollution key rejected/);
    const constructorQuery: Record<string, QueryValue> = JSON.parse('{"constructor":"x"}');
    expect(() => client.buildUrl("/providers", constructorQuery)).toThrow(/Prototype pollution key rejected/);
    expect(() => client.buildUrl("/providers", { "$expand": "BackendHealthServer" })).not.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in the bearer token, header values and header names is refused", async () => {
    const recorded = recordingFetch(() => json({}));
    const badToken = createClient({ fetch: recorded.fetchImpl, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(badToken.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } })).rejects.toThrow(
      /Invalid CRLF sequence in header value/
    );

    const badValue = createClient({ fetch: recorded.fetchImpl, headers: { "X-Custom": "a\nb" }, maxRetries: 0 });
    await expect(badValue.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } })).rejects.toThrow(
      /Invalid CRLF sequence in header value/
    );

    const badName = createClient({ fetch: recorded.fetchImpl, headers: { "X-Bad\r\nInjected": "1" }, maxRetries: 0 });
    await expect(badName.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } })).rejects.toThrow(
      /Invalid header name/
    );
    expect(recorded.urls).toHaveLength(0);

    const good = recordingFetch(() => json({}));
    const ok = createClient({ fetch: good.fetchImpl, headers: { "X-Trace": "abc" } });
    await ok.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } });
    expect(good.urls).toHaveLength(1);
  });
});

describe("redteam: denial of service", () => {
  test("deeply nested, oversized and huge array payloads are refused before fetch", async () => {
    const recorded = recordingFetch(() => json({}));
    const client = createClient({ fetch: recorded.fetchImpl });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.call("PUT", GATEWAY_TEMPLATE, { path: GATEWAY_KEY, body: deep })).rejects.toThrow(
      /Payload nesting too deep/
    );
    await expect(
      client.call("PUT", GATEWAY_TEMPLATE, { path: GATEWAY_KEY, body: { location: "x".repeat(70_000) } })
    ).rejects.toThrow(/Payload too large/);
    await expect(
      client.call("PUT", GATEWAY_TEMPLATE, { path: GATEWAY_KEY, body: { tags: Array.from({ length: 2_000 }, () => "x") } })
    ).rejects.toThrow(/Payload array too large/);
    expect(recorded.urls).toHaveLength(0);
  });

  test("Zod MCP schemas reject adversarial long input in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "application_gateways_get");
    if (!tool) {
      throw new Error("application_gateways_get tool missing");
    }
    const started = performance.now();
    const longResult = tool.inputSchema.safeParse({
      subscriptionId: "a-".repeat(50_000),
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: GATEWAY,
    });
    const malformedResult = tool.inputSchema.safeParse({
      subscriptionId: "<script>",
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: "a".repeat(5_000),
    });
    const elapsed = performance.now() - started;
    expect(longResult.success).toBe(false);
    expect(malformedResult.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("MCP tool handlers surface sanitisation failures without calling the network", async () => {
    const recorded = recordingFetch(() => json({}));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch: recorded.fetchImpl }));
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("application_gateways_create_or_update", { ...GATEWAY_KEY, body: deep });
    expect(deepResult.isError).toBe(true);
    expect(deepResult.content[0]?.text).toContain("nesting too deep");

    const bigResult = await server.callTool("application_gateways_get", {
      ...GATEWAY_KEY,
      applicationGatewayName: "a".repeat(300),
    });
    expect(bigResult.isError).toBe(true);
    expect(bigResult.content[0]?.text.includes("a".repeat(300))).toBe(false);
    expect(recorded.urls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and races", () => {
  test("SDK errors never contain the bearer token", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${TOKEN}`);
    };
    const client = createClient({ fetch: failing, token: TOKEN, maxRetries: 0 });
    const thrown = await client.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } }).catch(
      (error: unknown) => error
    );
    expect(thrown instanceof Error).toBe(true);
    if (thrown instanceof Error) {
      expect(thrown.message).not.toContain(TOKEN);
      expect(thrown.message).toContain("[redacted]");
    }

    const httpClient = createClient({
      fetch: recordingFetch(() => json({ message: `bad token ${TOKEN}` }, 500)).fetchImpl,
      token: TOKEN,
      maxRetries: 0,
    });
    const httpError = await httpClient
      .call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } })
      .catch((error: unknown) => error);
    expect(httpError instanceof ApiError).toBe(true);
    if (httpError instanceof ApiError) {
      expect(httpError.message).not.toContain(TOKEN);
      expect(httpError.status).toBe(500);
    }
  });

  test("MCP tool error text never contains the bearer token", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`proxy denied Bearer ${TOKEN}`);
    };
    const server = createMcpServer(new ApplicationGatewayClient({ fetch: failing, token: TOKEN, maxRetries: 0 }));
    const result = await server.callTool("application_gateways_get", GATEWAY_KEY);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(TOKEN)).toBe(false);
  });

  test("concurrent requests never cross-contaminate Authorization headers", async () => {
    const seen: { path: string; auth: string }[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
      seen.push({ path: url.pathname, auth });
      return json({ ok: true });
    };
    const clientA = createClient({ fetch: fetchImpl, token: "token-a" });
    const clientB = createClient({ fetch: fetchImpl, token: "token-b" });
    await Promise.all([
      clientA.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-a" } }),
      clientB.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-b" } }),
      clientA.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-a" } }),
      clientB.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-b" } }),
      clientA.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-a" } }),
      clientB.call("GET", LIST_TEMPLATE, { path: { subscriptionId: "sub-b" } }),
    ]);
    expect(seen).toHaveLength(6);
    for (const entry of seen) {
      const expected = entry.path.includes("/subscriptions/sub-a/") ? "Bearer token-a" : "Bearer token-b";
      expect(entry.auth).toBe(expected);
    }
  });

  test("aborting one concurrent request leaves the other request intact", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(json({ ok: true })), 30);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    const controller = new AbortController();
    const client = createClient({ fetch: fetchImpl, maxRetries: 0 });
    const aborted = client.call("GET", LIST_TEMPLATE, {
      path: { subscriptionId: SUBSCRIPTION },
      signal: controller.signal,
    });
    const survivor = client.call("GET", LIST_TEMPLATE, { path: { subscriptionId: SUBSCRIPTION } });
    controller.abort();
    await expect(aborted).rejects.toThrow(/aborted/);
    await expect(survivor).resolves.toEqual({ ok: true });
  });
});
