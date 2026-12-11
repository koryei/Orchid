import { describe, expect, test } from "bun:test";
import { ServiceDiscoveryClient } from "../src/client";
import { UnsafeRequestError } from "../src/sanitize";
import { appendQuery } from "../src/query";

interface RecordedCall {
  url: string;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, body: typeof init?.body === "string" ? init.body : undefined });
    return new Response("{}", { status: 200 });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: query-string smuggling", () => {
  test("refuses polluted names, oversized values and malformed keys", () => {
    expect(() => appendQuery("/#T", JSON.parse('{"__proto__":"1"}'))).toThrow(UnsafeRequestError);
    expect(() => appendQuery("/#T", { constructor: "1" })).toThrow(UnsafeRequestError);
    expect(() => appendQuery("/#T", { NextToken: "a".repeat(5000) })).toThrow(UnsafeRequestError);
    expect(() => appendQuery("/#T", { "bad key": "1" })).toThrow(UnsafeRequestError);
    expect(() => appendQuery("/#T", { "x\r\nInjected": "1" })).toThrow(UnsafeRequestError);
    expect(appendQuery("/#T", { MaxResults: 5, NextToken: undefined })).toBe("/?MaxResults=5#T");
  });

  test("the client refuses an oversized pagination token before the network", async () => {
    const { fetch, calls } = mockFetch();
    const client = new ServiceDiscoveryClient({ fetch });
    await expect(
      client.invoke("ListInstances", { ServiceId: "srv-1" }, undefined, {
        NextToken: "a".repeat(5000),
      })
    ).rejects.toThrow(UnsafeRequestError);
    expect(calls).toHaveLength(0);
  });
});
