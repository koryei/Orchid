import { describe, expect, test } from "bun:test";
import { ApiError, FlickrClient, type FetchLike } from "../src/client";

interface Recorded {
  url: string;
  method: string;
  body: BodyInit | null | undefined;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: init?.body,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("request serialisation", () => {
  test("omits undefined optional parameters instead of sending 'undefined'", async () => {
    const { fetch, calls } = mockFetch(() => json({ topics: [] }));
    const client = new FlickrClient({ fetch });
    await client.getGroupDiscussionsByID({ group_id: "123@N01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("group_id")).toBe("123@N01");
    expect(url.searchParams.has("page")).toBe(false);
    expect(url.searchParams.has("per_page")).toBe(false);
    expect(url.searchParams.has("api_key")).toBe(false);
  });

  test("appends numeric and boolean filters as strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ photos: [] }));
    const client = new FlickrClient({ fetch });
    await client.getMediaByPersonID({ user_id: "1@N01", page: 3, per_page: 25, safe_search: 2, privacy_filter: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("method")).toBe("flickr.people.getPhotos");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("per_page")).toBe("25");
    expect(url.searchParams.get("safe_search")).toBe("2");
    expect(url.searchParams.get("privacy_filter")).toBe("1");
  });

  test("keeps the endpoint query string and merges caller query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "ok" }));
    const client = new FlickrClient({ fetch });
    await client.echo({ echo: "hello world" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/rest");
    expect(url.searchParams.getAll("method")).toEqual(["flickr.test.echo"]);
    expect(url.searchParams.get("echo")).toBe("hello world");
  });
});

describe("response handling", () => {
  test("returns undefined for an empty successful body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const client = new FlickrClient({ fetch, maxRetries: 0 });
    const result = await client.echo();
    expect(result).toBeUndefined();
  });

  test("keeps a plain-text error body and reports the status", async () => {
    const { fetch } = mockFetch(() => new Response("upstream unavailable", { status: 500 }));
    const client = new FlickrClient({ fetch, maxRetries: 0 });
    const error = await client.getPhotoByID({ photo_id: "1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream unavailable");
    }
  });

  test("retries 502 and 504 before giving up", async () => {
    const { fetch, calls } = mockFetch((call) => (call < 3 ? json({}, call === 1 ? 502 : 504) : json({ stat: "ok" })));
    const client = new FlickrClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPhotoSizesByID({ photo_id: "9" });
    expect(result.stat).toBe("ok");
    expect(calls).toHaveLength(3);
  });

  test("honours a numeric Retry-After header", async () => {
    const { fetch, calls } = mockFetch((call) => (call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ stat: "ok" })));
    const client = new FlickrClient({ fetch, maxRetries: 1 });
    const started = Date.now();
    await client.getLicenseByID();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("upload form", () => {
  test("appends every optional field and defaults the file name", async () => {
    const { fetch, calls } = mockFetch(() => json({ stat: "ok", photo_id: "1" }));
    const client = new FlickrClient({ fetch });
    await client.uploadPhoto({
      photo: new Blob([new Uint8Array([1])], { type: "image/png" }),
      description: "d",
      is_friend: "1",
      is_family: "1",
      safety_level: "2",
      content_type: "3",
      hidden: "2",
    });
    const form = calls[0]?.body as FormData;
    expect(form.get("description")).toBe("d");
    expect(form.get("is_friend")).toBe("1");
    expect(form.get("is_family")).toBe("1");
    expect(form.get("safety_level")).toBe("2");
    expect(form.get("content_type")).toBe("3");
    expect(form.get("hidden")).toBe("2");
    expect(form.get("title")).toBeNull();
    const photo = form.get("photo");
    expect(photo instanceof File).toBe(true);
    if (photo instanceof File) {
      expect(photo.name).toBe("photo.bin");
    }
  });
});
