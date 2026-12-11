import { describe, expect, it } from "bun:test";
import {
  ApiError,
  AppHubClient,
  assertSafeHeaderValue,
  assertSafeJson,
  callTool,
  createClient,
  parseBaseUrl,
  redactSecrets,
} from "../src/index";
import type { Application, ListApplicationsParams, ListLocationsParams } from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function nested(depth: number): unknown {
  return JSON.parse(`${"[".repeat(depth)}1${"]".repeat(depth)}`);
}

const BASE = "https://apphub.example.test";

describe("redteam: SSRF and origin override", () => {
  it("refuses a base URL that hides the real host behind userinfo", () => {
    expect(() => parseBaseUrl("https://apphub.googleapis.com@evil.example")).toThrow(
      "Base URL must not contain credentials",
    );
    expect(() => createClient({ baseUrl: "https://apphub.googleapis.com@evil.example" })).toThrow();
  });

  it("refuses a base URL carrying a path, query or fragment", () => {
    expect(() => parseBaseUrl("https://evil.example/apphub.googleapis.com")).toThrow(
      "Base URL must not contain a path",
    );
    expect(() => parseBaseUrl("https://apphub.example.test?next=https://evil.example")).toThrow();
    expect(() => parseBaseUrl("https://apphub.example.test#@evil.example")).toThrow();
  });

  it("keeps the request origin pinned to the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    await client.listApplications({ parent: "projects/p/locations/global" });

    const sent = new URL(calls[0]?.url ?? "");
    expect(sent.origin).toBe("https://apphub.example.test");
    expect(sent.host).toBe("apphub.example.test");
    expect(calls[0]?.url).not.toContain("@evil");
  });
});

describe("redteam: path traversal", () => {
  const hostile = [
    "projects/p/../../../etc/passwd",
    "projects/p/%2e%2e/%2e%2e/etc/passwd",
    "projects/p/%252e%252e/%252e%252e/etc/passwd",
    "projects/p/..%2f..%2fetc",
    "projects\\..\\..\\etc",
  ];

  for (const name of hostile) {
    it(`rejects traversal payload ${name}`, async () => {
      const { fetch, calls } = mockFetch(() => jsonResponse({}));
      const client = createClient({ baseUrl: BASE, fetch });

      const error = await client
        .listLocations({ name })
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("Unsafe path segment");
      expect(calls).toHaveLength(0);
    });
  }

  it("rejects an empty or gigantic path parameter", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const empty = await client.listLocations({ name: "" }).catch((err: unknown) => err);
    expect((empty as Error).message).toBe("Empty path parameter");

    const huge = await client
      .listLocations({ name: `projects/${"a".repeat(4000)}` })
      .catch((err: unknown) => err);
    expect((huge as Error).message).toContain("maximum length");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  it("rejects __proto__ in query objects", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });
    const params = JSON.parse(
      '{"parent":"projects/p/locations/global","__proto__":{"polluted":true}}',
    ) as unknown as ListApplicationsParams;

    const error = await client.listApplications(params).catch((err: unknown) => err);

    expect((error as Error).message).toBe("Forbidden query parameter: __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects constructor.prototype in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });
    const body = JSON.parse(
      '{"constructor":{"prototype":{"polluted":true}}}',
    ) as unknown as Application;

    const error = await client
      .createApplication({ parent: "projects/p/locations/global" }, body)
      .catch((err: unknown) => err);

    expect((error as Error).message).toBe("Forbidden JSON key: constructor");
    expect(calls).toHaveLength(0);
  });

  it("rejects __proto__ in MCP tool arguments", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });
    const args = JSON.parse('{"parent":"projects/p","__proto__":{"polluted":true}}');

    const error = await callTool(client, "list_applications", args).catch((err: unknown) => err);

    expect((error as Error).message).toBe("Forbidden JSON key: __proto__");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  it("rejects CRLF in header values and names", async () => {
    const crlfClient = createClient({ baseUrl: BASE, headers: { "X-Trace": "value\r\nX-Evil: 1" } });
    const crlfError = await crlfClient
      .listLocations({ name: "projects/p" })
      .catch((err: unknown) => err);
    expect((crlfError as Error).message).toContain("CRLF");

    const nameClient = createClient({ baseUrl: BASE, headers: { "X-Trace\r\nX-Evil": "1" } });
    const nameError = await nameClient
      .listLocations({ name: "projects/p" })
      .catch((err: unknown) => err);
    expect((nameError as Error).message).toBe("Invalid header name");
  });

  it("rejects CRLF in the auth token and in query parameters", async () => {
    const tokenClient = createClient({ baseUrl: BASE, token: "ya29.token\r\nX-Evil: 1" });
    const tokenError = await tokenClient
      .listLocations({ name: "projects/p" })
      .catch((err: unknown) => err);
    expect((tokenError as Error).message).toContain("CRLF");

    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const queryClient = createClient({ baseUrl: BASE, fetch });
    const params = { name: "projects/p", filter: "state=ACTIVE\r\nX-Evil: 1" } as ListLocationsParams;
    const queryError = await queryClient.listLocations(params).catch((err: unknown) => err);
    expect((queryError as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });

  it("strips control characters from header values", () => {
    expect(() => assertSafeHeaderValue("value\u0000more")).toThrow("control character");
    expect(assertSafeHeaderValue("Bearer abc.def")).toBe("Bearer abc.def");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  it("rejects deeply nested JSON before it is serialised", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });
    const body = nested(40) as unknown as Application;

    const error = await client
      .createApplication({ parent: "projects/p/locations/global" }, body)
      .catch((err: unknown) => err);

    expect((error as Error).message).toContain("maximum depth");
    expect(calls).toHaveLength(0);
  });

  it("rejects depth bombs and oversized strings in MCP arguments", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const deepArgs = JSON.parse(`{"parent":"projects/p","extra":${JSON.stringify(nested(40))}}`);
    const deepError = await callTool(client, "list_applications", deepArgs).catch((err: unknown) => err);
    expect((deepError as Error).message).toContain("maximum depth");

    const hugeArgs = { parent: "projects/p", filter: "a".repeat(100_000) };
    const hugeError = await callTool(client, "list_applications", hugeArgs).catch((err: unknown) => err);
    expect((hugeError as Error).message).toContain("oversized string");
    expect(calls).toHaveLength(0);
  });

  it("bounds schema fields so a huge token cannot be validated slowly", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });
    const started = Date.now();

    const error = await callTool(client, "list_applications", {
      parent: "projects/p",
      pageToken: "a".repeat(200_000),
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(calls).toHaveLength(0);
  });

  it("limits node counts for wide payloads", () => {
    const wide = JSON.parse(`[${new Array(30_000).fill("1").join(",")}]`);
    expect(() => assertSafeJson(wide)).toThrow("maximum node count");
  });
});

