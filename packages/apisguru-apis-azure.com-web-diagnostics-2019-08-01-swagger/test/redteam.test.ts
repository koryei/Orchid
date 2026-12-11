import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { sanitizeJsonValue, sanitizePathParam } from "../src/security";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const scope = {
  subscriptionId: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
  resourceGroupName: "Sample-WestUSResourceGroup",
  siteName: "SampleApp",
};

const SECRET = "azure-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("absolute URLs and protocol-relative paths are refused", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("https://attacker.example/steal")).toThrow("Absolute URLs are not allowed");
    expect(() => client.buildUrl("//attacker.example/steal")).toThrow("Absolute URLs are not allowed");
    expect(() => client.buildUrl("/https://attacker.example")).not.toThrow();
    expect(client.buildUrl("/subscriptions/x").origin).toBe("https://management.azure.com");
  });

  test("credentials embedded in baseUrl are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials are not allowed in baseUrl"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments, encoded traversal and encoded slashes are refused", () => {
    for (const attack of ["../../subscriptions/x", "..%2f..%2fadmin", "a%2e%2e/b", "..\\admin", ".."]) {
      expect(() => sanitizePathParam("detectorName", attack)).toThrow("Unsafe path parameter");
    }
  });

  test("the SDK never emits a traversal segment and nothing is fetched", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.getSiteDetector({ ...scope, diagnosticCategory: "availability", detectorName: "../../admin" })
    ).toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("newline and oversized path parameters are refused", () => {
    expect(() => sanitizePathParam("siteName", "app\nHost: evil")).toThrow("Control character");
    expect(() => sanitizePathParam("siteName", "a".repeat(600))).toThrow("Path parameter too long");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped from parsed JSON payloads", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":2}');
    const clean = sanitizeJsonValue(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query keys and MCP tool inputs carrying polluting keys are refused", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions", hostileQuery)).toThrow("Forbidden query parameter");
    const server = createMcpServer(client);
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true},"siteName":"SampleApp"}');
    const result = await server.callTool("list_site_detector_responses", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values with control characters are refused", () => {
    expect(() => new OrchidClient({ headers: { "X-Evil\r\nHost": "x" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { "X-Evil": "a\r\nHost: attacker" } })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { Host: "attacker.example" } })).toThrow("Header not allowed");
  });

  test("a bearer token containing CRLF is never sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "good\r\nX-Injected: 1" });
    await expect(client.listSiteDetectorResponses(scope)).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested JSON responses are refused", async () => {
    let payload: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      payload = { child: payload };
    }
    expect(() => sanitizeJsonValue(payload)).toThrow("nested too deeply");
    const deepFetch: FetchLike = async () => new Response(JSON.stringify(payload), { status: 200 });
    const client = new OrchidClient({ fetch: deepFetch, maxRetries: 0 });
    await expect(client.listSiteDetectorResponses(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("oversized response bodies are refused before parsing", async () => {
    const huge = JSON.stringify({ value: "a".repeat(4096) });
    const bigFetch: FetchLike = async () => new Response(huge, { status: 200 });
    const client = new OrchidClient({ fetch: bigFetch, maxResponseBytes: 512, maxRetries: 0 });
    await expect(client.listSiteDetectorResponses(scope)).rejects.toThrow("Response body too large");
  });

  test("timeGrain validation stays linear on a pathological input", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = server.tools.find((entry) => entry.name === "get_site_detector_response");
    if (!tool) {
      throw new Error("get_site_detector_response tool missing");
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({
      ...scope,
      detectorName: "runtimeavailability",
      timeGrain: `PT${"1".repeat(100_000)}H`,
    });
    expect(parsed.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("error messages never contain the bearer token", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error(`upstream failed while using ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: leakyFetch, token: SECRET, maxRetries: 0 });
    const error = await client.listSiteDetectorResponses(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent requests share one OAuth refresh (single flight)", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET;
      },
    });
    await Promise.all([
      client.listSiteDetectorResponses(scope),
      client.listSiteDiagnosticCategories(scope),
      client.listSiteAnalyses({ ...scope, diagnosticCategory: "availability" }),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
    }
    client.invalidateToken();
    await client.listSiteDetectorResponses(scope);
    expect(refreshes).toBe(2);
  });

  test("every endpoint row resolves through the generic call runner", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    expect(tools.map((tool) => tool.operationId).sort()).toEqual(SDK_ENDPOINTS.map((e) => e.operationId).sort());
  });
});
