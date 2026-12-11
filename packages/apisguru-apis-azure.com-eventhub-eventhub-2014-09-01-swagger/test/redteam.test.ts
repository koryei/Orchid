import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { NAMESPACE, NAMESPACE_RESOURCE, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
  redirect: RequestRedirect | undefined;
}

function capturingFetch(response: () => Response): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      redirect: init?.redirect,
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const NS_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const NS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}";

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative path templates cannot escape the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("//evil.test/steal", { subscriptionId: SUB_ID })).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("https://evil.test/steal", { subscriptionId: SUB_ID })).toThrow("URL origin mismatch");
    const url = client.buildUrl("/providers/Microsoft.EventHub/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("base URLs with embedded credentials or non-http protocols are rejected", () => {
    const withCredentials = new OrchidClient({
      baseUrl: "https://user:secret@management.azure.com",
      subscriptionId: SUB_ID,
    });
    expect(() => withCredentials.buildUrl("/operations")).toThrow("must not contain credentials");
    const javascriptUrl = new OrchidClient({ baseUrl: "javascript:alert(1)", subscriptionId: SUB_ID });
    expect(() => javascriptUrl.buildUrl("/operations")).toThrow("Unsupported protocol");
    const fileUrl = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileUrl.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("requests disable redirect following so responses cannot be re-originated", async () => {
    const { fetch, calls } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getNamespace(NS_PARAMS);
    expect(calls[0]?.redirect).toBe("error");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot-segments, encoded slashes and encoded dot-segments are rejected", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
    const payloads = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "%2E%2E%5Cother",
      "a%2Fb",
      "a\\b",
      "..",
      "with\u0000nul",
      "bad%zz",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl(template, { subscriptionId: SUB_ID, resourceGroupName: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("safe path parameters stay in a single encoded segment", async () => {
    const { fetch, calls } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getNamespace({ resourceGroupName: "rg.prod_1", namespaceName: "ns-prod-1" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg.prod_1/providers/Microsoft.EventHub/namespaces/ns-prod-1`
    );
    expect(() =>
      client.buildUrl(NS_TEMPLATE, { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP })
    ).toThrow("Missing required path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("unsafe request body keys are refused before serialization", async () => {
    const { fetch } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const polluted = JSON.parse('{"location":"westus","__proto__":{"polluted":true}}');
    await expect(client.createOrUpdateNamespace(NS_PARAMS, polluted)).rejects.toThrow("Unsafe payload key");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.updateNamespace(NS_PARAMS, nested)).rejects.toThrow("Unsafe payload key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("unsafe query keys and cyclic payloads are refused", async () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const pollutedQuery: Record<string, string> = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/operations", {}, pollutedQuery)).toThrow("Unsafe query parameter");
    const { fetch } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const cyclicClient = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const cyclic: Record<string, unknown> = { location: "westus" };
    cyclic.self = cyclic;
    await expect(
      cyclicClient.createOrUpdateNamespace(NS_PARAMS, cyclic as unknown as { location: string })
    ).rejects.toThrow("nesting too deep");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF sequences in custom headers and tokens are rejected", async () => {
    const { fetch, calls } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const headerClient = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: evil" },
    });
    await expect(headerClient.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: "token\nX-Injected: evil",
    });
    await expect(tokenClient.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("invalid header names and control characters in query values are rejected", async () => {
    const { fetch } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "Bad Header": "value" } });
    await expect(client.getNamespace(NS_PARAMS)).rejects.toThrow("Invalid header name");
    const queryClient = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => queryClient.buildUrl("/operations", {}, { "api-version": "2014-09-01\r\nX: y" })).toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("redteam: ReDoS and oversized payload denial of service", () => {
  test("MCP schemas reject deeply nested input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: capturingFetch(() => jsonResponse({})).fetch }));
    const nested: Record<string, unknown> = {};
    let cursor = nested;
    for (let index = 0; index < 40; index += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    const result = await server.callTool("namespaces_get", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("MCP schemas reject oversized arrays and strings quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: capturingFetch(() => jsonResponse({})).fetch }));
    const wide = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      extra: Array.from({ length: 5_000 }, () => "x"),
    };
    const started = Date.now();
    const wideResult = await server.callTool("namespaces_get", wide);
    const hugeResult = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "a".repeat(300_000),
    });
    expect(wideResult.isError).toBe(true);
    expect(hugeResult.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("path parameter validation stays linear on pathological dotted input", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const pathological = `${".".repeat(50_000)}a`;
    const started = Date.now();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: pathological })).toThrow(
      "Unsafe path parameter"
    );
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("transport errors redact the bearer token", async () => {
    const token = "super-secret-token-value";
    const failingFetch: FetchLike = async () => {
      throw new Error(`connection refused while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: failingFetch, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("concurrent requests share a single in-flight token refresh", async () => {
    const { fetch } = capturingFetch(() => jsonResponse(NAMESPACE_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getNamespace(NS_PARAMS), client.getNamespace(NS_PARAMS), client.getNamespace(NS_PARAMS)]);
    expect(refreshes).toBe(1);
  });
});
