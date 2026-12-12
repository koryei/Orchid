import { describe, expect, test } from "bun:test";
import {
  methodName,
  parseEndpointRow,
  parseEndpointRows,
  pathParamNames,
  toolName,
} from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/endpoint-table";
import { ENDPOINTS, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";

function recordingFetch(): { fetch: FetchLike; urls: URL[]; bodies: string[] } {
  const urls: URL[] = [];
  const bodies: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(new URL(String(input)));
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls, bodies };
}

describe("endpoint table helpers", () => {
  test("parses rows and rejects malformed ones", () => {
    expect(parseEndpointRow("GET /a/{id} pkg.things.get")).toEqual({
      method: "GET",
      path: "/a/{id}",
      operationId: "pkg.things.get",
    });
    expect(() => parseEndpointRow("GET /a")).toThrow("Malformed endpoint row");
    expect(parseEndpointRows(["", "DELETE /a pkg.a.delete"])).toHaveLength(1);
  });

  test("derives path parameter names in template order", () => {
    expect(pathParamNames("/a/{x}/b/{y}/c")).toEqual(["x", "y"]);
    expect(pathParamNames("/a/b")).toEqual([]);
  });

  test("derives camelCase methods and snake_case tool names", () => {
    expect(methodName("androidenterprise.users.get")).toBe("androidenterpriseUsersGet");
    expect(methodName("single")).toBe("single");
    expect(methodName("!!!")).toBe("operation");
    expect(toolName("androidenterprise.users.get")).toBe("androidenterprise_users_get");
  });
});

describe("generated operation surface", () => {
  test("every endpoint has a client method and a unique key", () => {
    const client = createClient() as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof client[methodName(endpoint.operationId)]).toBe("function");
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("routes body-only, query-only and path-only arguments to the right parts", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch, accessToken: "tok" });
    await client.androidenterpriseEnterprisesSetAccount("ent-1", { primaryEmail: "a@example.test" });
    await client.androidenterpriseProductsList("ent-1", { maxResults: 2 });
    await client.androidenterpriseWebappsDelete("ent-1", "web-1");
    expect(recorder.urls[0]?.pathname).toBe("/androidenterprise/v1/enterprises/ent-1/account");
    expect(JSON.parse(recorder.bodies[0] ?? "{}")).toEqual({ primaryEmail: "a@example.test" });
    expect(recorder.urls[1]?.searchParams.get("maxResults")).toBe("2");
    expect(recorder.bodies[1]).toBe("");
    expect(recorder.urls[2]?.pathname).toBe("/androidenterprise/v1/enterprises/ent-1/webApps/web-1");
  });

  test("a missing path argument is reported as a missing path parameter", async () => {
    const recorder = recordingFetch();
    const client = new OrchidClient({ fetch: recorder.fetch });
    await expect(client.androidenterpriseWebappsGet("ent-1")).rejects.toThrow("Missing path parameter: webAppId");
    expect(recorder.urls).toHaveLength(0);
  });
});
