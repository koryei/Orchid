import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { CRLF_PAYLOAD } from "./crlf.part";
import { json, mockFetch } from "./helpers";

function recordingFetch(): { fetch: FetchLike; count: () => number } {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return json([]);
  };
  return { fetch: fetchImpl, count: () => calls };
}

describe("header hygiene", () => {
  test("rejects unsupported protocols in base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/questions")).toThrow("Unsupported protocol");
  });

  test("blocks CRLF header injection before sending a request", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch, headers: { "X-Test": CRLF_PAYLOAD } });
    await expect(client.listQuestions()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(recorder.count()).toBe(0);
  });

  test("blocks CRLF injection in the bearer token", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch, token: CRLF_PAYLOAD });
    await expect(client.listQuestions()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(recorder.count()).toBe(0);
  });

  test("sends clean headers through the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, token: "abc", headers: { "X-Test": "value" } });
    await client.listQuestions();
    expect(calls[0]?.headers.get("X-Test")).toBe("value");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });
});
