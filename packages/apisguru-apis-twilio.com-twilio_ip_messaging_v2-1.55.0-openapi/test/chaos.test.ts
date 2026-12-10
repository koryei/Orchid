import { describe, expect, it } from "bun:test";
import { ApiError, callTool, createClient, createMcpServer } from "../src/index";
import type { IpMessagingClientConfig } from "../src/index";
import {
  createFetchMock,
  delay,
  errorResponse,
  hangingResponder,
  jsonResponse,
  sequence,
  settle,
} from "./helpers";
import type { Recorded, Responder } from "./helpers";

const baseUrl = "https://ip-messaging.example.test";
const accountSid = "AC00000000000000000000000000000001";
const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000001";

function clientWith(responder: Responder, overrides: IpMessagingClientConfig = {}) {
  const mock = createFetchMock(responder);
  const client = createClient({ baseUrl, fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2, ...overrides });
  return { client, calls: mock.calls };
}

function authOf(call: Recorded | undefined): string | null {
  return call?.headers.get("Authorization") ?? null;
}

describe("chaos: retryable HTTP failures", () => {
  it("backs off on 429 Retry-After and then succeeds", async () => {
    const { client, calls } = clientWith(
      sequence(
        errorResponse(429, { message: "rate limited" }, { "Retry-After": "0" }),
        jsonResponse({ sid: serviceSid }),
      ),
    );

    const service = await client.fetchService(serviceSid);

    expect(service.sid).toBe(serviceSid);
    expect(calls).toHaveLength(2);
  });

  it("caps a hostile Retry-After value with maxDelayMs", async () => {
    const { client, calls } = clientWith(
      sequence(
        errorResponse(429, { message: "slow down" }, { "Retry-After": "3600" }),
        jsonResponse({ sid: serviceSid }),
      ),
      { maxDelayMs: 5 },
    );
    const start = performance.now();

    await client.fetchService(serviceSid);

    expect(calls).toHaveLength(2);
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it("accepts an HTTP-date Retry-After header", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { client, calls } = clientWith(
      sequence(
        errorResponse(429, { message: "rate limited" }, { "Retry-After": past }),
        jsonResponse({ sid: serviceSid }),
      ),
    );

    await client.fetchService(serviceSid);

    expect(calls).toHaveLength(2);
  });

  it("surfaces an ApiError once 429 retries are exhausted", async () => {
    const { client, calls } = clientWith(sequence(errorResponse(429, { message: "rate limited" })), {
      maxRetries: 2,
    });

    const error = await settle(client.fetchService(serviceSid));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).message).toBe("rate limited");
    expect(calls).toHaveLength(3);
  });

  it("retries a 502 gateway failure", async () => {
    const { client, calls } = clientWith(
      sequence(errorResponse(502, { message: "bad gateway" }), jsonResponse({ sid: "IS2" })),
    );

    const service = await client.fetchService(serviceSid);

    expect(service.sid).toBe("IS2");
    expect(calls).toHaveLength(2);
  });

  it("retries a 503 outage once before giving up", async () => {
    const { client, calls } = clientWith(sequence(errorResponse(503, { message: "unavailable" })), { maxRetries: 1 });

    const error = await settle(client.listServices());

    expect((error as ApiError).status).toBe(503);
    expect(calls).toHaveLength(2);
  });

  it("retries a 504 timeout from the upstream and then succeeds", async () => {
    const { client, calls } = clientWith(
      sequence(errorResponse(504, { message: "gateway timeout" }), jsonResponse({ services: [] })),
    );

    const page = await client.listServices();

    expect(page.services).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("does not retry a non-retryable 401", async () => {
    const { client, calls } = clientWith(sequence(errorResponse(401, { message: "unauthorized" })));

    const error = await settle(client.listServices());

    expect((error as ApiError).status).toBe(401);
    expect(calls).toHaveLength(1);
  });

  it("retries a network failure and then succeeds", async () => {
    const { client, calls } = clientWith(
      sequence(() => {
        throw new TypeError("network down");
      }, jsonResponse({ sid: serviceSid })),
    );

    const service = await client.fetchService(serviceSid);

    expect(service.sid).toBe(serviceSid);
    expect(calls).toHaveLength(2);
  });

  it("propagates a network failure once retries are exhausted", async () => {
    const { client, calls } = clientWith(
      sequence(() => {
        throw new TypeError("network down");
      }),
      { maxRetries: 1 },
    );

    const error = await settle(client.fetchService(serviceSid));

    expect(error).toBeInstanceOf(TypeError);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: aborts, timeouts and malformed payloads", () => {
  it("aborts a hanging request via AbortController timeout without retrying", async () => {
    const { client, calls } = clientWith(hangingResponder, { timeoutMs: 5, maxRetries: 2 });

    const error = await settle(client.listCredentials());

    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(1);
  });

  it("honours a caller AbortSignal that fires mid-flight", async () => {
    const { client, calls } = clientWith(hangingResponder);
    const controller = new AbortController();
    const pending = client.listServices({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);

    const error = await settle(pending);

    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(1);
  });

  it("rejects immediately when the caller signal is already aborted", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));
    const controller = new AbortController();
    controller.abort();

    const error = await settle(client.listServices({}, { signal: controller.signal }));

    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });

  it("retries malformed JSON on a 2xx response and then succeeds", async () => {
    const { client, calls } = clientWith(
      sequence(new Response("{not json", { status: 200 }), jsonResponse({ sid: serviceSid })),
    );

    const service = await client.fetchService(serviceSid);

    expect(service.sid).toBe(serviceSid);
    expect(calls).toHaveLength(2);
  });

  it("raises ApiError when malformed JSON persists", async () => {
    const { client, calls } = clientWith(sequence(new Response("<html>", { status: 200 })), { maxRetries: 1 });

    const error = await settle(client.fetchService(serviceSid));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Malformed JSON response");
    expect(calls).toHaveLength(2);
  });

  it("keeps a non-JSON error body as text", async () => {
    const { client } = clientWith(sequence(new Response("Bad Request", { status: 400 })));

    const error = await settle(client.fetchService(serviceSid));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toBe("Bad Request");
  });

  it("returns undefined for an empty 204 response", async () => {
    const { client } = clientWith(sequence(new Response(null, { status: 204 })));

    expect(await client.deleteService(serviceSid)).toBeUndefined();
  });

  it("returns undefined for an empty 200 body", async () => {
    const { client } = clientWith(sequence(new Response(null, { status: 200 })));

    expect(await client.fetchService(serviceSid)).toBeUndefined();
  });

  it("rejects an unsupported base URL protocol before any request", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}), { baseUrl: "ftp://ip-messaging.example.test" });

    const error = await settle(client.listServices());

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });

  it("skips null and undefined query values while keeping the rest", async () => {
    const { client, calls } = clientWith(sequence(jsonResponse({})));

    await client.listMessages(serviceSid, channelSid, {
      Order: "desc",
      PageSize: undefined,
      Page: null as unknown as number,
      PageToken: "tok",
    });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Order")).toBe("desc");
    expect(url.searchParams.get("PageToken")).toBe("tok");
    expect(url.searchParams.has("PageSize")).toBe(false);
    expect(url.searchParams.has("Page")).toBe(false);
  });
});

