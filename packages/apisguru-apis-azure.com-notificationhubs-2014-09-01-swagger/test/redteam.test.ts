import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceResource,
  type QueryValue,
} from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const SUB = "0000-1111";
const RG = "my-rg";
const NS = "my-ns";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

function toolNamed(tools: readonly McpTool[], name: string): McpTool {
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} missing`);
  }
  return tool;
}

const NAMESPACE: NamespaceResource = {
  id: "/subscriptions/0/namespaces/my-ns",
  name: NS,
  location: "West US",
};

describe("redteam: SSRF and origin override", () => {
  test("blocks absolute URLs pointing at a foreign origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow("SSRF");
    expect(() => client.buildUrl("http://169.254.169.254/latest/meta-data")).toThrow("SSRF");
    expect(() => client.buildUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
  });

  test("rejects credential-bearing base URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("credentials are not allowed");
  });

  test("refuses to poll a cross-origin operation status link", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.namespacesGetLongRunningOperationStatus({
        operationStatusLink: "http://169.254.169.254/latest/meta-data",
      })
    ).rejects.toThrow("SSRF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes, backslashes and control characters", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch });
    const hostile = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "..\\admin", "a/../../b", ".."];
    for (const value of hostile) {
      await expect(
        client.namespacesGet({ subscriptionId: SUB, resourceGroupName: RG, namespaceName: value })
      ).rejects.toThrow("Path traversal blocked");
    }
    await expect(
      client.namespacesGet({ subscriptionId: SUB, resourceGroupName: RG, namespaceName: "\u0000admin" })
    ).rejects.toThrow("Control character");
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed percent-encoding and over-long segments", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.namespacesGet({ subscriptionId: SUB, resourceGroupName: RG, namespaceName: "%zz" })
    ).rejects.toThrow("Malformed percent-encoding");
    await expect(
      client.namespacesGet({ subscriptionId: SUB, resourceGroupName: RG, namespaceName: "n".repeat(513) })
    ).rejects.toThrow("Path parameter too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ from parsed responses", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":true},"value":[]}', { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.namespacesListAll({ subscriptionId: SUB });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("skips polluting keys in query parameters", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"evil","constructor":"evil","api-version":"2014-09-01"}') as Record<
      string,
      QueryValue
    >;
    const url = client.buildUrl("/subscriptions/x", query);
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2014-09-01");
  });

  test("strips polluting keys from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE, 201));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(
      '{"location":"West US","properties":{},"__proto__":{"polluted":true}}'
    ) as NamespaceCreateOrUpdateParameters;
    await client.namespacesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      body,
    });
    expect(calls[0]?.body ?? "").not.toContain("__proto__");
    expect(calls[0]?.body ?? "").toContain("West US");
  });
});

describe("redteam: header injection", () => {
  test("rejects CRLF in custom headers, auth tokens and invalid header names", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Evil": "a\r\nInjected: 1" } }).namespacesListAll({
        subscriptionId: SUB,
      })
    ).rejects.toThrow("Invalid CRLF");
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, headers: { "Bad Header": "x" } }).namespacesListAll({
        subscriptionId: SUB,
      })
    ).rejects.toThrow("Invalid header name");
    await expect(
      new OrchidClient({ fetch, maxRetries: 0, accessToken: "abc\r\nX-Injected: 1" }).namespacesListAll({
        subscriptionId: SUB,
      })
    ).rejects.toThrow("Invalid CRLF");
  });
});

describe("redteam: oversized and deeply nested payloads", () => {
  test("rejects oversized response bodies", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(1_048_577), { status: 200 }));
    await expect(new OrchidClient({ fetch, maxRetries: 0 }).namespacesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Response body too large"
    );
  });

  test("rejects deeply nested response payloads", async () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = [deep];
    }
    const { fetch } = mockFetch(() => json(deep));
    await expect(new OrchidClient({ fetch, maxRetries: 0 }).namespacesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "nesting limits"
    );
  });

  test("MCP guards reject huge strings, deep nesting and polluting keys before Zod runs", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: async () => json({}) }));
    const tool = toolNamed(tools, "namespaces_list_all");
    const huge = await tool.handler({ subscriptionId: "s".repeat(5_000) });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("maximum length");

    let deepInput: Record<string, unknown> = { subscriptionId: SUB };
    for (let i = 0; i < 20; i += 1) {
      deepInput = { subscriptionId: SUB, nested: deepInput };
    }
    const nested = await tool.handler(deepInput);
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting depth");

    const polluted = JSON.parse('{"subscriptionId":"s","__proto__":{"polluted":true}}');
    const proto = await tool.handler(polluted);
    expect(proto.isError).toBe(true);
    expect(proto.content[0]?.text).toContain("forbidden object key");
  });

  test("MCP Zod schemas cap field lengths", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: async () => json({}) }));
    const tool = toolNamed(tools, "namespaces_list_all");
    const result = await tool.handler({ subscriptionId: "s".repeat(513) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens from API error bodies", async () => {
    const { fetch } = mockFetch(() => json({ error: "Bearer s3cr3t-token-value" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.namespacesListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("s3cr3t-token-value");
      expect(JSON.stringify(error.body)).not.toContain("s3cr3t-token-value");
      expect(JSON.stringify(error.body)).toContain("[redacted]");
    }
  });

  test("concurrent requests share a single token refresh", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    await Promise.all(
      Array.from({ length: 5 }, () => client.namespacesListAll({ subscriptionId: SUB }))
    );
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer fresh-token");
    }
  });

  test("a failed refresh is not cached and rejects the pending requests", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE));
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshToken: async () => {
        attempts += 1;
        throw new Error("refresh denied");
      },
    });
    await expect(client.namespacesListAll({ subscriptionId: SUB })).rejects.toThrow("refresh denied");
    await expect(client.namespacesListAll({ subscriptionId: SUB })).rejects.toThrow("refresh denied");
    expect(attempts).toBe(2);
  });
});
