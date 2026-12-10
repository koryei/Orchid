import { describe, expect, test } from "bun:test";
import { KustoClient, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpTools } from "../src/mcp.js";

const SUB = "11111111-2222-3333-4444-555555555555";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  headers: Record<string, string>;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    const recorded: Record<string, string> = {};
    headers.forEach((value, key) => {
      recorded[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      headers: recorded,
    });
    return queue.shift() ?? jsonResponse({ error: { message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("base URL with an embedded origin override cannot escape the configured origin", () => {
    const client = createClient({ subscriptionId: SUB, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/Microsoft.Kusto/operations");
    expect(url.origin).toBe("https://management.azure.com");

    const templateInjection = createClient({
      subscriptionId: SUB,
      baseUrl: "https://management.azure.com",
    });
    expect(() => templateInjection.buildUrl("/providers/Microsoft.Kusto/operations?x=@evil.test#")).toThrow(
      "Unsafe path template"
    );
  });

  test("backslash, whitespace and credential-bearing base URLs are rejected", () => {
    expect(() => createClient({ baseUrl: "https://management.azure.com\\@evil.test" }).buildUrl("/x")).toThrow(
      "Unsafe base URL"
    );
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "must not contain credentials"
    );
    expect(() => createClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("plain, encoded and double-encoded traversal are all rejected", () => {
    const client = createClient({ subscriptionId: SUB });
    const hostile = [
      "../evil",
      "..%2fevil",
      "%2e%2e%2fevil",
      "%252e%252e%252fevil",
      "a%2Fb",
      "a%5Cb",
      "..\\evil",
      "%00null",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{rg}", { rg: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("a benign path parameter is still percent-encoded exactly once", () => {
    const client = createClient({ subscriptionId: SUB });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{rg}", { rg: "rg with space" });
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/rg%20with%20space`);
  });
});

describe("redteam: prototype pollution", () => {
  test("query parameters with prototype keys are rejected", () => {
    const client = createClient({ subscriptionId: SUB });
    const query = JSON.parse('{"__proto__":"x","constructor":"y"}') as Record<string, string>;
    expect(Object.keys(query)).toContain("__proto__");
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations", {}, query)).toThrow(
      "Prototype pollution key rejected"
    );
  });

  test("JSON bodies carrying __proto__ or constructor keys never reach fetch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const hostile = JSON.parse(
      '{"location":"westus","sku":{"name":"L8s","tier":"Standard"},"__proto__":{"polluted":true}}'
    );
    await expect(client.clustersCreateOrUpdate("rg", "kusto1", hostile)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(mock.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF and bare control characters in custom headers are rejected", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const crlf = createClient({ fetch: mock.fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(crlf.clustersGet("rg", "kusto1")).rejects.toThrow("Invalid CRLF sequence");

    const nul = createClient({ fetch: mock.fetch, subscriptionId: SUB, headers: { "X-Trace": "a\u0000b" } });
    await expect(nul.clustersGet("rg", "kusto1")).rejects.toThrow("Invalid control character");

    expect(mock.calls.length).toBe(0);
  });

  test("invalid header names are rejected before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, headers: { "Bad Header\r\nX-Evil": "1" } });
    await expect(client.clustersGet("rg", "kusto1")).rejects.toThrow("Invalid header name");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: MCP schema denial of service", () => {
  test("deeply nested input is rejected without throwing", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "clusters_get");
    expect(tool).toBeDefined();
    let deep: Record<string, unknown> = { value: "x" };
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const parsed = tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "rg", clusterName: deep });
    expect(parsed?.success).toBe(false);
  });

  test("oversized arrays and records are rejected by strict schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "databases_add_principals");
    expect(tool).toBeDefined();
    const huge = Array.from({ length: 5000 }, (_, i) => ({ name: `p${i}`, role: "Admin", type: "User" }));
    const result = tool?.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: "rg",
      clusterName: "c",
      databaseName: "db",
      databasePrincipalListRequest: { value: huge },
    });
    expect(result?.success).toBe(false);
  });

  test("handler returns an error result for prototype-polluting input instead of crashing", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createMcpTools(new KustoClient({ fetch: mock.fetch, subscriptionId: SUB }));
    const getTool = tools.find((entry) => entry.name === "clusters_get");
    const hostile = JSON.parse(
      '{"subscriptionId":"' + SUB + '","resourceGroupName":"rg","clusterName":"c","__proto__":{"x":1}}'
    );
    const result = await getTool?.handler(hostile);
    expect(result?.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("a token echoed by the server is redacted from API errors", async () => {
    const secret = "super-secret-token-value";
    const mock = makeFetch([jsonResponse({ error: { message: `bad token ${secret}` } }, 401)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, accessToken: secret, baseDelayMs: 1 });
    const failure = client.clustersGet("rg", "kusto1");
    await expect(failure).rejects.toThrow("HTTP 401");
    await failure.catch((error: Error) => {
      expect(error.message.includes(secret)).toBe(false);
    });
  });

  test("concurrent requests share a single token refresh (no refresh race)", async () => {
    let refreshes = 0;
    const mock = makeFetch([jsonResponse({}), jsonResponse({}), jsonResponse({})]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "shared-token";
      },
    });
    await Promise.all([client.clustersGet("rg", "a"), client.clustersGet("rg", "b"), client.clustersGet("rg", "c")]);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.authorization).toBe("Bearer shared-token");
    }
  });
});
