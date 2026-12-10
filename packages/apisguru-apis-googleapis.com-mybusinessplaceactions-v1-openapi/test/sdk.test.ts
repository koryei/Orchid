import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { LINK, json, mockFetch } from "./fixtures";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/placeActionTypeMetadata",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/placeActionLinks",
      "POST /v1/{parent}/placeActionLinks",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPlaceActionTypeMetadata forwards filters and system params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ placeActionTypeMetadata: [{ displayName: "Book", placeActionType: "APPOINTMENT" }] })
    );
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listPlaceActionTypeMetadata({
      filter: "region_code=US",
      languageCode: "en",
      pageSize: 5,
      pageToken: "tok",
      prettyPrint: true,
    });
    expect(result.placeActionTypeMetadata?.[0]?.displayName).toBe("Book");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/placeActionTypeMetadata");
    expect(url.searchParams.get("filter")).toBe("region_code=US");
    expect(url.searchParams.get("languageCode")).toBe("en");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPlaceActionLink encodes multi-segment resource names", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const client = createClient({ fetch });
    const link = await client.getPlaceActionLink("locations/123/placeActionLinks/456");
    expect(link).toEqual(LINK);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/123/placeActionLinks/456");
    expect(calls[0]?.method).toBe("GET");
  });

  test("deletePlaceActionLink issues a DELETE and returns an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deletePlaceActionLink("locations/123/placeActionLinks/456")).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/123/placeActionLinks/456");
  });

  test("patchPlaceActionLink sends the JSON body, update mask and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const updated = await client.patchPlaceActionLink(
      "locations/123/placeActionLinks/456",
      { uri: "https://example.test/book" },
      { updateMask: "uri" }
    );
    expect(updated).toEqual(LINK);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ uri: "https://example.test/book" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("uri");
  });

  test("listPlaceActionLinks and createPlaceActionLink hit the collection path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ placeActionLinks: [LINK], nextPageToken: "next" }) : json(LINK)
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listPlaceActionLinks("locations/123", {
      filter: "place_action_type=APPOINTMENT",
      pageSize: 2,
    });
    expect(listed.placeActionLinks).toHaveLength(1);
    expect(listed.nextPageToken).toBe("next");
    const created = await client.createPlaceActionLink("locations/123", { uri: "https://example.test/book" });
    expect(created).toEqual(LINK);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/locations/123/placeActionLinks",
      "/v1/locations/123/placeActionLinks",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("place_action_type=APPOINTMENT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ uri: "https://example.test/book" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LINK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPlaceActionLink("locations/1/placeActionLinks/2")).resolves.toEqual(LINK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPlaceActionLinks("locations/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPlaceActionTypeMetadata()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPlaceActionLink("locations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPlaceActionLinks("locations/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and path escapes", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/v1/x")).toThrow(
      "URL path escape blocked"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/v1/../../admin")).toThrow(
      "URL path escape blocked"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listPlaceActionLinks("locations/1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/placeActionTypeMetadata",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/placeActionLinks",
      "POST /v1/{parent}/placeActionLinks",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_place_action_link handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LINK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_place_action_link");
    if (!tool) {
      throw new Error("get_place_action_link tool missing");
    }
    const result = await tool.handler({ name: "locations/123/placeActionLinks/456" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(LINK);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_place_action_links", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_place_action_links", { parent: "locations/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create and patch handlers forward bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(LINK));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_place_action_link", {
      parent: "locations/1",
      placeActionLink: { uri: "https://example.test/book", placeActionType: "APPOINTMENT" },
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("patch_place_action_link", {
      name: "locations/1/placeActionLinks/2",
      updateMask: "is_preferred",
      placeActionLink: { isPreferred: true },
    });
    expect(patched.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      uri: "https://example.test/book",
      placeActionType: "APPOINTMENT",
    });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("is_preferred");
  });

  test("delete and metadata handlers execute and unknown tools error", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("placeActionTypeMetadata") ? json({ placeActionTypeMetadata: [] }) : json({})
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_place_action_link", { name: "locations/1/placeActionLinks/2" });
    expect(deleted.isError).toBeUndefined();
    const invalid = await server.callTool("list_place_action_type_metadata", { regionCode: "US" });
    expect(invalid.isError).toBe(true);
    const meta = await server.callTool("list_place_action_type_metadata", { languageCode: "en" });
    expect(meta.isError).toBeUndefined();
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "GET"]);
  });
});
