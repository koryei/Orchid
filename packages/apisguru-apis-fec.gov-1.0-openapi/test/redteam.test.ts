import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { inspectInput } from "../src/security";

interface Recorded {
  url: string;
  headers: Headers;
}

function jsonPage(): Response {
  return new Response(JSON.stringify({ results: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(
  handler: (url: URL, call: number) => Response = () => jsonPage()
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

describe("red-team: SSRF and origin override", () => {
  test("rejects credential-bearing base URLs and non-HTTP schemes", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.open.fec.gov/v1" }).buildUrl("/filings/")).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/filings/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("hostile path parameters stay on the pinned origin and cannot change the host", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://api.open.fec.gov/v1" });
    await client.getCandidate("https://evil.test/steal");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.open.fec.gov");
    expect(url.host).toBe("api.open.fec.gov");
    expect(url.pathname).toBe("/v1/candidate/https%3A%2F%2Fevil.test%2Fsteal/");
  });

  test("query values cannot smuggle an absolute URL or a second host into the request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://api.open.fec.gov/v1" });
    await client.getCommittees({ q: "https://evil.test/@attacker", state: "//evil.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.open.fec.gov");
    expect(url.searchParams.get("q")).toBe("https://evil.test/@attacker");
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot segments in raw, encoded and double-encoded forms", async () => {
    const client = new OrchidClient();
    const hostile = ["../../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "%252e%252e/admin", "..\\..\\admin"];
    for (const value of hostile) {
      await expect(client.getCandidate(value)).rejects.toThrow("Path traversal blocked");
    }
  });

  test("blocks path parameters that would climb out of the API root via nested paths", async () => {
    const client = new OrchidClient();
    await expect(client.getScheduleABySubId("123/../../totals")).rejects.toThrow("Path traversal blocked");
    await expect(client.getTotals("..%2Fby_entity")).rejects.toThrow("Path traversal blocked");
  });

  test("still allows legitimate identifiers containing encoded slashes", async () => {
    const { fetch, calls } = recordingFetch();
    await new OrchidClient({ fetch }).getCandidate("H1/AZ01");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/candidate/H1%2FAZ01/");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__/constructor/prototype query keys without polluting Object.prototype", async () => {
    const client = new OrchidClient();
    const hostile = JSON.parse('{"__proto__": {"polluted": "yes"}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/candidates/", hostile)).toThrow("Forbidden parameter name");
    expect(() => client.buildUrl("/candidates/", { constructor: "x" })).toThrow("Forbidden parameter name");
    expect(() => client.buildUrl("/candidates/", { prototype: "x" })).toThrow("Forbidden parameter name");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tools reject prototype-polluting JSON payloads before any request", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse('{"__proto__": {"polluted": "yes"}}') as unknown;
    expect(inspectInput(hostile)).toBe("Input rejected: forbidden key __proto__");
    const result = await server.callTool("get_candidates", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("__proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF and malformed names in custom headers", async () => {
    const injectedHeader = new OrchidClient({ headers: { "X-Trace": "value\r\nSet-Cookie: stolen=1" } });
    await expect(injectedHeader.getFilings()).rejects.toThrow("Invalid CRLF sequence in header value");

    const injectedName = new OrchidClient({ headers: { "X-Bad Name": "value" } });
    await expect(injectedName.getFilings()).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in API keys and path parameters", async () => {
    const injectedKey = new OrchidClient({ apiKey: "abc\nX-Injected: 1" });
    expect(() => injectedKey.getFilings()).toThrow("Invalid control character");

    const injectedPath = new OrchidClient();
    await expect(injectedPath.getCandidate("H0AZ01\r\nHost: evil.test")).rejects.toThrow(
      "Invalid control character"
    );
  });

  test("rejects CRLF smuggled through a refreshed bearer token", async () => {
    const client = new OrchidClient({
      fetch: recordingFetch().fetch,
      refreshAccessToken: async () => "token\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.getCandidates()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("red-team: ReDoS and denial of service", () => {
  test("oversized strings are rejected before they reach a Zod schema", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/candidates/");
    if (!tool) {
      throw new Error("candidates tool missing");
    }
    const huge = "a".repeat(200_000);
    expect(inspectInput({ q: huge })).toBe("Input rejected: string too long");
    expect(tool.inputSchema.safeParse({ q: huge }).success).toBe(false);

    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_candidates", { q: huge });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("deeply nested payloads are rejected iteratively instead of overflowing the stack", () => {
    let payload: Record<string, unknown> = { leaf: true };
    for (let depth = 0; depth < 20_000; depth += 1) {
      payload = { nested: payload };
    }
    expect(inspectInput(payload)).toBe("Input rejected: nesting too deep");
  });

  test("oversized arrays are rejected by the strict schema while bounded ones pass", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/candidates/");
    if (!tool) {
      throw new Error("candidates tool missing");
    }
    const manyValues = Array.from({ length: 500 }, (_unused, index) => `C${index}`);
    expect(tool.inputSchema.safeParse({ committee_id: manyValues }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ committee_id: manyValues.slice(0, 10) }).success).toBe(true);
  });
});

describe("red-team: auth token leakage and OAuth refresh races", () => {
  test("API keys are redacted from HTTP error messages while status and body stay available", async () => {
    const secret = "SUPER-SECRET-KEY";
    const { fetch } = recordingFetch(
      () =>
        new Response(JSON.stringify({ message: `invalid api_key ${secret}` }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new OrchidClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.getCandidates().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("concurrent requests share exactly one token refresh and send a bearer header", async () => {
    const { fetch, calls } = recordingFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      refreshAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 12 }, () => client.getCandidates()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(12);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates the cached token so the next call refreshes again", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch((_url, call) =>
      call === 1 ? new Response(JSON.stringify({ message: "expired" }), { status: 401 }) : jsonPage()
    );
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      refreshAccessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.getCandidates()).rejects.toThrow("HTTP 401");
    await expect(client.getCandidates()).resolves.toEqual({ results: [] });
    expect(refreshes).toBe(2);
  });

  test("refresh failures are not cached and never leak the token into tool errors", async () => {
    let attempts = 0;
    const server = createMcpServer(
      new OrchidClient({
        fetch: recordingFetch().fetch,
        maxRetries: 0,
        refreshAccessToken: async () => {
          attempts += 1;
          throw new Error(`refresh failed for Bearer abc.def.ghi (api_key=kkkkkkkk)`);
        },
      })
    );
    const first = await server.callTool("get_candidates", {});
    expect(first.isError).toBe(true);
    expect(first.content[0]?.text).not.toContain("abc.def.ghi");
    expect(first.content[0]?.text).not.toContain("kkkkkkkk");
    await server.callTool("get_candidates", {});
    expect(attempts).toBe(2);
  });
});
