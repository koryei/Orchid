import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type QueryValue } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { encodePathValue, isBlockedHost, redactSecrets, sanitizeBody } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (url: URL, init: RequestInit | undefined, call: number) => Response): {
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
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("redteam: SSRF and origin override", () => {
  test("refuses metadata, loopback and local hosts in the base URL", () => {
    for (const baseUrl of [
      "http://169.254.169.254/latest/meta-data",
      "http://127.0.0.1:8080",
      "http://localhost:3000",
      "https://metadata.google.internal",
      "http://[::1]:9000",
    ]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/setup/v1/companies")).toThrow("Blocked host");
    }
    expect(isBlockedHost("sandbox-api.onsched.com")).toBe(false);
    expect(isBlockedHost("127.0.0.1")).toBe(true);
  });

  test("a hostile path cannot move the request off the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://sandbox-api.onsched.com" });
    for (const hostile of ["//evil.test/steal", "/\\evil.test/steal", "/setup/v1/../..//evil.test"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://sandbox-api.onsched.com");
      expect(url.hostname).toBe("sandbox-api.onsched.com");
    }
  });
});

describe("redteam: path traversal", () => {
  test("refuses ../, encoded traversal and separator smuggling in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    for (const hostile of ["../../admin", "%2e%2e%2fadmin", "..%2F..%2Fadmin", "a/b", "a\\b", "a\u0000b"]) {
      await expect(client.getLocation(hostile)).rejects.toThrow("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
    expect(encodePathValue("id", "loc-1")).toBe("loc-1");
    expect(() => encodePathValue("id", "..")).toThrow("Unsafe path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in bodies and query strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const pollutedBody = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    await expect(client.createLocation(pollutedBody)).rejects.toThrow("Forbidden key in request body");
    const nested = JSON.parse('{"name":"ok","meta":{"constructor":{"prototype":{"x":1}}}}') as unknown;
    expect(() => sanitizeBody(nested)).toThrow("Forbidden key in request body");
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/setup/v1/locations", pollutedQuery)).toThrow("Forbidden query parameter");
    expect(calls).toHaveLength(0);
    const probe = {} as { polluted?: unknown; x?: unknown };
    expect(probe.polluted).toBeUndefined();
    expect(probe.x).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("a clean nested body is deep-copied and forwarded unchanged", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = { name: "Main", address: { city: "Berlin", tags: ["a", "b"] } };
    await client.createLocation(body);
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF and control characters in header names, values and the token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const injectedValue = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injectedValue.getCompany()).rejects.toThrow("Invalid CRLF sequence");
    const injectedName = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test\r\nInjected": "1" } });
    await expect(injectedName.getCompany()).rejects.toThrow("Invalid header name");
    const injectedToken = new OrchidClient({ fetch, maxRetries: 0, accessToken: "abc\r\nX-Admin: true" });
    await expect(injectedToken.getCompany()).rejects.toThrow("Invalid CRLF sequence");
    const nulValue = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\u0000b" } });
    await expect(nulValue.getCompany()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("caps oversized and deeply nested MCP inputs instead of recursing forever", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "loc-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_location");
    if (!tool) {
      throw new Error("get_location tool missing");
    }
    expect(tool.inputSchema.safeParse({ path: { id: "a".repeat(5_000) } }).success).toBe(false);
    let deep: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      deep = { nested: deep };
    }
    const createTool = tools.find((entry) => entry.name === "create_location");
    if (!createTool) {
      throw new Error("create_location tool missing");
    }
    const result = await createTool.handler({ body: deep });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("hostile long input is rejected in linear time", () => {
    const started = Date.now();
    for (let index = 0; index < 200; index += 1) {
      expect(() => encodePathValue("id", "%2e%2e".repeat(2_000))).toThrow("Unsafe path parameter");
      expect(() => encodePathValue("id", "a".repeat(50_000) + "/")).toThrow("Unsafe path parameter");
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never leaks the access token into error messages", async () => {
    const token = "sk-live-super-secret-token";
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected Authorization: Bearer ${token}`);
    });
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.getCompany().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(token)).toBe(false);
    expect(message.includes("[redacted]")).toBe(true);
    expect(redactSecrets(`token=${token}`, [token])).toBe("token=[redacted]");
  });

  test("concurrent refreshes single-flight and stay isolated per client", async () => {
    let refreshes = 0;
    let current = "expired";
    let inFlight: Promise<string> | null = null;
    const refreshToken = (): Promise<string> => {
      if (current !== "expired") {
        return Promise.resolve(current);
      }
      inFlight ??= (async (): Promise<string> => {
        refreshes += 1;
        await sleep(5);
        current = "fresh-1";
        return current;
      })().finally(() => {
        inFlight = null;
      });
      return inFlight;
    };

    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return auth === "Bearer expired" ? json({ message: "expired" }, 401) : json({ id: "co-1" });
    });

    const call = async (): Promise<void> => {
      const token = await refreshToken();
      const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
      const result = await client.getCompany().catch(() => null);
      expect(result).toEqual({ id: "co-1" });
    };

    await Promise.all(Array.from({ length: 8 }, () => call()));
    expect(refreshes).toBe(1);
    expect(seen.filter((value) => value === "Bearer fresh-1")).toHaveLength(8);
    expect(seen.every((value) => !value.includes("fresh-1\r"))).toBe(true);
  });

  test("MCP error results are single-line and free of secrets", async () => {
    const token = "sk-mcp-secret-token";
    const { fetch } = mockFetch(() => {
      throw new Error(`boom\n${token}`);
    });
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes(token)).toBe(false);
    expect(text.includes("\n")).toBe(false);
  });
});
