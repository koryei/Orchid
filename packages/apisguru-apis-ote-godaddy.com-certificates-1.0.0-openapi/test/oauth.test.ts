/**
 * OAuth refresh race and stateful lifecycle chaos suite.
 *
 * Proves single-flight token refresh under concurrency, credential isolation
 * between clients, replay after an expired token, and stateful poll/retry
 * transitions of the certificate lifecycle.
 */
import { describe, expect, test } from "bun:test";
import { CertificatesClient, type Certificate, type FetchLike } from "../src/client";
import { createOAuthFetch } from "../src/auth";
import { createMcpTools } from "../src/mcp";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const issued: Certificate = {
  certificateId: "cert-1",
  status: "ISSUED",
  contact: { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" },
  period: 1,
  createdAt: "2024-01-01T00:00:00Z",
  productType: "DV_SSL",
};

/** Render any thrown value as `name message` without assuming an Error subclass. */
function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name} ${error.message}` : String(error);
}

describe("OAuth refresh races", () => {
  test("concurrent callers share a single refresh call", async () => {
    let refreshes = 0;
    const oauth = createOAuthFetch(async () => json(issued), {
      refreshToken: async () => {
        refreshes += 1;
        await sleep(20);
        return "token-1";
      },
    });
    const results = await Promise.all([
      oauth("https://api.example.test/v1/certificates/cert-1"),
      oauth("https://api.example.test/v1/certificates/cert-2"),
      oauth("https://api.example.test/v1/certificates/cert-3"),
    ]);
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(3);
  });

  test("a fresh token is cached across sequential calls", async () => {
    let refreshes = 0;
    const oauth = createOAuthFetch(async () => json(issued), {
      refreshToken: async () => {
        refreshes += 1;
        return "token-1";
      },
    });
    await oauth("https://api.example.test/a");
    await oauth("https://api.example.test/b");
    expect(refreshes).toBe(1);
    expect(oauth.currentToken()).toBe("token-1");
  });

  test("racing replays after invalidation still refresh once", async () => {
    let refreshes = 0;
    const oauth = createOAuthFetch(
      async (_input, init) => {
        const auth = new Headers(init?.headers).get("Authorization") ?? "";
        return auth === "sso-key good" ? json(issued) : json({ code: "UNAUTHORIZED" }, 401);
      },
      {
        refreshToken: async () => {
          refreshes += 1;
          await sleep(10);
          return "good";
        },
      }
    );
    await oauth("https://api.example.test/a");
    oauth.invalidate();
    const results = await Promise.all([
      oauth("https://api.example.test/b"),
      oauth("https://api.example.test/c"),
      oauth("https://api.example.test/d"),
    ]);
    expect(results.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBe(2);
  });

  test("a failed refresh rejects every waiting caller", async () => {
    let attempts = 0;
    const oauth = createOAuthFetch(async () => json(issued), {
      refreshToken: async () => {
        attempts += 1;
        await sleep(5);
        throw new Error("refresh failed");
      },
    });
    const results = await Promise.allSettled([
      oauth("https://api.example.test/a"),
      oauth("https://api.example.test/b"),
    ]);
    expect(attempts).toBe(1);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("separate clients never share a credential", async () => {
    const makeOauth = (token: string) =>
      createOAuthFetch(async () => json(issued), { refreshToken: async () => token });
    const a = makeOauth("token-a");
    const b = makeOauth("token-b");
    await a("https://api.example.test/a");
    await b("https://api.example.test/b");
    expect(a.currentToken()).toBe("token-a");
    expect(b.currentToken()).toBe("token-b");
  });

  test("invalidate forces the next request to refresh", async () => {
    let refreshes = 0;
    const oauth = createOAuthFetch(async () => json(issued), {
      refreshToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await oauth("https://api.example.test/a");
    oauth.invalidate();
    await oauth("https://api.example.test/b");
    expect(refreshes).toBe(2);
    expect(oauth.currentToken()).toBe("token-2");
  });

  test("honours a custom header name and prefix", async () => {
    const seen: string[] = [];
    const oauth = createOAuthFetch(
      async (_input, init) => {
        seen.push(new Headers(init?.headers).get("X-Api-Token") ?? "");
        return json(issued);
      },
      { headerName: "X-Api-Token", headerPrefix: "Bearer ", refreshToken: async () => "abc" }
    );
    await oauth("https://api.example.test/a");
    expect(seen).toEqual(["Bearer abc"]);
  });

  test("replays once after a 401 and then succeeds", async () => {
    let calls = 0;
    let refreshes = 0;
    const oauth = createOAuthFetch(
      async (_input, init) => {
        calls += 1;
        const auth = new Headers(init?.headers).get("Authorization") ?? "";
        return auth === "sso-key live" ? json(issued) : json({ code: "UNAUTHORIZED" }, 401);
      },
      {
        refreshToken: async () => {
          refreshes += 1;
          return refreshes === 1 ? "stale" : "live";
        },
      }
    );
    const response = await oauth("https://api.example.test/a");
    expect(response.status).toBe(200);
    expect(calls).toBe(2);
  });

  test("works through the SDK client end to end", async () => {
    let refreshes = 0;
    const oauth = createOAuthFetch(
      async (_input, init) => {
        const auth = new Headers(init?.headers).get("Authorization") ?? "";
        return auth === "sso-key live" ? json(issued) : json({ code: "UNAUTHORIZED" }, 401);
      },
      {
        refreshToken: async () => {
          refreshes += 1;
          return "live";
        },
      }
    );
    const client = new CertificatesClient({ fetch: oauth as FetchLike, maxRetries: 0 });
    const certificate = await client.certificateGet("cert-1");
    expect(certificate.certificateId).toBe("cert-1");
    expect(refreshes).toBe(1);
  });
});

describe("stateful lifecycle chaos", () => {
  test("polling transitions PENDING_ISSUANCE to ISSUED", async () => {
    let polls = 0;
    const fetchImpl: FetchLike = async () => {
      polls += 1;
      return json({ ...issued, status: polls < 3 ? "PENDING_ISSUANCE" : "ISSUED" });
    };
    const client = new CertificatesClient({ fetch: fetchImpl });
    const statuses: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const certificate = await client.certificateGet("cert-1");
      statuses.push(certificate.status);
    }
    expect(statuses).toEqual(["PENDING_ISSUANCE", "PENDING_ISSUANCE", "ISSUED"]);
    expect(polls).toBe(3);
  });

  test("a 503 on the first poll is retried and the request still succeeds", async () => {
    let polls = 0;
    const fetchImpl: FetchLike = async () => {
      polls += 1;
      if (polls === 1) return json({ code: "UNAVAILABLE" }, 503);
      return json({ ...issued, status: "ISSUED" });
    };
    const client = new CertificatesClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    const certificate = await client.certificateGet("cert-1");
    expect(certificate.status).toBe("ISSUED");
    expect(polls).toBe(2);
  });

  test("concurrent writes to the same certificate serialize without loss", async () => {
    let stored = "https://hook.test/a";
    const fetchImpl: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      if (init?.method === "PUT") {
        stored = url.searchParams.get("callbackUrl") ?? stored;
        return new Response(null, { status: 204 });
      }
      return json({ callbackUrl: stored });
    };
    const client = new CertificatesClient({ fetch: fetchImpl });
    await Promise.all([
      client.certificateCallbackReplace("cert-1", "https://hook.test/b"),
      client.certificateCallbackReplace("cert-1", "https://hook.test/c"),
    ]);
    const callback = await client.certificateCallbackGet("cert-1");
    expect(["https://hook.test/b", "https://hook.test/c"]).toContain(callback.callbackUrl);
  });
});

describe("MCP chaos dispatch", () => {
  test("a 503 outage is reported as a tool error, not a crash", async () => {
    const tools = createMcpTools(
      new CertificatesClient({
        fetch: async () => json({ code: "UNAVAILABLE", message: "down" }, 503),
        maxRetries: 1,
        baseDelayMs: 1,
      })
    );
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("503");
  });

  test("malformed upstream JSON becomes a tool error", async () => {
    const tools = createMcpTools(
      new CertificatesClient({ fetch: async () => new Response("{oops", { status: 200 }), maxRetries: 0 })
    );
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("a timed out MCP dispatch reports a tool error", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const tools = createMcpTools(new CertificatesClient({ fetch: hangingFetch, timeoutMs: 25, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "certificate_get");
    if (!tool) {
      throw new Error("certificate_get tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.toLowerCase()).toContain("abort");
  });

  test("an empty 204 upstream result becomes a null text payload", async () => {
    const tools = createMcpTools(
      new CertificatesClient({ fetch: async () => new Response(null, { status: 204 }), maxRetries: 0 })
    );
    const tool = tools.find((entry) => entry.name === "certificate_cancel");
    if (!tool) {
      throw new Error("certificate_cancel tool missing");
    }
    const result = await tool.handler({ certificateId: "cert-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("error formatting", () => {
  test("describeError never assumes an Error subclass", () => {
    expect(describeError(new DOMException("aborted", "AbortError"))).toContain("AbortError");
    expect(describeError("plain string")).toBe("plain string");
  });
});
