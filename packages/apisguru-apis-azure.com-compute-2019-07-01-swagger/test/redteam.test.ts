import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type QueryValue } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_ERROR_MESSAGE_LENGTH,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  SecurityError,
  redactSecrets,
  serializeJsonBody,
} from "../src/security";

const SUB = "00000000-0000-0000-0000-000000000000";
const VM_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function capture(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  throw new Error("Expected an Error instance");
}

describe("hostile input: SSRF and origin override", () => {
  test("a protocol-relative path stays on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).toBe("//evil.example/steal");
  });

  test("base URLs with embedded credentials are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:secret@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations")).toThrow(SecurityError);
  });

  test("non-HTTP protocols are refused before any request", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("hostile input: path traversal", () => {
  test("dot segments, encoded separators, backslashes and CRLF are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const hostileValues = ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "a%2Fb", "..\\admin", "vm\r\nX: 1"];
    for (const hostile of hostileValues) {
      expect(() =>
        client.expandPath(VM_TEMPLATE, { resourceGroupName: "rg", vmName: hostile })
      ).toThrow(SecurityError);
    }
  });

  test("benign values are still expanded and percent-encoded", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const path = client.expandPath(VM_TEMPLATE, { resourceGroupName: "my group", vmName: "vm/1" });
    expect(path).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group/providers/Microsoft.Compute/virtualMachines/vm%2F1`
    );
  });

  test("oversized path parameters are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() =>
      client.expandPath(VM_TEMPLATE, { resourceGroupName: "rg", vmName: "v".repeat(MAX_PATH_PARAM_LENGTH + 1) })
    ).toThrow(SecurityError);
  });
});

describe("hostile input: prototype pollution", () => {
  test("pollution keys in JSON bodies are refused and never touch the prototype", () => {
    const direct = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => serializeJsonBody(direct)).toThrow(SecurityError);
    const nested = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as Record<string, unknown>;
    expect(() => serializeJsonBody(nested)).toThrow(SecurityError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(serializeJsonBody({ location: "westus" })).toBe('{"location":"westus"}');
  });

  test("pollution keys in query parameters are refused", () => {
    const client = new OrchidClient();
    const protoQuery = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", protoQuery)).toThrow(SecurityError);
    const constructorQuery = JSON.parse('{"constructor":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Compute/operations", constructorQuery)).toThrow(
      SecurityError
    );
  });
});

describe("hostile input: CRLF and header injection", () => {
  test("CRLF in custom header values is refused before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Injected: 1" } });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("invalid header names are refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const badHeaders = JSON.parse('{"X Bad":"1"}') as Record<string, string>;
    const client = new OrchidClient({ fetch, headers: badHeaders });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "Invalid header name"
    );
    expect(calls).toHaveLength(0);
  });

  test("CRLF in the bearer token is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("hostile input: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_BODY_DEPTH + 8; i += 1) {
      deep = { nested: deep };
    }
    expect(() => serializeJsonBody(deep)).toThrow("nesting limit");
  });

  test("bodies with too many nodes are refused", () => {
    const wide = Array.from({ length: MAX_BODY_NODES + 1 }, () => 0);
    expect(() => serializeJsonBody(wide)).toThrow("node limit");
  });

  test("redaction stays bounded on adversarial error text", () => {
    const secret = "tok_live_abcdefghijklmnop";
    const hostile = `Bearer ${secret} ${"a.".repeat(20_000)}`;
    const started = Date.now();
    const out = redactSecrets(hostile, secret);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(out).not.toContain(secret);
    expect(out.length).toBeLessThanOrEqual(MAX_ERROR_MESSAGE_LENGTH + "[truncated]".length);
    expect(redactSecrets("failed with eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig")).not.toContain(
      "eyJhbGciOiJIUzI1NiJ9"
    );
  });

  test("MCP schemas reject traversal, CRLF, pollution, deep nesting and oversized values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const traversal = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "../../secrets" },
    });
    expect(traversal.isError).toBe(true);
    const crlf = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "vm" },
      headers: { "X-Test": "a\r\nb" },
    });
    expect(crlf.isError).toBe(true);
    const polluted = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "vm" },
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(polluted.isError).toBe(true);
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_BODY_DEPTH + 8; i += 1) {
      deep = { nested: deep };
    }
    const deepResult = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "vm" },
      body: deep,
    });
    expect(deepResult.isError).toBe(true);
    const oversizedPath = await server.callTool("virtual_machines_get", {
      path: { resourceGroupName: "rg", vmName: "v".repeat(MAX_PATH_PARAM_LENGTH + 1) },
    });
    expect(oversizedPath.isError).toBe(true);
    const oversizedQuery = await server.callTool("virtual_machines_list", {
      path: { resourceGroupName: "rg" },
      query: { filter: "f".repeat(MAX_QUERY_VALUE_LENGTH + 1) },
    });
    expect(oversizedQuery.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("hostile input: token leakage and refresh races", () => {
  test("tokens never leak into MCP tool error text", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const server = createMcpServer(
      new OrchidClient({ fetch: fetchImpl, maxRetries: 0, accessToken: token }),
      token
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(token);
    expect(text).toContain("[redacted]");
  });

  test("ApiError messages never embed the bearer token", async () => {
    const token = "another-secret-token";
    const { fetch } = mockFetch(() => json({ error: { code: "InvalidAuthenticationToken" } }, 401));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = capture(
      await client.request("GET", "/providers/Microsoft.Compute/operations").catch((err: unknown) => err)
    );
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).not.toContain(token);
    expect((error as ApiError).status).toBe(401);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const refreshToken = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, refreshToken });
    await Promise.all([
      client.request("GET", "/providers/Microsoft.Compute/operations"),
      client.request("GET", "/providers/Microsoft.Compute/operations"),
      client.request("GET", "/providers/Microsoft.Compute/operations"),
      client.request("GET", "/providers/Microsoft.Compute/operations"),
      client.request("GET", "/providers/Microsoft.Compute/operations"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    const authHeaders = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(authHeaders).toEqual(new Set(["Bearer token-1"]));
  });

  test("a failed refresh is not cached for later requests", async () => {
    let attempts = 0;
    const refreshToken = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "fresh-token";
    };
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, refreshToken });
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).rejects.toThrow(
      "refresh failed"
    );
    await expect(client.request("GET", "/providers/Microsoft.Compute/operations")).resolves.toEqual({
      value: [],
    });
    expect(attempts).toBe(2);
  });
});
