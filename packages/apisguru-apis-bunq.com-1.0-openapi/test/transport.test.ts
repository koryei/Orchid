import { describe, expect, test } from "bun:test";
import { BunqClient } from "../src/client";

interface Captured {
  url: string;
  body: BodyInit | null | undefined;
  headers: Headers;
  signal: AbortSignal | null | undefined;
}

function capturingFetch(): { fetch: typeof globalThis.fetch; captured: Captured[] } {
  const captured: Captured[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    captured.push({
      url: String(input),
      body: init?.body,
      headers: new Headers(init?.headers),
      signal: init?.signal,
    });
    return new Response(JSON.stringify({ Response: [{ Id: { id: 1 } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, captured };
}

describe("binary and streaming payloads", () => {
  test("passes FormData through without a JSON content type", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new BunqClient({ fetch, maxRetries: 0 });
    const form = new FormData();
    form.set("description", "Check out these cookies.");
    form.set("file", new Blob(["cookie"], { type: "image/png" }), "cookie.png");
    await client.request("POST", "/attachment-public", {
      body: form,
      headers: { "X-Bunq-Attachment-Description": "Cookies" },
    });
    expect(captured[0]?.body).toBe(form);
    expect(captured[0]?.headers.get("Content-Type")).toBeNull();
    expect(captured[0]?.headers.get("X-Bunq-Attachment-Description")).toBe("Cookies");
  });

  test("passes raw Blob bodies through untouched", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new BunqClient({ fetch, maxRetries: 0 });
    const blob = new Blob(["binary"], { type: "image/jpeg" });
    await client.request("POST", "/avatar", { body: blob, headers: { "Content-Type": "image/jpeg" } });
    expect(captured[0]?.body).toBe(blob);
    expect(captured[0]?.headers.get("Content-Type")).toBe("image/jpeg");
  });

  test("propagates a caller supplied abort signal to fetch", async () => {
    const { fetch, captured } = capturingFetch();
    const client = new BunqClient({ fetch, maxRetries: 0 });
    const controller = new AbortController();
    await client.request("GET", "/user", { signal: controller.signal });
    expect(captured[0]?.signal).toBeDefined();
    expect(captured[0]?.signal?.aborted).toBe(false);
    controller.abort();
    expect(captured[0]?.signal?.aborted).toBe(true);
  });

  test("rejects header values containing CR/LF", async () => {
    const { fetch } = capturingFetch();
    const client = new BunqClient({ fetch, maxRetries: 0 });
    await expect(
      client.request("GET", "/user", { headers: { "X-Bunq-Language": "en_US\r\nX-Evil: 1" } })
    ).rejects.toThrow("CR or LF");
  });
});
