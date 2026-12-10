import { describe, expect, it, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/endpoints.js";
import { createClient } from "../src/client.js";

interface Recorded {
  url: string;
  method: string;
  body?: string;
  contentType: string | null;
}

function makeFetch(payload: unknown): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      contentType: headers.get("Content-Type"),
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("media endpoints", () => {
  test("download resolves the resourceName placeholder into the path", async () => {
    const mock = makeFetch({ resourceName: "advertisers/1/creatives/2" });
    const client = createClient({ fetch: mock.fetch });
    const result = await client.call("displayvideo.media.download", {
      path: { resourceName: "advertisers/1/creatives/2" },
      query: { alt: "media" },
    });

    expect(result.resourceName).toBe("advertisers/1/creatives/2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/download/advertisers/1/creatives/2");
    expect(url.searchParams.get("alt")).toBe("media");
  });

  test("upload posts the body to the media path", async () => {
    const mock = makeFetch({ resourceName: "advertisers/1/assets/9" });
    const client = createClient({ fetch: mock.fetch });
    await client.call("displayvideo.media.upload", {
      path: { resourceName: "advertisers/1/assets/9" },
      query: { uploadType: "media" },
      body: { filename: "logo.png" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/media/advertisers/1/assets/9");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ filename: "logo.png" });
    expect(call?.contentType).toBe("application/json");
  });
});

describe("manifest integrity", () => {
  test("every endpoint resolves through the client by operation id", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const resolved = client.endpoint(endpoint.operationId);
      expect(resolved.method).toBe(endpoint.method);
      expect(resolved.path).toBe(endpoint.path);
    }
  });

  it("has no duplicate operation ids or (method, path) pairs", () => {
    const ids = new Set<string>();
    const pairs = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      ids.add(endpoint.operationId);
      pairs.add(`${endpoint.method} ${endpoint.path}`);
    }
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(pairs.size).toBe(SDK_ENDPOINTS.length);
  });
});
