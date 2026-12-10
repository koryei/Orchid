import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

function recordingFetch(response: Response): { fetch: FetchLike; urls: string[]; headers: Headers[] } {
  const urls: string[] = [];
  const headers: Headers[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(input instanceof Request ? input.url : String(input));
    headers.push(new Headers(init?.headers));
    return response.clone();
  };
  return { fetch: fetchImpl, urls, headers };
}

describe("authentication handling", () => {
  test("sends the client access token as a bearer header", async () => {
    const { fetch, urls, headers } = recordingFetch(new Response(JSON.stringify({ threat: {} })));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.searchUris({ uri: "http://example.com", threatTypes: ["MALWARE"] });
    expect(result.threat).toEqual({});
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("access_token")).toBeNull();
    expect(headers[0]?.get("Authorization")).toBe("Bearer secret-token");
  });

  test("sends a per-call access token as the access_token query parameter", async () => {
    const { fetch, urls } = recordingFetch(new Response(JSON.stringify({})));
    const client = new OrchidClient({ fetch });
    await client.getOperation("projects/1/operations/2", { accessToken: "call-token" });
    expect(new URL(urls[0] ?? "").searchParams.get("access_token")).toBe("call-token");
  });

  test("per-call access token takes precedence in the query string", async () => {
    const { fetch, urls } = recordingFetch(new Response(JSON.stringify({})));
    const client = new OrchidClient({ fetch, accessToken: "client-token" });
    await client.searchHashes({ accessToken: "call-token", oauthToken: "legacy" });
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("access_token")).toBe("call-token");
    expect(url.searchParams.get("oauth_token")).toBe("legacy");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = recordingFetch(new Response("{}"));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.searchUris()).rejects.toThrow("Invalid CRLF sequence");
  });
});
