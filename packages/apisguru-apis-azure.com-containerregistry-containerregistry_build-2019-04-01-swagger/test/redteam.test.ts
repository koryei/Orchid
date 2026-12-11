import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  TokenCache,
  assertSafePayload,
  redactSecrets,
  safeHeaderValue,
  safePathSegment,
  safeRecord,
} from "../src/security";

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "myResourceGroup",
  registryName: "myRegistry",
};

function recordingFetch(status = 200, body: unknown = { value: [] }): {
  fetch: FetchLike;
  urls: string[];
} {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses non-http(s) base URLs instead of fetching them", () => {
    for (const baseUrl of ["javascript:alert(1)", "file:///etc/passwd", "ftp://example.test"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/runs")).toThrow("Unsupported protocol");
    }
  });

  test("keeps every request on the configured origin even with hostile paths", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const probes = ["//evil.example.com/steal", "/@evil.example.com/", "/..//evil.example.com"];
    for (const probe of probes) {
      const url = client.buildUrl(probe);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects dot segments, encoded separators and control characters", () => {
    const hostile = [
      "../../etc/passwd",
      "..%2f..%2fsecret",
      "%2e%2e",
      "a/b",
      "a%2Fb",
      "a\\b",
      "a?x=1",
      "a#frag",
      "a%00b",
      "a%zz",
    ];
    for (const runId of hostile) {
      expect(() => safePathSegment(runId, "runId")).toThrow();
    }
  });

  test("the SDK refuses traversal before it ever calls fetch", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.runsGet({ ...SCOPE, runId: "../tasks/other" })).rejects.toThrow(
      "path parameter"
    );
    await expect(
      client.tasksDelete({ ...SCOPE, taskName: "..%2f..%2fsubscriptions" })
    ).rejects.toThrow("path parameter");
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertSafePayload(polluted)).toThrow("Forbidden object key");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<
      string,
      unknown
    >;
    expect(() => assertSafePayload(nested)).toThrow("Forbidden object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the SDK refuses a polluted body and leaves Object.prototype intact", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"isArchiveEnabled":true,"__proto__":{"polluted":true}}') as {
      isArchiveEnabled: boolean;
    };
    await expect(client.runsUpdate({ ...SCOPE, runId: "r1" }, body)).rejects.toThrow(
      "Forbidden object key"
    );
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("header records reject prototype keys and query keys stay inert data", () => {
    const pollutedHeaders = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => safeRecord(pollutedHeaders)).toThrow("Forbidden header name");
    expect(() => new OrchidClient({ headers: pollutedHeaders })).toThrow("Forbidden header name");

    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, QueryValue>;
    const url = client.buildUrl("/runs", query);
    expect(url.pathname).toBe("/runs");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CR and LF in header values and access tokens", async () => {
    expect(() => safeHeaderValue("ok")).not.toThrow();
    expect(() => safeHeaderValue("a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");

    const { fetch, urls } = recordingFetch();
    const injectedHeader = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "trace\r\nX-Admin: true" },
    });
    await expect(injectedHeader.tasksList(SCOPE)).rejects.toThrow("Invalid CRLF sequence");

    const injectedToken = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: "token-value\nX-Admin: true",
    });
    await expect(injectedToken.tasksList(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("oversized path parameters are rejected without pathological regex time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "tasks_get");
    if (!tool) {
      throw new Error("tasks_get tool missing");
    }
    const started = Date.now();
    const oversized = tool.inputSchema.safeParse({ ...SCOPE, taskName: "a".repeat(200_000) });
    const adversarial = tool.inputSchema.safeParse({ ...SCOPE, taskName: `${"a-".repeat(50_000)}!` });
    const elapsed = Date.now() - started;
    expect(oversized.success).toBe(false);
    expect(adversarial.success).toBe(false);
    expect(elapsed).toBeLessThan(2000);
  });

  test("deeply nested payloads are refused by the depth guard", () => {
    const depth = 200;
    const deep = JSON.parse(`${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`) as Record<
      string,
      unknown
    >;
    expect(() => assertSafePayload(deep)).toThrow("Payload nesting too deep");
    expect(() => assertSafePayload("x".repeat(9000))).toThrow("Payload string too long");
  });

  test("the MCP server reports oversized input as an error result, not a crash", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const result = await server.callTool("tasks_get", { ...SCOPE, taskName: "a".repeat(200_000) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: token leakage and concurrent refresh races", () => {
  test("error messages never contain bearer tokens or SAS signatures", () => {
    const error = new ApiError(
      "HTTP 401 for GET /runs?token=supersecretvalue&sig=abcdef123456",
      401,
      { message: "unauthorized" }
    );
    expect(error.message).not.toContain("supersecretvalue");
    expect(error.message).not.toContain("abcdef123456");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toBe(
      "Authorization: Bearer [redacted]"
    );
  });

  test("SDK errors do not echo the access token", async () => {
    const token = "very-secret-token-value";
    const { fetch } = recordingFetch(401, { message: "unauthorized" });
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.tasksList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(token);
    }
  });

  test("concurrent OAuth refresh collapses into exactly one provider call", async () => {
    let calls = 0;
    const cache = new TokenCache(async () => {
      calls += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10);
      });
      return "fresh-token";
    });
    const tokens = await Promise.all([cache.get(), cache.get(), cache.get(), cache.get()]);
    expect(calls).toBe(1);
    expect(tokens).toEqual(["fresh-token", "fresh-token", "fresh-token", "fresh-token"]);
    await cache.get();
    expect(calls).toBe(1);
    cache.invalidate();
    await cache.get();
    expect(calls).toBe(2);
  });

  test("a failed refresh is never cached", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "recovered";
    });
    await expect(cache.get()).rejects.toThrow("refresh failed");
    await expect(cache.get()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
  });
});
