/**
 * Stateful chaos mock HTTP suite: rate limits, transient outages, malformed
 * and empty bodies.
 *
 * A local scripted transport changes its behaviour per request so the retry,
 * backoff and error-surfacing paths of the SDK are exercised end to end.
 */
import { describe, expect, test } from "bun:test";
import { MigrationHubOrchestratorApiError, MigrationHubOrchestratorClient } from "../src/client";
import { callTool } from "../src/mcp";
import { ARN, BASE, WORKFLOW, callAt, json, mockFetch, text } from "./support";

function client(
  fetchImpl: typeof globalThis.fetch,
  maxRetries = 2
): MigrationHubOrchestratorClient {
  return new MigrationHubOrchestratorClient({ fetch: fetchImpl, maxRetries });
}

describe("chaos: 429 rate limits", () => {
  test("honours Retry-After before retrying the request", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? text("slow down", 429, { "Retry-After": "0.2" })
        : json({ id: WORKFLOW, status: "STARTING" })
    );
    const started = Date.now();

    const res = await client(fetch).startWorkflow(WORKFLOW);

    expect(res.status).toBe("STARTING");
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(150);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(
      "MigrationHubOrchestrator.StartWorkflow"
    );
  });

  test("retries twice on repeated 429 then surfaces the API error", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "rate exceeded" }, 429, { "Retry-After": "0" })
    );

    let caught: unknown;
    try {
      await client(fetch, 2).listWorkflows();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MigrationHubOrchestratorApiError);
    expect((caught as MigrationHubOrchestratorApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("falls back to linear backoff when Retry-After is not a number", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index < 2 ? text("later", 429, { "Retry-After": "soon" }) : json({ plugins: [] })
    );

    const res = await client(fetch, 2).listPlugins();

    expect(res.plugins).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  test("a 429 with no Retry-After still recovers within maxRetries", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? text("throttled", 429) : json({ nextToken: "t2", plugins: [] })
    );

    const res = await client(fetch, 1).listPlugins();

    expect(res.nextToken).toBe("t2");
    expect(calls).toHaveLength(2);
  });

  test("zero retries surfaces the throttle on the first attempt", async () => {
    const { fetch, calls } = mockFetch(() => text("throttled", 429, { "Retry-After": "0" }));

    await expect(client(fetch, 0).listPlugins()).rejects.toBeInstanceOf(
      MigrationHubOrchestratorApiError
    );
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [500, 502, 503, 504]) {
    test(`retries a ${status} and then succeeds`, async () => {
      const { fetch, calls } = mockFetch((_call, index) =>
        index === 0 ? text("outage", status) : json({ id: WORKFLOW, status: "IN_PROGRESS" })
      );

      const res = await client(fetch, 1).getWorkflow(WORKFLOW);

      expect(res.status).toBe("IN_PROGRESS");
      expect(calls).toHaveLength(2);
      expect(callAt(calls, 0).url).toBe(`${BASE}/migrationworkflow/${WORKFLOW}`);
    });
  }

  test("walks through a 503 then a 502 then a 504 before succeeding", async () => {
    const sequence = [503, 502, 504];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = sequence[index];
      return status === undefined ? json({ plugins: [{ pluginId: "p-1" }] }) : text("down", status);
    });

    const res = await client(fetch, 3).listPlugins();

    expect(res.plugins?.[0]?.pluginId).toBe("p-1");
    expect(calls).toHaveLength(4);
  });

  test("exhausting the retry budget on 503 raises an API error with the body", async () => {
    const { fetch } = mockFetch(() => json({ __type: "InternalServerError", message: "boom" }, 503));

    let caught: unknown;
    try {
      await client(fetch, 1).getTemplate("tpl-1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MigrationHubOrchestratorApiError);
    expect((caught as MigrationHubOrchestratorApiError).status).toBe(503);
    expect(((caught as MigrationHubOrchestratorApiError).body as { message?: string }).message).toBe(
      "boom"
    );
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() => text("missing", 404));

    await expect(client(fetch, 3).getWorkflow(WORKFLOW)).rejects.toMatchObject({ status: 404 });
    expect(calls).toHaveLength(1);
  });

  test("does not retry a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));

    await expect(client(fetch, 3).listTemplates()).rejects.toBeInstanceOf(
      MigrationHubOrchestratorApiError
    );
    expect(calls).toHaveLength(1);
  });

  test("a retryable status followed by a 403 stops retrying", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? text("down", 502) : json({ message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await client(fetch, 3).deleteWorkflow(WORKFLOW);
    } catch (error) {
      caught = error;
    }

    expect((caught as MigrationHubOrchestratorApiError).status).toBe(403);
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on success is returned as raw text", async () => {
    const { fetch } = mockFetch(() => text("{broken json", 200));

    const res: unknown = await client(fetch).getWorkflow(WORKFLOW);

    expect(res).toBe("{broken json");
  });

  test("a truncated stream chunk is returned verbatim as text", async () => {
    const body = '{"id":"wf-1234abcd","status":"IN_PROG';
    const { fetch } = mockFetch(() => new Response(body, { status: 200 }));

    const res: unknown = await client(fetch).getWorkflow(WORKFLOW);

    expect(res).toBe(body);
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));

    const res = await client(fetch).deleteWorkflowStepGroup("sg-1", { workflowId: WORKFLOW });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));

    expect(await client(fetch).tagResource(ARN, { tags: { team: "migration" } })).toBeUndefined();
  });

  test("malformed JSON on an error status keeps the raw text as the error body", async () => {
    const { fetch } = mockFetch(() => text("<html>gateway</html>", 400));

    let caught: unknown;
    try {
      await client(fetch).getWorkflow(WORKFLOW);
    } catch (error) {
      caught = error;
    }

    expect((caught as MigrationHubOrchestratorApiError).body).toBe("<html>gateway</html>");
  });

  test("a JSON null body is tolerated", async () => {
    const { fetch } = mockFetch(() => json(null));

    const res: unknown = await client(fetch).getWorkflow(WORKFLOW);

    expect(res).toBeNull();
  });

  test("a prototype-polluting response body is sanitised", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":true},"id":"wf-1"}', { status: 200 })
    );

    const res = await client(fetch).getWorkflow(WORKFLOW);

    expect(Object.keys(res)).toEqual(["id"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("chaos: MCP handlers under failure", () => {
  test("an MCP tool surfaces the retried API error", async () => {
    const { fetch, calls } = mockFetch(() => text("down", 503));

    await expect(
      callTool(
        "GetWorkflow",
        { id: WORKFLOW },
        new MigrationHubOrchestratorClient({ fetch, maxRetries: 1 })
      )
    ).rejects.toBeInstanceOf(MigrationHubOrchestratorApiError);
    expect(calls).toHaveLength(2);
  });

  test("an MCP tool returns undefined for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));

    const res = await callTool(
      "DeleteWorkflowStep",
      { id: "st-1", stepGroupId: "sg-1", workflowId: WORKFLOW },
      new MigrationHubOrchestratorClient({ fetch })
    );

    expect(res).toBeUndefined();
  });
});
