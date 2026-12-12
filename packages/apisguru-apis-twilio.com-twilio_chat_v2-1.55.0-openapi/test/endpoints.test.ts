import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TwilioChatClient, type FetchLike } from "../src/client";

interface Sent {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function recorder(): { fetch: FetchLike; sent: Sent[] } {
  const sent: Sent[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    sent.push({
      url: new URL(String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, sent };
}

function keysOf(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

type Callable = Record<string, (...args: unknown[]) => Promise<unknown>>;

describe("generated methods", () => {
  test("every operation addresses its OpenAPI path template", async () => {
    const { fetch, sent } = recorder();
    const client = new TwilioChatClient({ fetch, maxRetries: 0 }) as unknown as Callable;
    for (const entry of SDK_ENDPOINTS) {
      const name = entry.operationId.charAt(0).toLowerCase() + entry.operationId.slice(1);
      await client[name]?.(...keysOf(entry.path).map(() => "value"));
      const last = sent[sent.length - 1];
      expect(last?.method).toBe(entry.method);
      expect(last?.url.pathname).toBe(entry.path.replace(/\{([^}]+)\}/g, "value"));
    }
    expect(sent).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("update_service sends every scalar form field", async () => {
    const { fetch, sent } = recorder();
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    await client.updateService("IS1", { FriendlyName: "Acme", TypingIndicatorTimeout: 5, ReadStatusEnabled: true });
    const body = new URLSearchParams(sent[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("Acme");
    expect(body.get("TypingIndicatorTimeout")).toBe("5");
    expect(body.get("ReadStatusEnabled")).toBe("true");
  });

  test("fetch_user_channel and delete_user_channel keep their path order", async () => {
    const { fetch, sent } = recorder();
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    await client.fetchUserChannel("IS1", "US1", "CH1");
    await client.deleteUserChannel("IS1", "US1", "CH1", { "X-Twilio-Webhook-Enabled": "false" });
    expect(sent[0]?.url.pathname).toBe("/v2/Services/IS1/Users/US1/Channels/CH1");
    expect(sent[1]?.method).toBe("DELETE");
    expect(sent[1]?.headers.get("X-Twilio-Webhook-Enabled")).toBe("false");
  });

  test("list_user_binding repeats array filters", async () => {
    const { fetch, sent } = recorder();
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    await client.listUserBinding("IS1", "US1", { BindingType: ["gcm", "apn"], PageSize: 5 });
    expect(sent[0]?.url.searchParams.getAll("BindingType")).toEqual(["gcm", "apn"]);
    expect(sent[0]?.url.searchParams.get("PageSize")).toBe("5");
  });

  test("numeric path parameters are encoded as text", async () => {
    const { fetch, sent } = recorder();
    const client = new TwilioChatClient({ fetch, maxRetries: 0 }) as unknown as Callable;
    await client.fetchService?.(42);
    expect(sent[0]?.url.pathname).toBe("/v2/Services/42");
  });
});

describe("error responses", () => {
  test("a 400 surfaces ApiError with status, body and the endpoint template", async () => {
    const fetch: FetchLike = async () =>
      new Response(JSON.stringify({ code: 21610, message: "bad" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    const error = await client.createMessage("IS1", "CH1", { Body: "hi" }).catch((failure: unknown) => failure);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ code: 21610, message: "bad" });
      expect(error.message).toContain("POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages");
    }
  });

  test("an empty 204 leaves no body to parse", async () => {
    const fetch: FetchLike = async () => new Response(null, { status: 204 });
    const client = new TwilioChatClient({ fetch, maxRetries: 0 });
    await expect(client.deleteRole("IS1", "RL1")).resolves.toBeUndefined();
  });
});

describe("input bounds", () => {
  test("rejects oversized query strings and non-finite numbers", () => {
    const client = new TwilioChatClient({ fetch: recorder().fetch, maxRetries: 0 });
    expect(() => client.buildUrl("/v2/Services", {}, { PageToken: "a".repeat(2000) })).toThrow("too long");
    expect(() => client.buildUrl("/v2/Services", {}, { PageSize: Number.NaN })).toThrow("Non-finite number");
  });

  test("rejects prototype and control keys in a query map", () => {
    const client = new TwilioChatClient({ fetch: recorder().fetch, maxRetries: 0 });
    expect(() => client.buildUrl("/v2/Services", {}, JSON.parse('{"__proto__": 1}') as never)).toThrow(
      "Unsafe query name"
    );
    expect(() => client.buildUrl("/v2/Services", {}, JSON.parse('{"constructor": 1}') as never)).toThrow(
      "Unsafe query name"
    );
    expect(() => client.buildUrl("/v2/Services", {}, JSON.parse('{"a\\r\\nb": 1}') as never)).toThrow(
      "Unsafe query name"
    );
  });

  test("rejects prototype keys nested inside a form body", async () => {
    const client = new TwilioChatClient({ fetch: recorder().fetch, maxRetries: 0 });
    const form = JSON.parse('{"FriendlyName": {"__proto__": {"polluted": true}}}') as never;
    await expect(client.createService(form)).rejects.toThrow("Unsafe form name");
  });

  test("rejects an over-long form field", async () => {
    const client = new TwilioChatClient({ fetch: recorder().fetch, maxRetries: 0 });
    await expect(client.createService({ FriendlyName: "a".repeat(2000) })).rejects.toThrow("too long");
  });
});
