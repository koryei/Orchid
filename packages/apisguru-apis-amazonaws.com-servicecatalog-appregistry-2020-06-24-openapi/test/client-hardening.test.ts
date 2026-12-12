import { describe, expect, test } from "bun:test";
import { AppRegistryClient, backoffDelay } from "../src/client";
import { APP_ARN, SECRET, callAt, json, mockFetch, raw } from "./chaos-helpers";

describe("backoffDelay", () => {
  test("uses Retry-After seconds when the header is positive", () => {
    expect(backoffDelay(0, 50, "1")).toBe(1_000);
    expect(backoffDelay(3, 50, "0.5")).toBe(500);
  });

  test("caps a hostile Retry-After at maxDelayMs", () => {
    expect(backoffDelay(0, 50, "86400")).toBe(2_000);
    expect(backoffDelay(0, 50, "86400", 250)).toBe(250);
  });

  test("falls back to linear backoff for missing or invalid headers", () => {
    expect(backoffDelay(0, 50, null)).toBe(50);
    expect(backoffDelay(2, 50, null)).toBe(150);
    expect(backoffDelay(0, 50, "-5")).toBe(50);
    expect(backoffDelay(0, 50, "soon")).toBe(50);
  });
});

describe("client hardening", () => {
  test("an authorization option becomes a Bearer header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch, authorization: `Bearer ${SECRET}` });

    await client.getConfiguration();

    expect(callAt(calls, 0).headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
  });

  test("a CRLF in the authorization option is refused at construction", () => {
    expect(() => new AppRegistryClient({ authorization: "Bearer a\r\nX-Evil: 1" })).toThrow(/CRLF/);
    expect(() => new AppRegistryClient({ authorization: "   " })).toThrow(/authorization/);
  });

  test("the maxRetryDelayMs cap bounds a hostile Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? raw("slow", 429, { "Retry-After": "86400" }) : json({ configuration: {} })
    );
    const client = new AppRegistryClient({ fetch, maxRetries: 1, maxRetryDelayMs: 10 });
    const started = Date.now();

    await client.getConfiguration();

    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("an external abort during the retry sleep stops the loop", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => raw("busy", 429, { "Retry-After": "0.2" }));
    const client = new AppRegistryClient({ fetch, maxRetries: 3 });
    const pending = client.getConfiguration({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);

    await expect(pending).rejects.toThrow(/abort/i);
    expect(calls.length).toBeLessThan(4);
  });

  test("an abort error carries the AbortError name", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch } = mockFetch(() => json({}));
    const client = new AppRegistryClient({ fetch });

    let name = "";
    try {
      await client.getConfiguration({ signal: controller.signal });
    } catch (error) {
      name = (error as Error).name;
    }
    expect(name).toBe("AbortError");
  });

  test("credentials in the request options are redacted from errors", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${SECRET}` }, 400));
    const client = new AppRegistryClient({ fetch, maxRetries: 0 });

    let message = "";
    let body = "";
    try {
      await client.listTagsForResource(
        { resourceArn: APP_ARN },
        { headers: { Authorization: `Bearer ${SECRET}` } }
      );
    } catch (error) {
      message = (error as Error).message;
      body = JSON.stringify((error as { body?: unknown }).body);
    }

    expect(message).not.toContain(SECRET);
    expect(body).not.toContain(SECRET);
  });

  test("a client-level signal aborts every request without retrying", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRegistryClient({
      fetch,
      maxRetries: 3,
      signal: controller.signal,
    });

    await expect(client.listApplications()).rejects.toThrow(/aborted/i);
    expect(calls).toHaveLength(0);
  });
});
