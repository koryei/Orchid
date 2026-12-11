import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type MeetingReqCreate,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let index = 0; index < depth; index += 1) {
    node = { nested: node };
  }
  return node;
}

describe("red team: origin and SSRF", () => {
  test("absolute-looking path and query values never leave the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.citrixonline.com/G2M/rest" });
    const fromPath = client.buildUrl("https://evil.example/steal");
    expect(fromPath.origin).toBe("https://api.citrixonline.com");
    expect(fromPath.host).toBe("api.citrixonline.com");
    const fromQuery = client.buildUrl("/groups", { email: "https://evil.example/steal" });
    expect(fromQuery.origin).toBe("https://api.citrixonline.com");
    expect(fromQuery.searchParams.get("email")).toBe("https://evil.example/steal");
  });

  test("origin-override path parameters are refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getMeeting({ meetingId: "//evil.example" as unknown as number })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getOrganizer({ organizerKey: "..\\..\\evil" as unknown as number })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("raw, dot-segment and percent-encoded traversal payloads are all refused", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    const attacks = ["../../admin", "%2e%2e%2fadmin", "..%2f..%2fadmin", "a/b", "..%5c..%5cadmin"];
    for (const attack of attacks) {
      await expect(client.getMeeting({ meetingId: attack as unknown as number })).rejects.toThrow(
        "Unsafe path parameter"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("legitimate path parameters are still encoded and sent", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getMeeting({ meetingId: 42 });
    expect(calls[0]?.url).toContain("/meetings/42");
  });
});

describe("red team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are stripped from outgoing JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse(
      '{"subject":"Weekly sync","__proto__":{"isAdmin":true},"constructor":{"prototype":{"isAdmin":true}},"nested":{"__proto__":{"isAdmin":true}}}'
    );
    await client.createMeeting({ body: hostile as unknown as MeetingReqCreate });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent.nested, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(sent.subject).toBe("Weekly sync");
  });

  test("prototype-polluting MCP tool input is rejected by the strict Zod schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const hostile = JSON.parse('{"body":{"subject":"x","__proto__":{"polluted":true}}}');
    const result = await server.callTool("create_meeting", hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in the access token is refused instead of splitting the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getGroups()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a custom header name or value is refused", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const badName = new OrchidClient({ fetch, headers: { "X-Evil\r\nInjected": "1" }, maxRetries: 0 });
    await expect(badName.getGroups()).rejects.toThrow("Invalid header name");
    const controlChars = new OrchidClient({ fetch, headers: { "X-Evil": "value\u0000tail" }, maxRetries: 0 });
    await expect(controlChars.getGroups()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  test("oversized query values are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/groups", { email: "a".repeat(5000) })).toThrow("Query parameter too long");
  });

  test("deeply nested payloads are refused before serialization", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    const hostile = nested(64) as unknown as MeetingReqCreate;
    await expect(client.createMeeting({ body: hostile })).rejects.toThrow("maximum nesting depth");
    expect(calls).toHaveLength(0);
  });

  test("oversized MCP string input is rejected by the bounded Zod schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("create_meeting", {
      body: {
        subject: "a".repeat(5000),
        starttime: "2015-07-01T22:00:00Z",
        endtime: "2015-07-01T23:00:00Z",
        passwordrequired: false,
        conferencecallinfo: "PSTN",
        timezonekey: "",
        meetingtype: "scheduled",
      },
    });
    expect(result.isError).toBe(true);
  });
});

describe("red team: auth token leakage and refresh races", () => {
  test("the access token is redacted from propagated error messages", async () => {
    const token = "secret-token-value-123456";
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`upstream rejected ${token}`));
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.getGroups().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(token)).toBe(false);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent refreshes collapse into a single in-flight exchange", async () => {
    let exchanges = 0;
    let settle: (value: string) => void = () => undefined;
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return new Promise<string>((resolve) => {
        settle = resolve;
      });
    };
    const client = new OrchidClient({ fetch: mockFetch(() => json([])).fetch });
    const first = client.refreshAccessToken(exchange);
    const second = client.refreshAccessToken(exchange);
    expect(exchanges).toBe(1);
    expect(client.pendingRefreshes).toBe(1);
    settle("fresh-token");
    await expect(first).resolves.toBe("fresh-token");
    await expect(second).resolves.toBe("fresh-token");
    expect(client.pendingRefreshes).toBe(0);
    expect(exchanges).toBe(1);
  });
});
