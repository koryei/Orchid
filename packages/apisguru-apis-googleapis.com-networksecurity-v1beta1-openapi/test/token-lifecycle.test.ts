import { describe, expect, test } from "bun:test";
import { NetworkSecurityClient, parseRetryAfter, type AuthProvider } from "../src/client";

const PARENT = "projects/p/locations/global";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("chaos: retry-after parsing", () => {
  test("parses delta-seconds and HTTP-dates and rejects junk", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2_000);
    expect(parseRetryAfter(" 0 ", now)).toBe(0);
    expect(parseRetryAfter("1.5", now)).toBe(1_500);
    expect(parseRetryAfter("-5", now)).toBe(0);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3_000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:03 GMT", now)).toBe(0);
    expect(parseRetryAfter("not-a-date", now)).toBe(0);
    expect(parseRetryAfter(null, now)).toBe(0);
  });
});

describe("chaos: token lifecycle", () => {
  test("a late 401 for a superseded credential does not trigger another refresh", async () => {
    const pending: { resolve?: (value: Response) => void } = {};
    let valid = false;
    const invalidated: string[] = [];
    const auth: AuthProvider = {
      getToken: async () => (valid ? "fresh" : "stale"),
      invalidate: (token: string) => {
        invalidated.push(token);
        valid = true;
      },
    };
    let call = 0;
    const client = new NetworkSecurityClient({
      baseUrl: "http://127.0.0.1:1",
      auth,
      maxRetries: 0,
      fetch: (_input, init) => {
        call += 1;
        const header = new Headers(init?.headers).get("Authorization");
        if (call === 1) {
          return new Promise<Response>((resolve) => {
            pending.resolve = resolve;
          });
        }
        return Promise.resolve(header === "Bearer fresh" ? jsonResponse({ urlLists: [] }) : jsonResponse({}, 401));
      },
    });

    const slow = client.listUrlLists(PARENT);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const fast = await client.listUrlLists(PARENT);
    expect(fast).toEqual({ urlLists: [] });
    expect(invalidated).toEqual(["stale"]);

    pending.resolve?.(jsonResponse({ error: "expired" }, 401));
    await expect(slow).resolves.toEqual({ urlLists: [] });
    expect(invalidated).toEqual(["stale"]);
  });

  test("does not share one in-flight refresh between separate clients", async () => {
    let issued = 0;
    const auth: AuthProvider = {
      getToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    };
    const fetchImpl = async () => jsonResponse({ urlLists: [] });
    const first = new NetworkSecurityClient({ baseUrl: "http://127.0.0.1:1", auth, fetch: fetchImpl });
    const second = new NetworkSecurityClient({ baseUrl: "http://127.0.0.1:1", auth, fetch: fetchImpl });
    await Promise.all([first.listUrlLists(PARENT), second.listUrlLists(PARENT)]);
    expect(issued).toBe(2);
  });

  test("never sends a credential that contains line breaks", async () => {
    const sent: string[] = [];
    const client = new NetworkSecurityClient({
      baseUrl: "http://127.0.0.1:1",
      auth: { getToken: async () => "abc\r\nX-Evil: 1" },
      maxRetries: 0,
      fetch: async (_input, init) => {
        sent.push(new Headers(init?.headers).get("Authorization") ?? "");
        return jsonResponse({});
      },
    });
    await expect(client.listUrlLists(PARENT)).rejects.toThrow("Invalid CRLF sequence");
    expect(sent).toHaveLength(0);
  });
});
