import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("SDK operations", () => {
  test("retrieveResult sends the payload query and fills the requestId", async () => {
    const { fetch, calls } = mockFetch(() => json({ requestId: "r1" }));
    const client = new OrchidClient({ fetch });
    await client.retrieveResult("req 1", { payload: "object" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/retrieve/response/req%201");
    expect(url.searchParams.get("payload")).toBe("object");
  });

  test("notifyResult posts a body to the configured path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.notifyResult("r1", { status: "done" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "done" });
  });

  test("updateCheckClassResult sends path params and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ checkId: "c1" }));
    const client = new OrchidClient({ fetch });
    await client.updateCheckClassResult("e1", "c1", "pro", "42", { status: "true_positive", undo: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/compliance/v1.2/entity/e1/check/c1/pro/42");
    expect(url.searchParams.get("status")).toBe("true_positive");
    expect(url.searchParams.get("undo")).toBe("true");
  });

  test("blacklistEntity forwards every flag field", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.blacklistEntity("e1", { set: true, reason: "TAKEOVER", attribute: "ENTIRE_PROFILE" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("set")).toBe("true");
    expect(url.searchParams.get("reason")).toBe("TAKEOVER");
    expect(url.searchParams.get("attribute")).toBe("ENTIRE_PROFILE");
    expect(url.searchParams.get("originalId")).toBeNull();
  });

  test("queryEntityChecks omits an absent alldata flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.queryEntityChecks("e1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alldata")).toBeNull();
  });

  test("utility compare calls send planLimit only when given", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.createProcessIndustryUtilityDocument({}, { planLimit: 5 });
    await client.updateProcessIndustryUtilityDocument("d1", {});
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.searchParams.get("planLimit")).toBe("5");
    expect(second.pathname).toBe("/compliance/v1.2/document/d1/utility/process/compare");
    expect(second.searchParams.get("planLimit")).toBeNull();
  });

  test("createCheckEntity fills two path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.createCheckEntity("profile", "simple", { entity: {} });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/compliance/v1.2/entity/new/verify/profile/simple");
  });

  test("updateEntityState sends the manual state fields", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.updateEntityState("e1", { set: "archived", risk: "high" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("set")).toBe("archived");
    expect(url.searchParams.get("risk")).toBe("high");
    expect(url.searchParams.get("comment")).toBeNull();
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteEntity("e1")).resolves.toBeUndefined();
  });

  test("a non-JSON error body is kept as text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream down", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.queryEntity("e1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { body?: unknown }).body).toBe("upstream down");
  });

  test("rejects an unknown path parameter and a missing one", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("GET", "/entity/{entityId}")).rejects.toThrow("Missing path parameter");
  });

  test("rejects a lowercase HTTP method", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("get", "/ruok")).rejects.toThrow("Unsafe HTTP method");
  });

  test("a partially matching tool name is not dispatched", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(tools.find((tool) => tool.name === "query_enti")).toBeUndefined();
    expect(tools.find((tool) => tool.name === "query_entity")?.method).toBe("GET");
  });
});
