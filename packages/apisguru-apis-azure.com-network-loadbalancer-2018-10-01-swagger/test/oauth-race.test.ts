import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { behave, startMock, type ScriptedMock } from "./support/mock-server";

const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg1" };
const LB = { ...PARAMS, loadBalancerName: "lb1" };
const LIST = { value: [{ id: "lb1" }] };

let mock: ScriptedMock;

beforeEach(() => {
  mock = startMock();
});

afterEach(() => {
  mock.stop();
});

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function client(options: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient {
  return new OrchidClient({
    fetch: mock.fetch,
    baseUrl: mock.baseUrl,
    baseDelayMs: 1,
    maxRetries: 0,
    timeoutMs: 2_000,
    ...options,
  });
}

async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => new Error("expected the request to fail"),
    (error: unknown) => error
  );
}

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share exactly one in-flight refresh", async () => {
    mock.script(behave.json(200, LIST));
    const gate = deferred<string>();
    let refreshes = 0;
    const shared = client({
      getToken: () => {
        refreshes += 1;
        return gate.promise;
      },
    });
    const pending = Array.from({ length: 12 }, () => shared.loadBalancersList(PARAMS));
    expect(refreshes).toBe(1);
    gate.resolve("rotated-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(mock.hits).toHaveLength(12);
    for (const hit of mock.hits) {
      expect(hit.authorization).toBe("Bearer rotated-token");
    }
  });

  test("a failed refresh is cleared so the next request retries it", async () => {
    mock.script(behave.json(200, LIST));
    const first = deferred<string>();
    let refreshes = 0;
    const shared = client({
      getToken: () => {
        refreshes += 1;
        if (refreshes === 1) {
          return first.promise;
        }
        return Promise.resolve("second-token");
      },
    });
    const pending = shared.loadBalancersList(PARAMS);
    first.reject(new Error("refresh exploded"));
    expect((await failure(pending)) instanceof Error).toBe(true);
    await shared.loadBalancersList(PARAMS);
    expect(refreshes).toBe(2);
    expect(mock.hits).toHaveLength(1);
    expect(mock.hits[0]?.authorization).toBe("Bearer second-token");
  });

  test("a refresh that resolves undefined sends no Authorization header", async () => {
    mock.script(behave.json(200, LIST));
    await client({ getToken: () => Promise.resolve(undefined) }).loadBalancersList(PARAMS);
    expect(mock.hits[0]?.authorization).toBeNull();
  });

  test("a token containing CRLF is refused before the request is sent", async () => {
    mock.script(behave.json(200, LIST));
    const error = await failure(
      client({ getToken: () => Promise.resolve("token\r\nX-Admin: 1") }).loadBalancersList(PARAMS)
    );
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid control character in header value");
    }
    expect(mock.hits).toHaveLength(0);
  });

  test("the refreshed token is redacted from error messages", async () => {
    mock.script(behave.json(401, { message: "denied" }));
    const secret = "secret-refreshed-token";
    const error = await failure(
      client({ getToken: () => Promise.resolve(secret) }).loadBalancersList(PARAMS)
    );
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
  });

  test("requests after a completed refresh start a new single-flight window", async () => {
    mock.script(behave.json(200, LIST), behave.json(200, LIST));
    let refreshes = 0;
    const shared = client({
      getToken: () => {
        refreshes += 1;
        return Promise.resolve(`token-${refreshes}`);
      },
    });
    await shared.loadBalancersList(PARAMS);
    await shared.loadBalancersList(PARAMS);
    expect(refreshes).toBe(2);
    expect(mock.hits[0]?.authorization).toBe("Bearer token-1");
    expect(mock.hits[1]?.authorization).toBe("Bearer token-2");
  });

  test("an explicit access token is used when no token supplier exists", async () => {
    mock.script(behave.json(200, LIST));
    await client({ accessToken: "static-token" }).loadBalancersList(PARAMS);
    expect(mock.hits[0]?.authorization).toBe("Bearer static-token");
  });
});

describe("chaos: MCP tools under a flaky upstream", () => {
  test("a tool call retries a 503 and returns the payload as text", async () => {
    mock.script(behave.json(503, { message: "unavailable" }), behave.json(200, LIST));
    const server = createMcpServer(client({ maxRetries: 1 }));
    const result = await server.callTool("load_balancers_list", PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST));
    expect(mock.hits).toHaveLength(2);
  });

  test("a tool call reports the HTTP status when the upstream stays down", async () => {
    mock.script(behave.json(502, { message: "bad gateway" }));
    const server = createMcpServer(client({ maxRetries: 0 }));
    const result = await server.callTool("load_balancer_probes_list", LB);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("502:")).toBe(true);
  });

  test("a tool call on a hanging upstream reports a timeout error instead of hanging", async () => {
    mock.script(behave.hang());
    const server = createMcpServer(client({ timeoutMs: 25, maxRetries: 0 }));
    const result = await server.callTool("load_balancers_get", LB);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("a tool call with malformed JSON reports the parse failure", async () => {
    mock.script(behave.text(200, "{broken"));
    const server = createMcpServer(client({ maxRetries: 0 }));
    const result = await server.callTool("load_balancers_list", PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("a delete tool call returning 204 renders a null text block", async () => {
    mock.script(behave.empty(204));
    const server = createMcpServer(client());
    const result = await server.callTool("load_balancers_delete", LB);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tools and invalid input are rejected without touching the network", async () => {
    mock.script(behave.json(200, LIST));
    const server = createMcpServer(client());
    const unknown = await server.callTool("nope_tool", {});
    expect(unknown.isError).toBe(true);
    const invalid = await server.callTool("load_balancers_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    expect(mock.hits).toHaveLength(0);
  });
});
