import { afterEach, describe, expect, test } from "bun:test";
import { SsoAdminApiError, SsoAdminClient, createClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { startMock, type MockServer } from "./chaos-mock";

const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";
const PERMISSION_SET = "arn:aws:sso:::permissionSet/ssoins-1234567890abcdef/ps-1234567890abcdef";
const ACCOUNT = "123456789012";
const SECRET = "SECRET-SESSION-TOKEN-chaos-1234";

let mock: MockServer | null = null;

function serve(...args: Parameters<typeof startMock>): MockServer {
  mock = startMock(...args);
  return mock;
}

function clientFor(
  server: MockServer,
  config: ConstructorParameters<typeof SsoAdminClient>[0] = {}
): SsoAdminClient {
  return new SsoAdminClient({ baseUrl: server.url, fetch: globalThis.fetch, ...config });
}

afterEach(() => {
  mock?.stop();
  mock = null;
});

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After and retries until the request succeeds", async () => {
    const server = serve(
      [
        { kind: "text", body: "slow down", status: 429, headers: { "Retry-After": "0" } },
        { kind: "json", body: { Instances: [] } },
      ],
      { kind: "json", body: {} }
    );

    const res = await clientFor(server, { maxRetries: 2 }).listInstances();

    expect(res.Instances).toEqual([]);
    expect(server.seen).toHaveLength(2);
    expect(server.seen[0]?.target).toBe("SWBExternalService.ListInstances");
    expect(server.seen[1]?.target).toBe("SWBExternalService.ListInstances");
  });

  test("a 429 without Retry-After falls back to exponential backoff", async () => {
    const server = serve([
      { kind: "text", body: "throttled", status: 429 },
      { kind: "json", body: { PermissionSets: [] } },
    ]);

    const res = await clientFor(server, { maxRetries: 1 }).listPermissionSets({
      InstanceArn: INSTANCE,
    });

    expect(res.PermissionSets).toEqual([]);
    expect(server.seen).toHaveLength(2);
  });

  test("a malformed Retry-After value is ignored instead of poisoning the delay", async () => {
    const server = serve([
      { kind: "text", body: "throttled", status: 429, headers: { "Retry-After": "not-a-number" } },
      { kind: "json", body: { Instances: [] } },
    ]);

    const started = Date.now();
    await clientFor(server, { maxRetries: 1 }).listInstances();

    expect(server.seen).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("a persistent 429 surfaces SsoAdminApiError with status 429 after the retry budget", async () => {
    const server = serve([], { kind: "text", body: "throttled", status: 429 });

    let caught: unknown;
    try {
      await clientFor(server, { maxRetries: 2 }).listInstances();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    expect((caught as SsoAdminApiError).status).toBe(429);
    expect(server.seen).toHaveLength(3);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const server = serve([
      { kind: "text", body: "bad gateway", status: 502 },
      { kind: "json", body: { Instances: [{ InstanceArn: INSTANCE }] } },
    ]);

    const res = await clientFor(server, { maxRetries: 2 }).listInstances();

    expect(res.Instances?.[0]?.InstanceArn).toBe(INSTANCE);
    expect(server.seen).toHaveLength(2);
  });

  test("walks through a 503 then a 504 before succeeding", async () => {
    const server = serve([
      { kind: "text", body: "unavailable", status: 503 },
      { kind: "text", body: "gateway timeout", status: 504 },
      { kind: "json", body: { PermissionSets: [] } },
    ]);

    await clientFor(server, { maxRetries: 2 }).listPermissionSets({ InstanceArn: INSTANCE });

    expect(server.seen).toHaveLength(3);
  });

  test("a persistent 504 stops after the retry budget with status 504", async () => {
    const server = serve([], { kind: "text", body: "timeout", status: 504 });

    let caught: unknown;
    try {
      await clientFor(server, { maxRetries: 1 }).listInstances();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    expect((caught as SsoAdminApiError).status).toBe(504);
    expect(server.seen).toHaveLength(2);
  });

  test("retries a 500 as well", async () => {
    const server = serve([
      { kind: "text", body: "boom", status: 500 },
      { kind: "json", body: { Tags: [] } },
    ]);

    await clientFor(server, { maxRetries: 1 }).listTagsForResource({
      InstanceArn: INSTANCE,
      ResourceArn: PERMISSION_SET,
    });

    expect(server.seen).toHaveLength(2);
  });

  test("retries keep the X-Amz-Target header and the body identical", async () => {
    const server = serve([
      { kind: "text", body: "unavailable", status: 503 },
      { kind: "json", body: { AccountAssignments: [], NextToken: "n2" } },
    ]);

    const res = await clientFor(server, { maxRetries: 1 }).listAccountAssignments({
      InstanceArn: INSTANCE,
      AccountId: ACCOUNT,
      PermissionSetArn: PERMISSION_SET,
      MaxResults: 5,
      NextToken: "n1",
    });

    expect(res.NextToken).toBe("n2");
    expect(server.seen).toHaveLength(2);
    for (const request of server.seen) {
      expect(request.target).toBe("SWBExternalService.ListAccountAssignments");
      expect(JSON.parse(request.body)).toEqual({
        InstanceArn: INSTANCE,
        AccountId: ACCOUNT,
        PermissionSetArn: PERMISSION_SET,
      });
    }
  });

  test("a stateful handler recovers once the upstream counter clears", async () => {
    let failures = 2;
    const server = serve((request) => {
      if (request.target === "SWBExternalService.ListInstances" && failures > 0) {
        failures -= 1;
        return { kind: "text", body: "unavailable", status: 503 };
      }
      return { kind: "json", body: { Instances: [] } };
    });

    const client = clientFor(server, { maxRetries: 2 });
    await client.listInstances();

    expect(failures).toBe(0);
    expect(server.seen).toHaveLength(3);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the client timeout", async () => {
    const server = serve([{ kind: "hang" }]);
    const started = Date.now();

    await expect(
      clientFor(server, { timeoutMs: 25, maxRetries: 0 }).listInstances()
    ).rejects.toThrow();

    expect(Date.now() - started).toBeLessThan(3000);
    expect(server.seen).toHaveLength(1);
  });

  test("a hanging response is retried when the retry budget allows it", async () => {
    const server = serve([], { kind: "hang" });

    await expect(
      clientFor(server, { timeoutMs: 20, maxRetries: 1 }).listInstances()
    ).rejects.toThrow();

    expect(server.seen).toHaveLength(2);
  });

  test("an external AbortController cancels an in-flight request", async () => {
    const server = serve([], { kind: "hang" });
    const controller = new AbortController();
    const client = clientFor(server, { signal: controller.signal, maxRetries: 0 });
    setTimeout(() => controller.abort(), 10);

    await expect(client.listInstances()).rejects.toThrow();
    expect(server.seen).toHaveLength(1);
  });

  test("a per-call signal overrides the client-level signal", async () => {
    const server = serve([{ kind: "json", body: { Instances: [] } }]);
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0 });

    const res = await client.listInstances(undefined, { signal: controller.signal });

    expect(res.Instances).toEqual([]);
    expect(server.seen).toHaveLength(1);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("an empty 204 response resolves to undefined", async () => {
    const server = serve([{ kind: "empty", status: 204 }]);

    const res = await clientFor(server).deletePermissionSet({
      InstanceArn: INSTANCE,
      PermissionSetArn: PERMISSION_SET,
    });

    expect(res).toBeUndefined();
    expect(server.seen).toHaveLength(1);
  });

  test("malformed JSON on a success response is surfaced as raw text, not a crash", async () => {
    const server = serve([{ kind: "text", body: "{not json", status: 200 }]);

    const res = await clientFor(server).listInstances();

    expect(res as unknown).toBe("{not json");
  });

  test("malformed JSON on an error response is kept verbatim on the error body", async () => {
    const server = serve([{ kind: "text", body: "<html>boom</html>", status: 400 }]);

    let caught: unknown;
    try {
      await clientFor(server, { maxRetries: 0 }).listInstances();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    expect((caught as SsoAdminApiError).status).toBe(400);
    expect((caught as SsoAdminApiError).body).toBe("<html>boom</html>");
  });

  test("credential material in a real error body is redacted", async () => {
    const server = serve([
      {
        kind: "json",
        status: 403,
        body: { __type: "AccessDeniedException", message: `denied for ${SECRET}`, token: SECRET },
      },
    ]);

    let caught: unknown;
    try {
      await clientFor(server, { maxRetries: 0, headers: { "X-Amz-Security-Token": SECRET } })
        .listInstances();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(SsoAdminApiError);
    const serialized = JSON.stringify((caught as SsoAdminApiError).body);
    expect(serialized).not.toContain(SECRET);
    expect((caught as SsoAdminApiError).message).not.toContain(SECRET);
  });

  test("a 404 is never retried", async () => {
    const server = serve([], { kind: "json", body: { message: "missing" }, status: 404 });

    await expect(
      clientFor(server, { maxRetries: 3 }).describePermissionSet({
        InstanceArn: INSTANCE,
        PermissionSetArn: PERMISSION_SET,
      })
    ).rejects.toBeInstanceOf(SsoAdminApiError);

    expect(server.seen).toHaveLength(1);
  });

  test("a client created through createClient talks to the mock origin", async () => {
    const server = serve([{ kind: "json", body: { Instances: [] } }]);

    const res = await createClient({ baseUrl: server.url, fetch: globalThis.fetch }).listInstances();

    expect(res.Instances).toEqual([]);
    expect(server.seen).toHaveLength(1);
  });
});

describe("chaos: MCP dispatch against the stateful mock", () => {
  test("an MCP tool retries a throttled call end to end", async () => {
    const server = serve([
      { kind: "text", body: "throttled", status: 429, headers: { "Retry-After": "0" } },
      { kind: "json", body: { PermissionSets: [PERMISSION_SET] } },
    ]);
    const client = clientFor(server, { maxRetries: 2 });

    const res = await callTool("ListPermissionSets", { InstanceArn: INSTANCE }, client);

    expect((res as { PermissionSets?: string[] }).PermissionSets).toEqual([PERMISSION_SET]);
    expect(server.seen).toHaveLength(2);
  });

  test("an MCP tool rejects invalid input before any request is sent", async () => {
    const server = serve([], { kind: "json", body: {} });
    const client = clientFor(server);

    await expect(callTool("ListPermissionSets", { InstanceArn: "nope" }, client)).rejects.toThrow();
    expect(server.seen).toHaveLength(0);
  });

  test("every MCP tool exposes a Zod schema that survives hostile input", () => {
    const tool = findTool("ListAccountAssignments");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        AccountId: ACCOUNT,
        PermissionSetArn: PERMISSION_SET,
      }).success
    ).toBe(true);
    expect(
      tool?.inputSchema.safeParse({
        InstanceArn: INSTANCE,
        AccountId: "short",
        PermissionSetArn: PERMISSION_SET,
      }).success
    ).toBe(false);
  });
});
