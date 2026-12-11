import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { bounded, plain, scrubSecrets } from "../src/guard";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function failureFetch(message: string): FetchLike {
  return async () => {
    throw new Error(message);
  };
}

const SECRET = "super-secret-api-key";

describe("red team: SSRF and origin override", () => {
  test("host-override attempts stay on the configured origin", () => {
    const client = createClient();
    for (const attack of [
      "/v2/tier2/acme/company@evil.test",
      "/\\evil.test/v2/tier2/acme/company",
      "//evil.test/v2/tier2/acme/company",
      "/v2/../@evil.test",
      "/https://evil.test/v2/tier2/acme/company",
    ]) {
      const url = client.buildUrl(attack);
      expect(url.origin).toBe("https://live-api.letmc.com");
      expect(url.host).toBe("live-api.letmc.com");
    }
  });

  test("refuses a base URL whose protocol is not HTTP(S)", () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/v2/tier2/acme/company")).toThrow("Unsupported protocol");
  });

  test("keeps every generated request on the configured origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch, baseUrl: "https://live-api.letmc.com" });
    await client.getCompany({ shortName: "acme" });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://live-api.letmc.com");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot-dot, encoded dot-dot and encoded slashes in path parameters", () => {
    const client = createClient();
    for (const attack of ["..", "%2e%2e", "a/../../b", "a%2Fb", "a%5Cb", "..%2f..%2fadmin"]) {
      expect(() => client.getArea({ shortName: "acme", areaID: attack })).toThrow('Unsafe path parameter "areaID"');
    }
  });

  test("rejects traversal in the short name segment", () => {
    const client = createClient();
    expect(() => client.getCompany({ shortName: "../tier3" })).toThrow('Unsafe path parameter "shortName"');
  });

  test("percent-encodes a legitimate but hostile-looking identifier", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    await client.getProperty({ shortName: "acme", propertyID: "p 1?#" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier2/acme/property/properties/p%201%3F%23");
  });
});

describe("red team: prototype pollution", () => {
  test("drops __proto__ from a JSON body instead of polluting the prototype", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    const polluted = JSON.parse('{"Start":"a","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await client.makeViewingBooking(
      {
        shortName: "acme",
        forename: "Ada",
        surname: "Lovelace",
        mobilePhone: "0123456789",
        emailAddress: "ada@example.test",
        propertyIDsToView: ["p1"],
      },
      polluted
    );
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["Start"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("drops __proto__ and constructor keys from query parameters", () => {
    const client = createClient();
    const query = JSON.parse('{"__proto__":{"x":1},"constructor":{"y":2},"count":5}') as Record<string, unknown>;
    const url = client.buildUrl("/v2/tier2/acme/area/areas", query);
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
  });

  test("plain() copies untrusted keys into a prototype-free object", () => {
    const nasty = JSON.parse('{"a":{"__proto__":{"x":1},"b":2}}') as Record<string, unknown>;
    const copy = plain(nasty) as Record<string, Record<string, unknown>>;
    expect(Object.getPrototypeOf(copy)).toBeNull();
    expect(Object.keys(copy.a ?? {})).toEqual(["b"]);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in the API key header", async () => {
    const { fetch } = mockFetch();
    const client = createClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(client.getCompany({ shortName: "acme" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF and invalid names in custom headers", async () => {
    const { fetch } = mockFetch();
    const crlf = createClient({ fetch, headers: { "X-Extra": "a\nb" } });
    await expect(crlf.getCompany({ shortName: "acme" })).rejects.toThrow("Invalid CRLF sequence");
    const badName = createClient({ fetch, headers: { "X Bad": "value" } });
    await expect(badName.getCompany({ shortName: "acme" })).rejects.toThrow("Invalid header name");
  });
});

describe("red team: ReDoS and denial of service", () => {
  test("rejects an oversized MCP string input", async () => {
    const server = createMcpServer(createClient());
    const result = await server.callTool("get_company", { shortName: "a".repeat(5000) });
    expect(result.isError).toBe(true);
  });

  test("rejects a deeply nested MCP input without recursing forever", async () => {
    const server = createMcpServer(createClient());
    const deep = JSON.parse(`${"[".repeat(64)}1${"]".repeat(64)}`) as unknown;
    const result = await server.callTool("get_company", { shortName: "acme", extra: deep });
    expect(result.isError).toBe(true);
  });

  test("bounded() enforces depth, node and string limits", () => {
    expect(bounded({ a: "short" })).toBe(true);
    expect(bounded({ a: "x".repeat(4096) })).toBe(false);
    expect(bounded(JSON.parse(`${"[".repeat(40)}1${"]".repeat(40)}`))).toBe(false);
    expect(bounded(Array.from({ length: 400 }, () => 1))).toBe(false);
  });

  test("rejects an oversized query value", () => {
    const client = createClient();
    expect(() => client.buildUrl("/v2/tier2/acme/area/areas", { filter: "x".repeat(2048) })).toThrow("too long");
  });
});

describe("red team: token leakage", () => {
  test("never puts the API key in an error message", async () => {
    const client = createClient({ fetch: failureFetch(`network failure for ${SECRET}`), apiKey: SECRET, maxRetries: 0 });
    const error = await client.getCompany({ shortName: "acme" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });

  test("never puts the basic authorization in an error message", async () => {
    const client = createClient({
      fetch: failureFetch("socket closed"),
      username: "user",
      password: SECRET,
      maxRetries: 0,
    });
    const error = await client.getCompany({ shortName: "acme" }).catch((err: unknown) => err);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });

  test("scrubs credentials from MCP tool error results", async () => {
    const server = createMcpServer(
      createClient({ fetch: failureFetch(`upstream rejected token ${SECRET}`), apiKey: SECRET, maxRetries: 0 })
    );
    const result = await server.callTool("list_photos", { shortName: "acme", offset: 0, count: 10 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(SECRET);
    expect(result.content[0]?.text ?? "").toContain("[redacted]");
  });

  test("scrubSecrets masks authorization headers", () => {
    expect(scrubSecrets("Authorization: Bearer abc123")).toBe("Authorization: [redacted]");
    expect(scrubSecrets("apikey=abc123")).toBe("apikey=[redacted]");
  });
});

describe("red team: concurrent refresh race", () => {
  test("each concurrent request carries its own abort controller", async () => {
    const signals: AbortSignal[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      if (init?.signal) {
        signals.push(init.signal);
      }
      return new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await Promise.all([
      client.getCompany({ shortName: "acme" }),
      client.getCompany({ shortName: "acme" }),
      client.getCompany({ shortName: "acme" }),
    ]);
    expect(signals).toHaveLength(3);
    expect(new Set(signals).size).toBe(3);
  });

  test("aborting one call does not abort the others", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new Error("aborted"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => resolve(new Response('{"ok":true}', { status: 200 })), 10);
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const first = client.getCompany({ shortName: "acme" }, { signal: controller.signal });
    const second = client.getCompany({ shortName: "acme" });
    controller.abort();
    await expect(first).rejects.toThrow("aborted");
    await expect(second).resolves.toEqual({ ok: true });
  });
});