describe("chaos: request construction guards", () => {
  it("rejects a request whose path parameter is missing", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.request({ method: "GET", path: "/v2/Services/{Sid}", operationId: "FetchService" }));

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Missing required path parameter: Sid");
    expect(calls).toHaveLength(0);
  });

  it("rejects path traversal inside a path parameter", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.fetchService("../../Credentials"));

    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("rejects CRLF sequences in per-call header values", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(client.listServices({}, { headers: { "X-Twilio-Webhook-Enabled": "true\r\nX-Evil: 1" } }));

    expect((error as Error).message).toContain("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: single-flight token refresh", () => {
  it("refreshes the token once for concurrent requests", async () => {
    let tokenCalls = 0;
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: async () => {
        tokenCalls += 1;
        await delay(5);
        return `tok-${tokenCalls}`;
      },
    });

    await Promise.all(Array.from({ length: 8 }, () => client.listServices()));

    expect(tokenCalls).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(authOf(call)).toBe(`Basic ${btoa(`${accountSid}:tok-1`)}`);
    }
  });

  it("recovers and refreshes again after a failed refresh", async () => {
    let attempts = 0;
    const { client } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "tok-2";
      },
    });

    const first = await settle(client.listServices());
    const second = await client.listServices();

    expect(first).toBeInstanceOf(Error);
    expect(second.services).toEqual([]);
    expect(attempts).toBe(2);
  });

  it("omits the Authorization header when the token provider returns an empty string", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: () => "",
    });

    await client.listServices();

    expect(authOf(calls[0])).toBeNull();
  });

  it("supports a synchronous string token without calling any provider", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ services: [] }), {
      accountSid,
      authToken: "static-token",
    });

    await client.listServices();

    expect(authOf(calls[0])).toBe(`Basic ${btoa(`${accountSid}:static-token`)}`);
  });
});

