import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { SECURE_MCP_TOOLS, createSecureMcpServer } from "../src/secure-mcp";
import { SecureComputeClient, createTokenRefresher } from "../src/secure";
import {
  MAX_PAYLOAD_DEPTH,
  redactSecrets,
  safeBaseUrl,
  safeHeaderName,
  safePathParameter,
  sanitizePayload,
} from "../src/security";

const SUB = "11111111-2222-3333-4444-555555555555";
const TOKEN = "Bearer super-secret-token-value";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function deeplyNested(levels: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < levels; i += 1) {
    value = { nested: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses base URLs with embedded credentials, private hosts or bad schemes", () => {
    expect(() => safeBaseUrl("https://management.azure.com@evil.test")).toThrow("SSRF blocked");
    expect(() => safeBaseUrl("http://169.254.169.254/metadata")).toThrow("SSRF blocked");
    expect(() => safeBaseUrl("http://localhost:8080")).toThrow("SSRF blocked");
    expect(() => safeBaseUrl("http://10.0.0.5")).toThrow("SSRF blocked");
    expect(() => safeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(safeBaseUrl("https://management.azure.com/")).toBe("https://management.azure.com");
  });

  test("keeps every request on the configured origin", () => {
    const client = new SecureComputeClient({ fetch: recordingFetch().fetch });
    const plain = client.buildUrl("/providers/Microsoft.Compute/operations");
    expect(plain.origin).toBe("https://management.azure.com");
    const injected = client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", {
      subscriptionId: SUB,
    });
    expect(injected.origin).toBe("https://management.azure.com");
    expect(injected.host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses raw, encoded and double-encoded traversal in path parameters", () => {
    expect(() => safePathParameter("vmName", "../../secrets")).toThrow("path traversal");
    expect(() => safePathParameter("vmName", "..%2f..%2fsecrets")).toThrow("path traversal");
    expect(() => safePathParameter("vmName", "%2e%2e%2fmetadata")).toThrow("path traversal");
    expect(() => safePathParameter("vmName", "..\\..\\windows")).toThrow("path traversal");
    expect(() => safePathParameter("vmName", "vm\r\nHost: evil.test")).toThrow("control characters");
    expect(() => safePathParameter("vmName", "bad%zz")).toThrow("percent encoding");
    expect(safePathParameter("vmName", "my-vm_1")).toBe("my-vm_1");
  });

  test("the hardened tool schema rejects traversal before any request", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createSecureMcpServer(new SecureComputeClient({ fetch }));
    const result = await server.callTool("virtual_machines_get", {
      path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "../../../etc/passwd" },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in JSON bodies", () => {
    const protoAttack = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(() => sanitizePayload(protoAttack)).toThrow("forbidden object key");
    const ctorAttack = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(() => sanitizePayload(ctorAttack)).toThrow("forbidden object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitised bodies are null-prototype copies", () => {
    const clean = sanitizePayload({ location: "westus", tags: { a: "b" } }) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(clean.location).toBe("westus");
    expect(Object.getPrototypeOf(clean.tags as object)).toBeNull();
  });

  test("query parameter names can not pollute Object.prototype", () => {
    const client = new SecureComputeClient({ fetch: recordingFetch().fetch });
    const polluted = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", undefined, polluted)).toThrow(
      "forbidden object key"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and malformed header names", () => {
    const { fetch } = recordingFetch();
    expect(() => new SecureComputeClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new SecureComputeClient({ fetch, headers: { "X-Test": "a\u0000b" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => safeHeaderName("Bad Header")).toThrow("Invalid header name");
    expect(() => safeHeaderName("X-Inject:1")).toThrow("Invalid header name");
    expect(safeHeaderName("X-Ok_Header.1")).toBe("X-Ok_Header.1");
  });

  test("authorization headers with CRLF never reach fetch", async () => {
    const { fetch, calls } = recordingFetch();
    expect(
      () => new SecureComputeClient({ fetch, headers: { Authorization: `${TOKEN}\r\nX-Evil: 1` } })
    ).toThrow("Invalid CRLF sequence in header value");
    await expect(
      new SecureComputeClient({ fetch }).call("Operations_List")
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deep nesting and oversized payloads quickly", () => {
    const started = Date.now();
    expect(() => sanitizePayload(deeplyNested(MAX_PAYLOAD_DEPTH + 5))).toThrow("nested too deeply");
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(() => sanitizePayload("x".repeat(70_000))).toThrow("too long");
    const wide: Record<string, number> = {};
    for (let i = 0; i < 25_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => sanitizePayload(wide)).toThrow("too large");
  });

  test("the hardened tool schema rejects pathological input without hanging", () => {
    const tool = SECURE_MCP_TOOLS.find((entry) => entry.operationId === "AvailabilitySets_CreateOrUpdate");
    if (!tool) throw new Error("AvailabilitySets_CreateOrUpdate tool missing");
    const started = Date.now();
    const deep = tool.inputSchema.safeParse({
      path: { subscriptionId: SUB, resourceGroupName: "rg", availabilitySetName: "as1" },
      body: deeplyNested(MAX_PAYLOAD_DEPTH + 5),
    });
    expect(deep.success).toBe(false);
    const polluted = tool.inputSchema.safeParse({
      path: { subscriptionId: SUB, resourceGroupName: "rg", availabilitySetName: "as1" },
      body: JSON.parse('{"__proto__":{"polluted":true}}') as unknown,
    });
    expect(polluted.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages never contain the authorization token", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected authorization ${TOKEN}`);
    };
    const server = createSecureMcpServer(
      new SecureComputeClient({ fetch: fetchImpl, headers: { Authorization: TOKEN }, maxRetries: 0, baseDelayMs: 1 })
    );
    const result = await server.callTool("virtual_machines_get", {
      path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm-1" },
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("super-secret-token-value");
    expect(text).toContain("[redacted]");
  });

  test("HTTP failures keep their status while redacting the response body", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: `invalid credential ${TOKEN}` }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const server = createSecureMcpServer(new SecureComputeClient({ fetch: fetchImpl, headers: { Authorization: TOKEN } }));
    const result = await server.callTool("virtual_machines_get", {
      path: { subscriptionId: SUB, resourceGroupName: "rg", vmName: "vm-1" },
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.startsWith("401:")).toBe(true);
    expect(text).not.toContain("super-secret-token-value");
  });

  test("redactSecrets removes bearer tokens and keyed secrets", () => {
    const redacted = redactSecrets(`${TOKEN} api-key=abcdef123456 password: hunter2`, ["hunter2"]);
    expect(redacted).not.toContain("super-secret-token-value");
    expect(redacted).not.toContain("abcdef123456");
    expect(redacted).not.toContain("hunter2");
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent 401 responses trigger exactly one OAuth refresh", async () => {
    let issued = 0;
    const refresher = createTokenRefresher({
      getToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => refresher.refresh()));
    expect(issued).toBe(1);
    expect(refresher.refreshCount()).toBe(1);
    expect(new Set(results).size).toBe(1);
    await refresher.refresh();
    expect(refresher.refreshCount()).toBe(2);
  });
});

describe("redteam: hardened catalogue parity", () => {
  test("hardened tools cover every OpenAPI operation with a strict schema and handler", () => {
    expect(SECURE_MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(SECURE_MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)
    );
    for (const tool of SECURE_MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});
