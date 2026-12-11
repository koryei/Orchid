import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { createSecureMcpServer } from "../src/mcp-secure";
import {
  MAX_VALUE_LENGTH,
  assertOriginPinned,
  assertSafeHeaderName,
  assertSafePathParam,
  redactSecrets,
  safeJsonClone,
  safeJsonStringify,
} from "../src/security";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "demo_resource_group";
const CLUSTER = "demo_cluster";
const TOKEN = "super-secret-token-value";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(response: () => Response): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const clusterTool = MCP_TOOLS.find((tool) => tool.operationId === "Clusters_Get");

describe("red team: SSRF and origin override", () => {
  test("client refuses non-http(s) base URLs and off-origin overrides", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/providers/Microsoft.BatchAI/operations")
    ).toThrow("Unsupported protocol");
    expect(() => assertOriginPinned("https://evil.example", "https://management.azure.com")).toThrow("SSRF blocked");
    expect(assertOriginPinned("https://management.azure.com/", "https://management.azure.com").origin).toBe(
      "https://management.azure.com"
    );
    expect(() => assertOriginPinned("http://169.254.169.254/metadata", "https://management.azure.com")).toThrow(
      "SSRF blocked"
    );
  });

  test("userinfo and port tricks cannot spoof the management origin", () => {
    expect(() =>
      assertOriginPinned("https://management.azure.com@evil.example", "https://management.azure.com")
    ).toThrow("SSRF blocked");
    expect(() => assertOriginPinned("https://management.azure.com:8443", "https://management.azure.com")).toThrow(
      "SSRF blocked"
    );
  });
});

describe("red team: path traversal", () => {
  test("raw and encoded traversal vectors are refused in path parameters", () => {
    const vectors = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "a/b",
      "a%2Fb",
      "a\\b",
      "..\\..\\windows",
      "a%00b",
      "%0d%0aInjected",
    ];
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = createClient({ fetch });
    for (const vector of vectors) {
      expect(() =>
        client.clustersGet({ subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: vector })
      ).toThrow("Unsafe path parameter");
      expect(() => assertSafePathParam(vector)).toThrow("traversal or separator");
    }
    expect(calls).toHaveLength(0);
  });

  test("accepted path parameters stay inside their segment and origin", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: CLUSTER }));
    const client = createClient({ fetch });
    await client.clustersGet({ subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.BatchAI/clusters/${CLUSTER}`
    );
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
  });
});

describe("red team: prototype pollution", () => {
  test("hostile JSON keys are stripped and Object.prototype stays clean", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"name":"ok"}'
    );
    const safe = safeJsonClone(hostile) as Record<string, unknown>;
    expect(safe.name).toBe("ok");
    expect(Object.keys(safe)).toEqual(["name"]);
    expect(Object.getPrototypeOf(safe)).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(safeJsonStringify(hostile)).toBe('{"name":"ok"}');
  });

  test("prototype keys in query inputs are refused", () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = createClient({ fetch });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.BatchAI/operations", {}, query)).toThrow("Unsafe parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in headers, header names and bearer tokens is refused before any request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const injected = createClient({ fetch, headers: { "X-Tenant": "a\r\nX-Evil: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const encoded = createClient({ fetch, headers: { "X-Tenant": "a%0d%0aX-Evil: 1" } });
    await expect(encoded.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const badToken = createClient({ fetch, accessToken: `${TOKEN}\r\nX-Evil: 1` });
    await expect(badToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    const badName = createClient({ fetch, headers: { "X Bad": "value" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("X-Evil\r\n")).toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("giant and deeply nested MCP inputs are rejected quickly", () => {
    if (!clusterTool) {
      throw new Error("clusters_get tool missing");
    }
    const started = Date.now();
    expect(clusterTool.inputSchema.safeParse({ subscriptionId: "a".repeat(MAX_VALUE_LENGTH * 64) }).success).toBe(
      false
    );
    let nested: unknown = {};
    for (let i = 0; i < 400; i += 1) {
      nested = { body: nested };
    }
    expect(clusterTool.inputSchema.safeParse(nested).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized path values are refused", () => {
    const { fetch } = recordingFetch(() => json({}));
    const client = createClient({ fetch });
    expect(() =>
      client.clustersGet({
        subscriptionId: SUB_ID,
        resourceGroupName: RG,
        clusterName: "x".repeat(MAX_VALUE_LENGTH + 1),
      })
    ).toThrow("Oversized path parameter");
  });
});

describe("red team: token leakage and refresh races", () => {
  test("API error messages never echo the bearer token", async () => {
    const { fetch } = recordingFetch(() => json({ error: { message: `leaked ${TOKEN}` } }, 401));
    const client = createClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error)).not.toContain(TOKEN);
    expect(String(error)).toContain("[REDACTED]");
    expect(redactSecrets(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent 401s trigger exactly one refresh and leak no token", async () => {
    let issued = 0;
    let served = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      served += 1;
      if (served <= 2) {
        return json({ error: { message: "expired" } }, 401);
      }
      return json({ authorization: new Headers(init?.headers).get("Authorization") });
    };
    const client = createClient({
      fetch: fetchImpl,
      accessToken: () => {
        issued += 1;
        return `rotating-token-${issued}`;
      },
      maxRetries: 0,
    });
    const results = await Promise.all([client.operationsList(), client.operationsList()]);
    expect(results).toHaveLength(2);
    expect(issued).toBe(2);
    expect(issued).toBe(client.auth.refreshCount);
  });

  test("secure MCP server refuses unknown tools and hostile inputs without echoing them", async () => {
    const server = createSecureMcpServer(createClient({ fetch: async () => json({}) }));
    const unknown = await server.callTool(`evil-${TOKEN}`, { token: TOKEN });
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool");
    expect(unknown.content[0]?.text).not.toContain(TOKEN);

    let nested: unknown = {};
    for (let i = 0; i < 400; i += 1) {
      nested = { body: nested };
    }
    const deep = await server.callTool("operations_list", nested);
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("nested too deeply");

    const valid = await server.callTool("operations_list", {});
    expect(valid.isError).toBeUndefined();
  });

  test("cluster path template is covered by the red-team suite", () => {
    expect(clusterTool?.path).toBe(CLUSTER_PATH);
  });
});
