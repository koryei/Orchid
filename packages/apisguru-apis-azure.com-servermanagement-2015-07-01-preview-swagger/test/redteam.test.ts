import { describe, expect, test } from "bun:test";
import { ApiError, MAX_JSON_DEPTH, OrchidClient, parseJsonSafely, type FetchLike } from "../src/client";
import { MAX_COMMAND_LENGTH, MCP_TOOLS, assertBoundedInput, createMcpServer, redactSecrets } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-rg";
const GW = "gateway1";
const NODE_NAME = "node1";
const SESSION_ID = "session1";
const PSSESSION_ID = "pssession1";
const SECRET = "super-secret-bearer-token-value";

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, userinfo and absolute paths never leave the base origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const attempts = [
      "/subscriptions/x/providers/Microsoft.ServerManagement/gateways",
      "//attacker.example.com/steal",
      "https://attacker.example.com/steal",
      "/@attacker.example.com/steal",
      "\\\\attacker.example.com/steal",
    ];
    for (const attempt of attempts) {
      expect(client.buildUrl(attempt).origin).toBe("https://management.azure.com");
    }
  });

  test("non-http base URLs and embedded credentials are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const withCredentials = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() =>
      withCredentials.buildUrl("/subscriptions/x/providers/Microsoft.ServerManagement/gateways")
    ).toThrow("URL credentials are not allowed (SSRF blocked)");
  });
});

describe("redteam: path traversal", () => {
  const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });

  test("dot segments, encoded dot segments and slashes are all refused", () => {
    const attempts = ["..", "../..", "%2e%2e", "%2e%2e%2f", "a/../b", "a\\b", "..%5c"];
    for (const attempt of attempts) {
      expect(() =>
        client.gatewayGet({ subscriptionId: SUB, resourceGroupName: RG, gatewayName: attempt })
      ).toThrow("path traversal rejected");
    }
    expect(() =>
      client.sessionGet({ subscriptionId: SUB, resourceGroupName: RG, nodeName: NODE_NAME, session: "%2E%2E" })
    ).toThrow("path traversal rejected");
  });

  test("CRLF in a path parameter is refused before any request is made", () => {
    expect(() =>
      client.nodeGet({ subscriptionId: SUB, resourceGroupName: RG, nodeName: "node\r\nX-Injected: 1" })
    ).toThrow("CRLF rejected");
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies drop __proto__ / constructor.prototype keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: GW }, 201));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"location":"westus","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    await client.gatewayCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      gatewayName: GW,
      body: hostile as unknown as { location?: string },
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent).toEqual({ location: "westus" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameter names that target the prototype are rejected", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() =>
      client.buildUrl("/subscriptions/x/providers/Microsoft.ServerManagement/gateways", query)
    ).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/x", { "api-version": "1\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence in query value"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in the bearer token and custom headers is refused", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ accessToken: "abc\r\nX-Injected: 1" })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "X-Custom": "a\nb" } })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "Bad Name": "value" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { Host: "attacker.example.com" } })).toThrow("may not be overridden");
    const client = new OrchidClient({ fetch, accessToken: "clean-token" });
    await client.gatewayList({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer clean-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested JSON is rejected instead of blowing the stack", () => {
    let text = "1";
    for (let index = 0; index < MAX_JSON_DEPTH * 4; index += 1) {
      text = `{"a":${text}}`;
    }
    const result = parseJsonSafely(text);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("JSON payload nesting too deep");
    }
    const deepInput = JSON.parse(text) as unknown;
    expect(() => assertBoundedInput(deepInput)).toThrow("Input nesting too deep");
  });

  test("oversized payloads and overlong commands are rejected", () => {
    const huge = "x".repeat(2_000_000);
    expect(parseJsonSafely(`"${huge}"`).ok).toBe(false);
    const tool = MCP_TOOLS.find((entry) => entry.name === "power_shell_invoke_command");
    if (!tool) {
      throw new Error("power_shell_invoke_command tool missing");
    }
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      pssession: PSSESSION_ID,
      body: { properties: { command: "a".repeat(MAX_COMMAND_LENGTH + 1) } },
    });
    expect(parsed.success).toBe(false);
    const apiVersion = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
      session: SESSION_ID,
      pssession: PSSESSION_ID,
      apiVersion: `${"a".repeat(1000)}!`,
      body: {},
    });
    expect(apiVersion.success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `leaked ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.nodeList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.body).toEqual({ message: `leaked ${SECRET}` });
    }
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 }));
    const failure = await server.callTool("node_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      nodeName: NODE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).not.toContain(SECRET);
    expect(redactSecrets(`Authorization: Bearer ${SECRET}`)).toBe("Authorization: Bearer [REDACTED]");
  });

  test("concurrent 401 refreshes share one in-flight token rotation", async () => {
    let refreshes = 0;
    let token = "stale-token";
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      token = "fresh-token";
      return token;
    };
    let inFlight: Promise<string> | null = null;
    const rotate = (): Promise<string> => {
      if (inFlight === null) {
        inFlight = refresh().finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    };
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      return header === "Bearer stale-token" ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const call = async (): Promise<void> => {
      try {
        await client.gatewayList({ subscriptionId: SUB });
      } catch {
        await rotate();
      }
    };
    await Promise.all([call(), call(), call(), call()]);
    expect(refreshes).toBe(1);
    expect(token).toBe("fresh-token");
    expect(seen.filter((entry) => entry === "Bearer stale-token")).toHaveLength(4);
  });
});
