import { describe, expect, test } from "bun:test";
import { HardenedOrchidClient, createHardenedClient, type FetchLike } from "../src/index";
import { assertSafeBaseUrl, assertSafeJson, assertSafePathSegment } from "../src/security";
import { PROJECT_PARAMS, PROJECT_PATH } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET" });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Attacker-controlled JSON, built without any type suppression. */
const hostile = (text: string): Record<string, unknown> =>
  JSON.parse(text) as Record<string, unknown>;

describe("red-team: SSRF / origin override", () => {
  test("absolute URL paths and foreign-origin base URLs are refused", () => {
    const client = createHardenedClient();
    expect(() => client.buildUrl("https://attacker.test/collect")).toThrow(
      "Refusing absolute URL in endpoint path"
    );
    expect(() => client.buildUrl("//attacker.test/collect")).toThrow(
      "Refusing foreign origin path"
    );
    expect(() => client.buildUrl("/\\attacker.test/collect")).toThrow(
      "Refusing foreign origin path"
    );
    expect(() => new HardenedOrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new HardenedOrchidClient({ baseUrl: "https://user:pw@attacker.test" })).toThrow(
      "Refusing credentials embedded in the base URL"
    );
    expect(() => assertSafeBaseUrl("gopher://attacker.test")).toThrow("Unsupported protocol");
  });

  test("requests always stay on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new HardenedOrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.operationsList();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
  });
});

describe("red-team: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", () => {
    const hostileSegments = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "..\\other",
      "name/../../providers",
      "name%2F..%2F..",
      "%252e%252e%252f",
      "a\u0000b",
      ".",
      "..",
    ];
    for (const segment of hostileSegments) {
      expect(() => assertSafePathSegment(segment)).toThrow();
    }
    expect(() => assertSafePathSegment("project01")).not.toThrow();
  });

  test("traversal in a path parameter never reaches the network", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "x" }));
    const client = new HardenedOrchidClient({ fetch });
    await expect(
      client.invoke("Solutions_GetSolution", {
        ...PROJECT_PARAMS,
        solutionName: "../../subscriptions/other",
      })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("legitimate names are still encoded exactly once", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "s" }));
    const client = new HardenedOrchidClient({ fetch });
    await client.invoke("Solutions_GetSolution", {
      ...PROJECT_PARAMS,
      solutionName: "my solution",
    });
    expect(calls[0]?.url.pathname).toBe(`${PROJECT_PATH}/solutions/my%20solution`);
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor.prototype payloads are refused", () => {
    expect(() => assertSafeJson(hostile('{"__proto__":{"polluted":1}}'))).toThrow(
      'forbidden key "__proto__"'
    );
    expect(() =>
      assertSafeJson(hostile('{"constructor":{"prototype":{"polluted":1}}}'))
    ).toThrow('forbidden key "constructor"');
    expect(() => assertSafeJson(hostile('{"a":[{"prototype":{"x":1}}]}'))).toThrow(
      'forbidden key "prototype"'
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("poisoned bodies are rejected before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new HardenedOrchidClient({ fetch });
    await expect(
      client.invoke("MigrateProjects_PutMigrateProject", {
        ...PROJECT_PARAMS,
        body: hostile('{"tags":{"__proto__":{"admin":true}}}'),
      })
    ).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
  });
});
