import { describe, expect, test } from "bun:test";
import { OrchidClient, ROUTES, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { pathParamsOf } from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/http";

interface Recorded {
  url: URL;
  method: string;
  body: unknown;
}

function mockFetch(handler: (call: Recorded, index: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Recorded = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      body: init?.body,
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint table", () => {
  test("groups every operation under exactly one path template", () => {
    const operations = ROUTES.reduce((sum, [, ops]) => sum + ops.length, 0);
    expect(operations).toBe(SDK_ENDPOINTS.length);
    const paths = ROUTES.map(([path]) => path);
    expect(new Set(paths).size).toBe(paths.length);
    const labels = ROUTES.find(([path]) => path === "/v3/projects/{id}/labels");
    expect(labels?.[1].map(([method]) => method)).toEqual(["GET", "POST", "PUT", "DELETE"]);
  });

  test("every path template is an absolute /v3 route with well-formed placeholders", () => {
    for (const [path] of ROUTES) {
      expect(path.startsWith("/v3/")).toBe(true);
      expect(path.includes("{}")).toBe(false);
      expect(path.startsWith("/")).toBe(true);
    }
  });

  test("pathParamsOf reports placeholders in template order", () => {
    expect(pathParamsOf("/v3/projects/{id}/members/{user_id}")).toEqual(["id", "user_id"]);
    expect(pathParamsOf("/v3/projects/{id}/(ref/{ref}/)trigger/builds")).toEqual(["id", "ref"]);
    expect(pathParamsOf("/v3/version")).toEqual([]);
  });
});

describe("request serialisation", () => {
  test("invoke dispatches an explicit endpoint and forwards a multipart form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ uploaded: true }, 201));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const form = new FormData();
    form.set("file", "content");
    const result = await client.invoke<{ uploaded: boolean }>(
      { method: "POST", path: "/v3/projects/{id}/uploads", operationId: "postV3ProjectsIdUploads" },
      { path: { id: 3 }, form }
    );
    expect(result).toEqual({ uploaded: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/api/v3/projects/3/uploads");
    expect(calls[0]?.body).toBe(form);
  });

  test("query arrays repeat the key and nullish values are skipped", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.call("getV3Projects", {
      query: { per_page: 2, tag: ["a", "b"], skipped: undefined, empty: null },
    });
    const url = calls[0]?.url ?? new URL("https://gitlab.com");
    expect(url.searchParams.getAll("tag")).toEqual(["a", "b"]);
    expect(url.searchParams.get("per_page")).toBe("2");
    expect(url.searchParams.has("skipped")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("form bodies repeat array keys and skip nullish values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.call("postV3Groups", { body: { name: "team", tag: ["x", "y"], gone: null } });
    expect(calls[0]?.body).toBe("name=team&tag=x&tag=y");
  });

  test("unknown operationIds are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("getV3DoesNotExist")).rejects.toThrow("Unknown operationId");
    await expect(client.requestRaw("getV3DoesNotExist")).rejects.toThrow("Unknown operationId");
    expect(calls).toHaveLength(0);
  });
});