describe("chaos: stateful mock HTTP server", () => {
  function statefulServer(): {
    responder: Responder;
    state: Map<string, { sid: string; friendly_name: string }>;
  } {
    const state = new Map<string, { sid: string; friendly_name: string }>();
    let counter = 0;
    const responder: Responder = (req) => {
      const url = new URL(req.url);
      const parts = url.pathname.split("/").filter(Boolean);
      const sid = parts[2];
      if (parts[0] === "v2" && parts[1] === "Services" && parts.length === 2) {
        if (req.method === "POST") {
          counter += 1;
          const created = {
            sid: `IS${counter}`,
            friendly_name: new URLSearchParams(req.body ?? "").get("FriendlyName") ?? "",
          };
          state.set(created.sid, created);
          return jsonResponse(created, { status: 201 });
        }
        const all = [...state.values()];
        return jsonResponse({ services: all, meta: { page: 0, page_size: all.length } });
      }
      if (parts[0] === "v2" && parts[1] === "Services" && sid) {
        const existing = state.get(sid);
        if (!existing) {
          return errorResponse(404, { code: 20404, message: "The requested resource was not found" });
        }
        if (req.method === "DELETE") {
          state.delete(sid);
          return new Response(null, { status: 204 });
        }
        return jsonResponse(existing);
      }
      return errorResponse(400, { message: "unroutable mock request" });
    };
    return { responder, state };
  }

  it("round-trips create, fetch, delete and then 404", async () => {
    const server = statefulServer();
    const { client } = clientWith(server.responder);

    const created = await client.createService({ FriendlyName: "chat" });
    const fetched = await client.fetchService(created.sid ?? "");
    expect(fetched.friendly_name).toBe("chat");

    await client.deleteService(created.sid ?? "");
    const error = await settle(client.fetchService(created.sid ?? ""));

    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).message).toBe("The requested resource was not found");
    expect(server.state.size).toBe(0);
  });

  it("drains a paginated list until the cursor is exhausted", async () => {
    const pages = [[{ sid: "IS1" }, { sid: "IS2" }], [{ sid: "IS3" }]];
    let index = 0;
    const { client, calls } = clientWith(() => {
      const page = pages[index] ?? [];
      index += 1;
      return jsonResponse({ services: page, meta: { next_page_url: index < pages.length ? "cursor" : null } });
    });

    const collected: string[] = [];
    let page = await client.listServices({ PageSize: 2 });
    collected.push(...(page.services ?? []).map((s) => s.sid ?? ""));
    while (page.meta?.next_page_url) {
      page = await client.listServices({ PageSize: 2, PageToken: page.meta.next_page_url });
      collected.push(...(page.services ?? []).map((s) => s.sid ?? ""));
    }

    expect(collected).toEqual(["IS1", "IS2", "IS3"]);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  it("rides out a 429 inside a tool handler", async () => {
    const { client, calls } = clientWith(
      sequence(
        errorResponse(429, { message: "rate limited" }, { "Retry-After": "0" }),
        jsonResponse({ messages: [] }),
      ),
    );
    const server = createMcpServer(client);

    const result = await server.callTool("list_message", { ServiceSid: serviceSid, ChannelSid: channelSid });

    expect(result).toEqual({ messages: [] });
    expect(calls).toHaveLength(2);
  });

  it("rejects wrong argument types without a network call", async () => {
    const { client, calls } = clientWith(() => jsonResponse({}));

    const error = await settle(callTool(client, "list_service", { PageSize: "ten" }));

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("strips the path parameter out of an update form body", async () => {
    const { client, calls } = clientWith(() => jsonResponse({ sid: serviceSid }));

    await callTool(client, "update_service", { Sid: serviceSid, FriendlyName: "renamed" });

    expect(calls[0]?.method).toBe("POST");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("renamed");
    expect(body.has("Sid")).toBe(false);
  });

  it("forwards the webhook header from a delete tool", async () => {
    const { client, calls } = clientWith(() => new Response(null, { status: 204 }));

    const result = await callTool(client, "delete_channel", {
      ServiceSid: serviceSid,
      Sid: channelSid,
      "X-Twilio-Webhook-Enabled": "true",
    });

    expect(result).toBeUndefined();
    expect(calls[0]?.headers.get("X-Twilio-Webhook-Enabled")).toBe("true");
  });
});
