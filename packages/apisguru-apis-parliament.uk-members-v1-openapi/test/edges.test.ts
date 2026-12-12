import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

function jsonFetch(body: unknown = { value: "ok" }): { fetch: FetchLike; calls: URL[] } {
  const calls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("parameter validation edges", () => {
  test("rejects a missing path parameter", async () => {
    const client = new OrchidClient({ fetch: jsonFetch().fetch });
    const call = client as unknown as Record<string, (input?: unknown) => Promise<unknown>>;
    await expect(call.getConstituency?.()).rejects.toThrow("Missing path parameter");
  });

  test("rejects an empty path parameter", async () => {
    const client = new OrchidClient({ fetch: jsonFetch().fetch });
    const call = client as unknown as Record<string, (input: unknown) => Promise<unknown>>;
    await expect(call.getConstituency?.("")).rejects.toThrow("Empty path parameter");
  });

  test("rejects an oversized query parameter name", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("/api/Members/Search", { ["k".repeat(129)]: "v" })).toThrow(
      "Invalid query parameter name"
    );
  });

  test("rejects control characters in a query value", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    expect(() => client.buildUrl("/api/Members/Search", { Name: "a\u0001b" })).toThrow(
      "Invalid control character in query value"
    );
  });

  test("drops empty, null and undefined query values", () => {
    const client = new OrchidClient({ baseUrl: "https://members-api.parliament.uk" });
    const url = client.buildUrl("/api/Members/Search", { Name: "", skip: undefined, take: null, page: 0 });
    expect(url.searchParams.has("Name")).toBe(false);
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("take")).toBe(false);
    expect(url.searchParams.get("page")).toBe("0");
  });

  test("accepts an allowedOrigin equal to the base origin", () => {
    const client = new OrchidClient({
      baseUrl: "https://members-api.parliament.uk",
      allowedOrigin: "https://members-api.parliament.uk",
    });
    expect(client.buildUrl("/api/Members/1").origin).toBe("https://members-api.parliament.uk");
  });

  test("rejects header values with control characters at construction", () => {
    expect(() => new OrchidClient({ headers: { "X-Test": "a\u0000b" } })).toThrow(
      "Invalid control character in header"
    );
  });

  test("does not default webVersion for non-portrait endpoints", async () => {
    const recorder = jsonFetch({ value: null });
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.getMemberSynopsis(5);
    expect(recorder.calls[0]?.searchParams.has("webVersion")).toBe(false);
  });

  test("normalises a backslash path before resolving it", async () => {
    const recorder = jsonFetch({ value: null });
    const client = new OrchidClient({ fetch: recorder.fetch });
    await client.request("/api\\Members\\7");
    expect(recorder.calls[0]?.pathname).toBe("/api/Members/7");
  });
});

describe("MCP raw-response tools", () => {
  test("summarises a raw Response instead of serialising its body", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("binary", { status: 200, headers: { "Content-Type": "image/jpeg" } });
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl }));
    const portrait = tools.find((entry) => entry.name === "get_member_portrait");
    if (!portrait) {
      throw new Error("get_member_portrait tool missing");
    }
    const result = await portrait.handler({ id: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      contentType: "image/jpeg",
    });
  });

  test("requires path parameters and keeps query parameters optional", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: jsonFetch().fetch }));
    const voting = tools.find((entry) => entry.name === "get_member_voting");
    if (!voting) {
      throw new Error("get_member_voting tool missing");
    }
    expect(voting.inputSchema.safeParse({ house: 1 }).success).toBe(false);
    expect(voting.inputSchema.safeParse({ id: 1 }).success).toBe(true);
    expect(voting.inputSchema.safeParse({ id: 1, house: 2, page: 3 }).success).toBe(true);
  });

  test("rejects out-of-range enum-like fields", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: jsonFetch().fetch }));
    const parties = tools.find((entry) => entry.name === "get_active_parties");
    if (!parties) {
      throw new Error("get_active_parties tool missing");
    }
    expect(parties.inputSchema.safeParse({ house: 3 }).success).toBe(false);
    expect(parties.inputSchema.safeParse({ house: 2 }).success).toBe(true);
  });

  test("server callTool rejects an unknown tool name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: jsonFetch().fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });
});
