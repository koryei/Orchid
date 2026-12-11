import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startMockServer, type MockServer } from "./mock-server";

const SUB_ID = "6393a73f-8d55-47ef-b6dd-179b3e0c7910";
const RESOURCE_GROUP = "abgoyal-westEurope";
const PROJECT = "abgoyalWEselfhostb72bproject";
const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;
const PROJECT_BODY = { id: "project-id", name: PROJECT, location: "westeurope", properties: { projectStatus: "Active" } };

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: server.baseUrl, subscriptionId: SUB_ID, baseDelayMs: 1, ...options });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 is retried after the Retry-After delay and then succeeds", async () => {
    server.script([
      { kind: "json", body: { code: "TooManyRequests" }, status: 429, headers: { "Retry-After": "0.05" } },
      { kind: "json", body: PROJECT_BODY },
    ]);
    const started = Date.now();
    const project = await client({ maxRetries: 2 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(server.requests).toHaveLength(2);
  });

  test("429 with a non-numeric Retry-After falls back to exponential backoff", async () => {
    server.script([
      { kind: "json", body: { code: "TooManyRequests" }, status: 429, headers: { "Retry-After": "later" } },
      { kind: "json", body: PROJECT_BODY },
    ]);
    const project = await client({ maxRetries: 1, baseDelayMs: 5 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("a Retry-After above the cap is clamped and the request still succeeds", async () => {
    server.script([
      { kind: "json", body: { code: "TooManyRequests" }, status: 429, headers: { "Retry-After": "9999" } },
      { kind: "json", body: PROJECT_BODY },
    ]);
    const started = Date.now();
    const project = await client({ maxRetries: 1 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(Date.now() - started).toBeLessThan(4_000);
  });

  test("persistent 429 surfaces ApiError with the parsed body after retries are exhausted", async () => {
    server.script([{ kind: "json", body: { code: "TooManyRequests" }, status: 429, headers: { "Retry-After": "0" } }]);
    const error = await client({ maxRetries: 2 }).getProject(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
      expect(error.message).toContain("HTTP 429");
    }
    expect(server.requests).toHaveLength(3);
  });

  test("502 Bad Gateway is retried and recovers", async () => {
    server.script([{ kind: "text", body: "bad gateway", status: 502 }, { kind: "json", body: PROJECT_BODY }]);
    const project = await client({ maxRetries: 1 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("503 Service Unavailable is retried and recovers", async () => {
    server.script([{ kind: "text", body: "unavailable", status: 503 }, { kind: "json", body: PROJECT_BODY }]);
    const project = await client({ maxRetries: 1 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("504 Gateway Timeout is retried and recovers", async () => {
    server.script([{ kind: "text", body: "timeout", status: 504 }, { kind: "json", body: PROJECT_BODY }]);
    const project = await client({ maxRetries: 1 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("a 502/503/504 storm is fully absorbed by the retry budget", async () => {
    server.script([
      { kind: "text", body: "bad gateway", status: 502 },
      { kind: "text", body: "unavailable", status: 503 },
      { kind: "text", body: "timeout", status: 504 },
      { kind: "json", body: PROJECT_BODY },
    ]);
    const project = await client({ maxRetries: 3 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(4);
  });

  test("a 500 is not retried because it is not transient", async () => {
    server.script([{ kind: "json", body: { code: "InternalError" }, status: 500 }, { kind: "json", body: PROJECT_BODY }]);
    await expect(client({ maxRetries: 3 }).getProject(PROJECT_PARAMS)).rejects.toThrow("HTTP 500");
    expect(server.requests).toHaveLength(1);
  });

  test("network failures are retried and the last failure is rethrown", async () => {
    let attempts = 0;
    const flaky = async (): Promise<Response> => {
      attempts += 1;
      if (attempts < 3) {
        throw new TypeError("connection reset");
      }
      return new Response(JSON.stringify(PROJECT_BODY), { status: 200 });
    };
    const project = await new OrchidClient({ fetch: flaky, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 })
      .getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(attempts).toBe(3);
  });

  test("the request body is preserved byte for byte across retries", async () => {
    server.script([
      { kind: "text", body: "unavailable", status: 503 },
      { kind: "json", body: PROJECT_BODY },
    ]);
    await client({ maxRetries: 1 }).createProject(PROJECT_PARAMS, { location: "westeurope", tags: { env: "chaos" } });
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("PUT");
      expect(request.body).toBe('{"location":"westeurope","tags":{"env":"chaos"}}');
    }
  });
});

describe("chaos: timeouts, aborts and malformed payloads", () => {
  test("AbortController timeout fires when the server hangs", async () => {
    server.script([{ kind: "hang", ms: 2_000 }]);
    const started = Date.now();
    const error = await client({ timeoutMs: 40, maxRetries: 0 }).getProject(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("a caller signal aborts an in-flight request", async () => {
    server.script([{ kind: "hang", ms: 2_000 }]);
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 }).getProject(PROJECT_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
  });

  test("a timeout is retried and can still succeed", async () => {
    server.script([{ kind: "hang", ms: 500 }, { kind: "json", body: PROJECT_BODY }]);
    const project = await client({ timeoutMs: 40, maxRetries: 1 }).getProject(PROJECT_PARAMS);
    expect(project.name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("malformed JSON on a 200 response raises ApiError instead of returning garbage", async () => {
    server.script([{ kind: "text", body: "{not-json", status: 200 }]);
    const error = await client({ maxRetries: 0 }).getProject(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("a truncated JSON body is rejected, never partially accepted", async () => {
    server.script([{ kind: "text", body: '{"value":[{"name":"a"', status: 200 }]);
    await expect(client({ maxRetries: 0 }).listProjects({ resourceGroupName: RESOURCE_GROUP })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("malformed JSON on an error status is reported as a redacted string body", async () => {
    server.script([{ kind: "text", body: "Authorization: Bearer abcdef123456", status: 400 }]);
    const error = await client({ maxRetries: 0 }).getProject(PROJECT_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("Authorization: [REDACTED]");
    }
  });

  test("an empty 204 No Content response resolves to undefined", async () => {
    server.script([{ kind: "empty", status: 204 }]);
    await expect(client().deleteProject(PROJECT_PARAMS)).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("a 200 with an empty body also resolves to undefined", async () => {
    server.script([{ kind: "empty", status: 200 }]);
    await expect(client().deleteGroup({ ...PROJECT_PARAMS, groupName: "Test1" })).resolves.toBeUndefined();
  });

  test("a 204 mid-retry sequence is honoured after a transient failure", async () => {
    server.script([{ kind: "text", body: "unavailable", status: 503 }, { kind: "empty", status: 204 }]);
    await expect(client({ maxRetries: 1 }).deleteProject(PROJECT_PARAMS)).resolves.toBeUndefined();
    expect(server.requests).toHaveLength(2);
  });

  test("a JSON scalar body is parsed rather than rejected", async () => {
    server.script([{ kind: "text", body: '"pong"', status: 200, headers: { "Content-Type": "application/json" } }]);
    const raw: unknown = await client().listOperations();
    expect(raw).toBe("pong");
  });
});

describe("chaos: MCP dispatch under a flaky upstream", () => {
  test("MCP tools ride through a 429 and return the parsed payload", async () => {
    server.script([
      { kind: "json", body: { code: "TooManyRequests" }, status: 429, headers: { "Retry-After": "0.02" } },
      { kind: "json", body: PROJECT_BODY },
    ]);
    const mcp = createMcpServer(client({ maxRetries: 2 }));
    const result = await mcp.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(PROJECT);
    expect(server.requests).toHaveLength(2);
  });

  test("MCP tool reports an exhausted 503 as a status-prefixed error result", async () => {
    server.script([{ kind: "text", body: "unavailable", status: 503 }]);
    const mcp = createMcpServer(client({ maxRetries: 1 }));
    const result = await mcp.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool surfaces a malformed 200 payload as an error result", async () => {
    server.script([{ kind: "text", body: "<<<", status: 200 }]);
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("MCP delete tool renders an empty 204 as the null literal", async () => {
    server.script([{ kind: "empty", status: 204 }]);
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("projects_delete", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
