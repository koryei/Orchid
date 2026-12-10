import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  SDK_ENDPOINTS,
  TwitterApiError,
  TwitterClient,
  createTwitterClient,
  fillPath,
} from "../src/client";
import { createTwitterClient as createFromIndex } from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(payload: unknown, status = 200): { fetchImpl: typeof fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every declared path and method with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(83);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(83);
    expect(keys.has("GET /statuses/home_timeline.json")).toBe(true);
    expect(keys.has("POST /statuses/update_with_media.json")).toBe(true);
    expect(keys.has("GET /geo/id/{place_id}.json")).toBe(true);
    expect(keys.has("GET /users/suggestions/{slug}/members.json")).toBe(true);
  });
});

describe("path templating", () => {
  test("substitutes and URL-encodes path parameters", () => {
    expect(fillPath("/geo/id/{place_id}.json", { place_id: "df51dec6f4ee2b2c" })).toBe(
      "/geo/id/df51dec6f4ee2b2c.json"
    );
    expect(fillPath("/saved_searches/show/{id}.json", { id: "313006" })).toBe(
      "/saved_searches/show/313006.json"
    );
    expect(fillPath("/users/suggestions/{slug}.json", { slug: "a b/c" })).toBe(
      "/users/suggestions/a%20b%2Fc.json"
    );
    expect(fillPath("/help/tos.json", undefined)).toBe("/help/tos.json");
  });
});

describe("TwitterClient HTTP behavior", () => {
  test("GET request builds URL, sorted query string and bearer auth header", async () => {
    const { fetchImpl, calls } = mockFetch({ trends: [] });
    const client = new TwitterClient({ bearerToken: "tok", fetch: fetchImpl });
    const data = await client.trendsPlace({ id: "1", exclude: "hashtags" });
    expect(data).toEqual({ trends: [] });
    expect(calls.length).toBe(1);
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    expect(call.url).toBe("https://api.twitter.com/1.1/trends/place.json?exclude=hashtags&id=1");
    expect(call.headers.get("Authorization")).toBe("Bearer tok");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("POST request sends query params and honors custom base URL", async () => {
    const { fetchImpl, calls } = mockFetch({ id: 99 });
    const client = createTwitterClient({ baseUrl: "http://localhost:1234/1.1/", fetch: fetchImpl });
    await client.updateStatus({ status: "hello world", trim_user: "1" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("POST");
    expect(call.url).toBe("http://localhost:1234/1.1/statuses/update.json?status=hello+world&trim_user=1");
  });

  test("path parameters are interpolated before the request is issued", async () => {
    const { fetchImpl, calls } = mockFetch({ id_str: "20" });
    const client = new TwitterClient({ fetch: fetchImpl });
    await client.showStatus("12345", { include_entities: "1" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.url).toBe("https://api.twitter.com/1.1/statuses/show/12345.json?include_entities=1");
  });

  test("header overrides are forwarded for multipart endpoints", async () => {
    const { fetchImpl, calls } = mockFetch({ ok: true });
    const client = new TwitterClient({ fetch: fetchImpl });
    await client.updateProfileImage({ skip_status: "1" }, { "Content-Type": "multipart/form-data" });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.headers.get("Content-Type")).toBe("multipart/form-data");
    expect(call.url).toBe("https://api.twitter.com/1.1/account/update_profile_image.json?skip_status=1");
  });

  test("non-2xx responses raise TwitterApiError with status and payload", async () => {
    const { fetchImpl } = mockFetch({ errors: [{ code: 88 }] }, 429);
    const client = new TwitterClient({ fetch: fetchImpl });
    let caught: unknown = null;
    try {
      await client.homeTimeline({ count: 5 });
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof TwitterApiError).toBe(true);
    if (caught instanceof TwitterApiError) {
      expect(caught.status).toBe(429);
      expect(caught.data).toEqual({ errors: [{ code: 88 }] });
    }
  });

  test("aborted signal rejects the in-flight request", async () => {
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const signal = init?.signal;
      return await new Promise<Response>((_resolve, reject) => {
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }
      });
    }) as typeof fetch;
    const client = new TwitterClient({ fetch: fetchImpl });
    const controller = new AbortController();
    const pending = client.request("GET", "/help/tos.json", { signal: controller.signal });
    controller.abort();
    let failed = false;
    try {
      await pending;
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});

describe("MCP tools", () => {
  test("every tool exposes a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(83);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(keys.size).toBe(83);
  });

  test("strict schemas reject unknown parameters", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "trends_place");
    if (!tool) throw new Error("trends_place tool missing");
    expect(tool.inputSchema.safeParse({ id: "1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ id: "1", bogus: "x" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler dispatches through the SDK with query, path and header params", async () => {
    const { fetchImpl, calls } = mockFetch({ data: "ok" });
    const server = createMcpServer(new TwitterClient({ fetch: fetchImpl }));
    const geo = await server.callTool("geo_place_id", { place_id: "abc123" });
    expect(geo).toEqual({ data: "ok" });
    const media = await server.callTool("statuses_update_with_media", {
      status: "hi",
      media: "file",
      content_type: "multipart/form-data",
    });
    expect(media).toEqual({ data: "ok" });
    expect(calls.length).toBe(2);
    expect(calls[0]?.url).toBe("https://api.twitter.com/1.1/geo/id/abc123.json");
    expect(calls[1]?.url).toBe(
      "https://api.twitter.com/1.1/statuses/update_with_media.json?media=file&status=hi"
    );
    expect(calls[1]?.headers.get("Content-Type")).toBe("multipart/form-data");
  });

  test("unknown tool names are rejected", async () => {
    const server = createMcpServer(new TwitterClient({ fetch: mockFetch({}).fetchImpl }));
    let failed = false;
    try {
      await server.callTool("does_not_exist", {});
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });
});

describe("public entry point", () => {
  test("index re-exports the client factory", () => {
    const client = createFromIndex({ bearerToken: "x" });
    expect(client.baseUrl).toBe("https://api.twitter.com/1.1");
  });
});
