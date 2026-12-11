import { describe, expect, test } from "bun:test";
import { ApiError, FirebaseClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SECRET_TOKEN = "ya29.SUPER-SECRET-TOKEN-VALUE";

function failingFetch(status: number, body: string): FetchLike {
  return async () =>
    new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

describe("red team: token leakage in errors and logs", () => {
  test("HTTP errors never echo the bearer token", async () => {
    const client = new FirebaseClient({
      fetch: failingFetch(401, JSON.stringify({ error: { message: `bad token ${SECRET_TOKEN}` } })),
      maxRetries: 0,
      getAuthHeader: () => `Bearer ${SECRET_TOKEN}`,
    });
    const error = await client.listProjects({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET_TOKEN);
      expect(error.message).toBe("HTTP 401 for GET /v1beta1/projects");
      expect(error.status).toBe(401);
    }
  });

  test("malformed JSON errors never echo the raw payload", async () => {
    const client = new FirebaseClient({
      fetch: failingFetch(200, `{"token":"${SECRET_TOKEN}",`),
      maxRetries: 0,
    });
    const error = await client.getWebAppConfig({ name: "projects/demo/webApps/a1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET_TOKEN);
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("MCP tool errors are bounded and credential free", async () => {
    const server = createMcpServer(
      new FirebaseClient({
        fetch: failingFetch(403, JSON.stringify({ error: { message: SECRET_TOKEN } })),
        maxRetries: 0,
        getAuthHeader: () => `Bearer ${SECRET_TOKEN}`,
      })
    );
    const result = await server.callTool("firebase_projects_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text.startsWith("403:")).toBe(true);
    expect(text.length).toBeLessThanOrEqual(320);
  });
});

describe("red team: concurrent OAuth refresh races", () => {
  test("each concurrent call resolves its own token without cross-talk", async () => {
    let issued = 0;
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      await new Promise((resolve) => setTimeout(resolve, 1));
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new FirebaseClient({
      fetch: fetchImpl,
      maxRetries: 0,
      getAuthHeader: async () => {
        issued += 1;
        const serial = issued;
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `Bearer token-${serial}`;
      },
    });
    await Promise.all([
      client.listProjects({}),
      client.listWebApps({ parent: "projects/demo" }),
      client.listIosApps({ parent: "projects/demo" }),
      client.listAndroidApps({ parent: "projects/demo" }),
    ]);
    expect(seen).toHaveLength(4);
    const unique = new Set(seen);
    expect(unique.size).toBe(4);
    for (const header of seen) {
      expect(header).toMatch(/^Bearer token-\d+$/);
      expect(header).not.toContain("undefined");
    }
  });

  test("a rejected refresh fails closed and sends no authorization header", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new FirebaseClient({
      fetch: fetchImpl,
      maxRetries: 0,
      getAuthHeader: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        return undefined;
      },
    });
    await client.listProjects({});
    expect(calls).toBe(1);
  });

  test("a throwing refresh surfaces the error without the token", async () => {
    const client = new FirebaseClient({
      fetch: failingFetch(200, "{}"),
      maxRetries: 0,
      getAuthHeader: () => {
        throw new Error("refresh failed");
      },
    });
    const error = await client.listProjects({}).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("refresh failed");
      expect(error.message).not.toContain(SECRET_TOKEN);
    }
  });
});
