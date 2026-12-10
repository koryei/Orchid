import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

function recordingFetch(response: () => Response): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return response();
  };
  return { fetch: fetchImpl, urls };
}

describe("edge cases", () => {
  test("CRLF in configured header values is rejected before the request", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getOperation({ name: "projects/demo/operations/op1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(urls).toHaveLength(0);
  });

  test("CRLF is escaped and traversal segments are rejected in path parameters", () => {
    const client = new OrchidClient();
    expect(client.resolvePath("/v1beta1/{name}", { name: "projects/demo\r\nX: 1" })).toBe(
      "/v1beta1/projects/demo%0D%0AX%3A%201"
    );
    expect(() => client.resolvePath("/v1beta1/{name}", { name: "projects/../../etc/passwd" })).toThrow(
      "Path traversal segment rejected in path parameter"
    );
    expect(() => client.resolvePath("/v1beta1/{name}", { name: "projects/./demo" })).toThrow(
      "Path traversal segment rejected in path parameter"
    );
  });

  test("empty response bodies decode to undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteOperation({ name: "projects/demo/operations/op1" })).resolves.toBeUndefined();
  });

  test("error bodies that are not JSON are surfaced as text", async () => {
    const { fetch } = recordingFetch(() => new Response("upstream boom", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.listBackups({ parent: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error && "status" in error && "body" in error) {
      expect(error.body).toBe("upstream boom");
      expect(error.message).toContain("HTTP 500");
    }
  });

  test("query values are dropped when empty and kept when falsy but meaningful", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.listLocations({ name: "projects/demo", pageSize: 0, filter: "" });
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("pageSize")).toBe("0");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  test("standard discovery parameters map onto the API query names", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.listOperations({
      name: "projects/demo",
      dollarXgafv: "2",
      alt: "json",
      prettyPrint: false,
      quotaUser: "quota",
      uploadProtocol: "raw",
      uploadType: "media",
      fields: "operations/name",
      callback: "cb",
      oauthToken: "oauth",
    });
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
    expect(url.searchParams.get("fields")).toBe("operations/name");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
  });

  test("per-call key overrides the client key", async () => {
    const { fetch, urls } = recordingFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch, apiKey: "client-key", maxRetries: 0 });
    await client.getOperation({ name: "projects/demo/operations/op1", key: "call-key" });
    expect(new URL(urls[0] ?? "").searchParams.get("key")).toBe("call-key");
  });
});