describe("redteam: token leakage and refresh races", () => {
  it("redacts the token from API error messages", async () => {
    const token = "ya29.super-secret-token";
    const { fetch } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 401, message: `Invalid credentials: ${token}` } }), {
        status: 401,
      }),
    );
    const client = createClient({ baseUrl: BASE, token, fetch });

    const error = await client
      .getIamPolicy({ resource: "projects/p/locations/global/applications/a1" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    const message = (error as ApiError).message;
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
    expect(String(error)).not.toContain(token);
  });

  it("redacts the api key and token from transport failures", async () => {
    const token = "ya29.transport-secret";
    const failing = (async () => {
      throw new Error(`socket hang up while sending Bearer ${token}`);
    }) as unknown as typeof globalThis.fetch;
    const client = createClient({ baseUrl: BASE, token, fetch: failing, maxRetries: 0 });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain(token);
    expect((error as Error).message).toContain("[REDACTED]");
  });

  it("keeps concurrent refreshes isolated with no token reuse", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    let issued = 0;
    const client = new AppHubClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        issued += 1;
        const current = issued;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `token-${current}`;
      },
    });

    await Promise.all(
      Array.from({ length: 5 }, () => client.listLocations({ name: "projects/p" })),
    );

    const tokens = calls.map((call) => call.headers.get("Authorization"));
    expect(new Set(tokens).size).toBe(5);
    for (const token of tokens) {
      expect(token).toMatch(/^Bearer token-\d$/);
    }
  });

  it("redactSecrets keeps short values and replaces long ones", () => {
    expect(redactSecrets("abc secret-value xyz", ["secret-value"])).toBe("abc [REDACTED] xyz");
    expect(redactSecrets("nothing here", [undefined, ""])).toBe("nothing here");
  });
});
