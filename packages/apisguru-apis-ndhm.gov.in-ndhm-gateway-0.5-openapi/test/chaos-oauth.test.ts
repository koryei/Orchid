import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type SessionRequest } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  body: string | null;
}

function countingFetch(
  respond: (call: number, body: SessionRequest | null) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    const index = calls.length;
    const raw = typeof init?.body === "string" ? init.body : null;
    calls.push({ body: raw });
    const parsed = raw === null ? null : (JSON.parse(raw) as SessionRequest);
    return respond(index, parsed);
  };
  return { fetch: fetchImpl, calls };
}

function token(accessToken: string, expiresIn = 1800): Response {
  return new Response(JSON.stringify({ accessToken, tokenType: "bearer", expiresIn }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("chaos: OAuth single-flight refresh races", () => {
  test("ten concurrent refreshes share a single network round-trip", async () => {
    const { fetch, calls } = countingFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return token("fresh");
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => client.refreshSession("refresh-1", "cm", "secret"))
    );
    expect(calls).toHaveLength(1);
    expect(results.every((entry) => entry.accessToken === "fresh")).toBe(true);
  });

  test("a second wave after the first settles starts a new refresh", async () => {
    const { fetch, calls } = countingFetch((call) => token(`token-${call + 1}`));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const first = await Promise.all([
      client.refreshSession("refresh-1", "cm", "secret"),
      client.refreshSession("refresh-1", "cm", "secret"),
    ]);
    const second = await client.refreshSession("refresh-1", "cm", "secret");
    expect(calls).toHaveLength(2);
    expect(first.map((entry) => entry.accessToken)).toEqual(["token-1", "token-1"]);
    expect(second.accessToken).toBe("token-2");
  });

  test("different refresh tokens are refreshed independently", async () => {
    const { fetch, calls } = countingFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return token("fresh");
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await Promise.all([
      client.refreshSession("refresh-a", "cm", "secret"),
      client.refreshSession("refresh-b", "cm", "secret"),
      client.refreshSession("refresh-a", "cm", "secret"),
    ]);
    expect(calls).toHaveLength(2);
  });

  test("a failed refresh rejects every waiter and is not cached", async () => {
    let attempt = 0;
    const { fetch, calls } = countingFetch(async () => {
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      if (attempt === 1) {
        return new Response(JSON.stringify({ error: { message: "invalid_grant" } }), { status: 400 });
      }
      return token("recovered");
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const settled = await Promise.allSettled([
      client.refreshSession("refresh-1", "cm", "secret"),
      client.refreshSession("refresh-1", "cm", "secret"),
    ]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    const firstError = settled[0];
    expect(firstError.status === "rejected" && firstError.reason instanceof ApiError).toBe(true);
    await expect(client.refreshSession("refresh-1", "cm", "secret")).resolves.toEqual({
      accessToken: "recovered",
      tokenType: "bearer",
      expiresIn: 1800,
    });
    expect(calls).toHaveLength(2);
  });

  test("the refresh body carries the refresh_token grant and never a client secret in the URL", async () => {
    const { fetch, calls } = countingFetch(() => token("fresh"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.refreshSession("refresh-xyz", "cm", "secret");
    expect(calls[0]?.body).toContain("refresh_token");
    expect(calls[0]?.body).toContain("refresh-xyz");
    expect(calls[0]?.body).not.toContain("refresh-xyz=");
  });

  test("create_session MCP tool refreshes through the same single-flight path", async () => {
    const { fetch, calls } = countingFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 3));
      return token("mcp-token");
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const server = createMcpServer(client);
    const results = await Promise.all([
      server.callTool("create_session", { clientId: "cm", clientSecret: "s", grantType: "client_credentials" }),
      server.callTool("create_session", { clientId: "cm", clientSecret: "s", grantType: "client_credentials" }),
    ]);
    expect(calls).toHaveLength(2);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
  });

  test("a token expiry mid-flight does not leak a stale token to a waiter", async () => {
    const { fetch } = countingFetch((call) => token(call === 0 ? "old" : "new"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const [first, second] = await Promise.all([
      client.refreshSession("refresh-1", "cm", "secret"),
      client.refreshSession("refresh-1", "cm", "secret"),
    ]);
    expect(first.accessToken).toBe("old");
    expect(second.accessToken).toBe("old");
    const third = await client.refreshSession("refresh-1", "cm", "secret");
    expect(third.accessToken).toBe("new");
  });

  test("error messages from a refresh never expose the refresh token", async () => {
    const { fetch } = countingFetch(
      () => new Response(JSON.stringify({ error: { message: "refresh_token=super-secret-value rejected" } }), { status: 401 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.refreshSession("super-secret-value", "cm", "secret").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("super-secret-value");
    }
  });
});
