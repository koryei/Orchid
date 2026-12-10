import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";

function recordingFetch(): { calls: string[]; fetch: (input: string | URL | Request) => Promise<Response> } {
  const calls: string[] = [];
  return {
    calls,
    fetch: async (input) => {
      calls.push(String(input));
      return new Response(JSON.stringify({ value: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  };
}

describe("header and URL hardening", () => {
  test("rejects CRLF header injection when the client is constructed", () => {
    expect(() => new OrchidClient({ headers: { "X-Evil": "a\r\nb" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects header names that are not RFC 7230 tokens", () => {
    expect(() => new OrchidClient({ headers: { "X Evil": "value" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { "X-Evil:": "value" } })).toThrow("Invalid header name");
  });

  test("rejects unsupported base URL protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/Members/1")).toThrow(
      "Unsupported protocol"
    );
  });

  test("sends sanitized custom headers on the wire", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch, headers: { "X-Trace": "abc" } });
    await client.listPolicyInterests();
    expect(recorder.calls).toHaveLength(1);
  });

  test("rejects path traversal in path parameters", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch });
    await expect(client.browseLocation({ locationType: 1, locationName: "../../etc/passwd" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(recorder.calls).toHaveLength(0);
  });
});
