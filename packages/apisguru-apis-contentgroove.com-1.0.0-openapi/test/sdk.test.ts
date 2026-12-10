import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function noContent(): Response {
  return new Response(null, { status: 204 });
}

const clip = {
  data: {
    attributes: {
      created_at: "2022-08-15T18:34:08.398Z",
      end_char: 0,
      end_time: 2,
      name: "Example Clip",
      start_char: 0,
      start_time: 1,
    },
    id: "32caa472-6a12-4a77-974a-52d1175502ab",
    type: "clips",
  },
  links: { self: "http://api.contentgroove.com/api/v1/clips/32caa472" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /clips",
      "POST /clips",
      "GET /clips/{id}",
      "PUT /clips/{id}",
      "DELETE /clips/{id}",
      "GET /direct_uploads",
      "GET /medias",
      "POST /medias",
      "GET /medias/{id}",
      "PUT /medias/{id}",
      "DELETE /medias/{id}",
      "GET /webhook_subscriptions",
      "POST /webhook_subscriptions",
      "GET /webhook_subscriptions/{id}",
      "DELETE /webhook_subscriptions/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getClips serialises deepObject filters, pagination and sort", async () => {
    const payload = { data: [], links: { self: "http://api.contentgroove.com/api/v1/clips" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getClips({
      filter: { "name_eq": "chimp into space" },
      page: { number: 2, size: 5 },
      sort: "-created_at",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/clips");
    expect(url.searchParams.get("filter[name_eq]")).toBe("chimp into space");
    expect(url.searchParams.get("page[number]")).toBe("2");
    expect(url.searchParams.get("page[size]")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("-created_at");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and JSON body when creating a clip", async () => {
    const { fetch, calls } = mockFetch(() => json(clip));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const created = await client.createClip({
      name: "Example New Clip",
      media_id: "9b9a2e82-5b47-4f59-831d-4c239824b983",
      start_time: 10.1,
      end_time: 12.3,
    });
    expect(created.data.id).toBe("32caa472-6a12-4a77-974a-52d1175502ab");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      data: {
        attributes: {
          name: "Example New Clip",
          media_id: "9b9a2e82-5b47-4f59-831d-4c239824b983",
          start_time: 10.1,
          end_time: 12.3,
        },
      },
    });
  });

  test("encodes path parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(clip));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/v1/" });
    await client.getClipById("a b/c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/clips/a%20b%2Fc");
    expect(calls[0]?.method).toBe("GET");
  });

  test("deleteMediaById resolves for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const client = new OrchidClient({ fetch });
    await expect(client.deleteMediaById("media-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/medias/media-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ errors: [{ status: "429", title: "Too Many Requests" }] }, 429, { "Retry-After": "0" })
        : json(clip)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getClipById("c1")).resolves.toEqual(clip);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ title: "Unavailable" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUploadUrl().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ title: "Unavailable" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(
      () => json({ errors: [{ message: "You need to sign in or sign up before continuing." }] }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMedias()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWebhookSubscriptions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getClips({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/clips")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getClips()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("prepare_upload handler executes the SDK call", async () => {
    const upload = {
      data: {
        attributes: { upload_id: "up-1", upload_url: "https://file-uploads.contentgroove.com/x" },
        id: "71eeab42",
        type: "direct_upload_blobs",
      },
    };
    const { fetch, calls } = mockFetch(() => json(upload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "prepare_upload");
    if (!tool) {
      throw new Error("prepare_upload tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(upload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/direct_uploads");
  });

  test("list_medias handler validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_medias", { page: { number: 0 } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_medias", {
      filter: { "name_eq": "Chimp Into Space" },
      page: { number: 1, size: 5 },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter[name_eq]")).toBe("Chimp Into Space");
    expect(url.searchParams.get("page[size]")).toBe("5");
  });

  test("get_media handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ title: "Not Found" }] }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_media", { id: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_webhook_subscription posts the expected payload", async () => {
    const subscription = {
      data: { attributes: { active: true, url: "https://example.com/hook" }, id: "d812aaec", type: "webhook_subscriptions" },
    };
    const { fetch, calls } = mockFetch(() => json(subscription));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_webhook_subscription", {
      url: "https://example.com/hook",
      subscribed_events: ["media.processing_finished"],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      data: { attributes: { url: "https://example.com/hook", subscribed_events: ["media.processing_finished"] } },
    });
  });

  test("delete_webhook_subscription returns a text acknowledgement", async () => {
    const { fetch, calls } = mockFetch(() => noContent());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_webhook_subscription", { id: "hook-1" });
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/webhook_subscriptions/hook-1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
