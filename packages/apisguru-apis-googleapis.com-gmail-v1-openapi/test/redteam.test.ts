import { describe, expect, it } from "bun:test";
import {
  MCP_TOOLS,
  OrchidClient,
  SecurityError,
  assertSafePayload,
  createMcpServer,
  redactSecrets,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(responder: (recorded: Recorded, attempt: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input.toString() : String(input);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) throw new Error(`tool not found: ${name}`);
  return found;
}

describe("red-team: SSRF and origin override", () => {
  it("refuses absolute, protocol-relative and userinfo host overrides", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const hostile of [
      "https://evil.example.com/gmail/v1/users/me/profile",
      "//evil.example.com/gmail/v1/users/me/profile",
      "https://user:pass@evil.example.com/gmail/v1/users/me/profile",
      "http://169.254.169.254/latest/meta-data/",
    ]) {
      const url = client.buildUrl(hostile);
      expect(url.hostname).toBe("gmail.googleapis.com");
      expect(url.origin).toBe("https://gmail.googleapis.com");
    }
    expect(calls).toHaveLength(0);
  });

  it("rejects a non-HTTP base URL at construction time", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(SecurityError);
    expect(() => new OrchidClient({ baseUrl: "javascript://gmail.googleapis.com/%0aalert(1)" })).toThrow(SecurityError);
  });
});

describe("red-team: path traversal", () => {
  it("blocks dot-segments, encoded separators and encoded dots in path parameters", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const payloads = [
      "../../../settings/sendAs",
      "..%2f..%2fadmin",
      "%2e%2e%2fprofile",
      "..%5c..%5cwindows",
      "a/b",
      "safe\u0000segment",
    ];
    for (const payload of payloads) {
      expect(() => client.messagesGet("me", payload)).toThrow(SecurityError);
    }
    expect(calls).toHaveLength(0);
  });

  it("keeps a legitimate opaque id encoded inside the expected path prefix", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.messagesGet("me", "18c0a1b2d3+e4=");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe("/gmail/v1/users/me/messages/18c0a1b2d3%2Be4%3D");
  });
});

describe("red-team: prototype pollution", () => {
  it("rejects __proto__, constructor and prototype keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });

    await expect(client.labelsCreate("me", JSON.parse('{"__proto__":{"polluted":true}}') as never)).rejects.toBeInstanceOf(
      SecurityError
    );
    await expect(
      client.labelsCreate("me", JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as never)
    ).rejects.toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  it("rejects polluting keys through MCP tool input and drops them from query strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ messages: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse('{"userId":"me","__proto__":{"polluted":true}}');
    const result = await server.callTool("gmail_users_messages_list", polluted);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const client = new OrchidClient({ fetch });
    const url = client.buildUrl("/gmail/v1/users/me/messages", JSON.parse('{"__proto__":"x","maxResults":3}'));
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("__proto__")).toBeNull();
  });

  it("accepts benign payloads while enforcing depth and node budgets", () => {
    expect(() => assertSafePayload({ a: [{ b: "c" }], n: 1 })).not.toThrow();

    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) deep = { child: deep };
    expect(() => assertSafePayload(deep)).toThrow(SecurityError);

    const wide: number[] = new Array(20_001).fill(1);
    expect(() => assertSafePayload(wide)).toThrow(SecurityError);
  });
});

describe("red-team: CRLF and header injection", () => {
  it("blocks CRLF, NUL and other control characters in custom and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    for (const hostile of ["a\r\nX-Injected: 1", "a\nX-Injected: 1", "a\u0000b", "a\u007fb"]) {
      const headerClient = new OrchidClient({ fetch, headers: { "X-Test": hostile } });
      await expect(headerClient.usersGetProfile("me")).rejects.toBeInstanceOf(SecurityError);

      const tokenClient = new OrchidClient({ fetch, accessToken: hostile });
      await expect(tokenClient.usersGetProfile("me")).rejects.toBeInstanceOf(SecurityError);
    }
    expect(calls).toHaveLength(0);
  });

  it("encodes query values and refuses CRLF in query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ messages: [] }));
    const client = new OrchidClient({ fetch });
    await client.messagesList("me", { q: "ok" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("ok");

    const spaced = client.buildUrl("/gmail/v1/users/me/messages", { q: "x y" });
    expect(spaced.searchParams.get("q")).toBe("x y");

    expect(() => client.buildUrl("/gmail/v1/users/me/messages", { q: "x\r\nHost: evil" })).toThrow(SecurityError);
  });
});

describe("red-team: ReDoS and oversized payloads in MCP schemas", () => {
  it("rejects oversized strings and arrays quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const started = Date.now();

    const longQuery = await server.callTool("gmail_users_messages_list", { userId: "me", q: "a".repeat(5_000) });
    expect(longQuery.isError).toBe(true);

    const hugeArray = await server.callTool("gmail_users_messages_list", {
      userId: "me",
      labelIds: new Array(500).fill("INBOX"),
    });
    expect(hugeArray.isError).toBe(true);

    const longParam = await server.callTool("gmail_users_messages_get", { userId: "m".repeat(1_000), id: "x" });
    expect(longParam.isError).toBe(true);

    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("stays linear on adversarial near-miss path input", () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const started = Date.now();
    const adversarial = `${"a/".repeat(150)}${"a.".repeat(150)}`;
    expect(() => client.messagesGet("me", adversarial)).toThrow(SecurityError);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("red-team: auth token leakage and refresh races", () => {
  it("redacts bearer tokens and token query parameters from tool output and errors", async () => {
    const leaked = "ya29.SECRET-TOKEN-VALUE";
    const errorServer = createMcpServer(
      new OrchidClient({
        fetch: async () => json({ error: `bad token ${leaked} Authorization: Bearer ${leaked}` }, 401),
        maxRetries: 0,
      })
    );
    const errorResult = await errorServer.callTool("gmail_users_getProfile", { userId: "me" });
    expect(errorResult.isError).toBe(true);
    expect(errorResult.content[0]?.text.includes("SECRET-TOKEN-VALUE")).toBe(false);

    const okServer = createMcpServer(new OrchidClient({ fetch: async () => json({ echo: `Bearer ${leaked}` }) }));
    const okResult = await okServer.callTool("gmail_users_getProfile", { userId: "me" });
    expect(okResult.content[0]?.text.includes("SECRET-TOKEN-VALUE")).toBe(false);
    expect(okResult.content[0]?.text.includes("[REDACTED]")).toBe(true);

    expect(redactSecrets(`access_token=${leaked}&x=1`).includes("SECRET-TOKEN-VALUE")).toBe(false);
  });

  it("single-flights concurrent OAuth refreshes so a rotating token is fetched once", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `rotated-${issued}`;
      },
    });

    await Promise.all([
      client.usersGetProfile("me"),
      client.labelsList("me"),
      client.threadsList("me"),
      client.settingsGetImap("me"),
      client.messagesList("me"),
      client.draftsList("me"),
    ]);

    expect(issued).toBe(1);
    expect(calls).toHaveLength(6);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer rotated-1");
    }
  });

  it("keeps the strict schema closed so unknown credential-smuggling fields are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gmail_users_getProfile", {
      userId: "me",
      access_token: "smuggled",
      Authorization: "Bearer smuggled",
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(tool("gmail_users_getProfile").inputSchema.safeParse({ userId: "me" }).success).toBe(true);
  });
});
