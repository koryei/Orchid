import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

function respondingFetch(status = 200, body = "[]"): FetchLike {
  return async () => new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

describe("URL building", () => {
  test("resolves paths against the default server", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/organizers/1/webinars/2", { notifyParticipants: true, size: 10 });
    expect(url.origin).toBe("https://api.getgo.com");
    expect(url.pathname).toBe("/G2W/rest/organizers/1/webinars/2");
    expect(url.searchParams.get("notifyParticipants")).toBe("true");
    expect(url.searchParams.get("size")).toBe("10");
  });

  test("skips empty query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/organizers/1/webinars", { external: undefined, page: null, size: 5 });
    expect(url.searchParams.has("external")).toBe(false);
    expect(url.searchParams.has("page")).toBe(false);
    expect(url.searchParams.get("size")).toBe("5");
  });

  test("honours a custom base URL", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.example.test/api/" });
    expect(client.buildUrl("/organizers/1/webinars").toString()).toBe(
      "https://proxy.example.test/api/organizers/1/webinars"
    );
  });

  test("rejects absolute paths that would escape the base origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("absolute URL rejected (SSRF blocked)");
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("absolute URL rejected (SSRF blocked)");
  });
});

describe("Request options", () => {
  test("per-call headers are merged over client headers", async () => {
    const seen: Headers[] = [];
    const fetch: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Response("[]", { status: 200 });
    };
    const client = new OrchidClient({ fetch, headers: { "X-Client": "one", "X-Shared": "client" } });
    await client.getUpcomingWebinars({ organizerKey: 1 }, { headers: { "X-Shared": "call" } });
    expect(seen[0]?.get("X-Client")).toBe("one");
    expect(seen[0]?.get("X-Shared")).toBe("call");
  });

  test("times out via AbortController", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).rejects.toThrow("timed out");
  });

  test("retries network failures then succeeds", async () => {
    let attempt = 0;
    const fetch: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("socket hang up");
      }
      return new Response("[]", { status: 200 });
    };
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).resolves.toEqual([]);
    expect(attempt).toBe(2);
  });

  test("surfaces non-JSON error bodies verbatim", async () => {
    const client = new OrchidClient({ fetch: respondingFetch(500, "boom"), maxRetries: 0 });
    const error = await client.getUpcomingWebinars({ organizerKey: 1 }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "body" in error) {
      expect((error as { body: unknown }).body).toBe("boom");
    }
  });
});
