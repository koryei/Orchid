import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startMockServer, type MockServer } from "./mock-server";

const SUB_ID = "6393a73f-8d55-47ef-b6dd-179b3e0c7910";
const RESOURCE_GROUP = "abgoyal-westEurope";
const PROJECT = "abgoyalWEselfhostb72bproject";
const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;
const PROJECT_BODY = { id: "project-id", name: PROJECT, location: "westeurope" };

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("chaos: OAuth refresh races", () => {
  test("eight concurrent requests share exactly one refresh", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    let refreshes = 0;
    const racing = client({
      accessToken: async () => {
        refreshes += 1;
        await delay(10);
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => racing.getProject(PROJECT_PARAMS)));
    expect(refreshes).toBe(1);
    expect(server.requests).toHaveLength(8);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("the single-flight slot is released once the refresh settles", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    let refreshes = 0;
    const rotating = client({
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await rotating.getProject(PROJECT_PARAMS);
    await rotating.getProject(PROJECT_PARAMS);
    await rotating.getProject(PROJECT_PARAMS);
    expect(refreshes).toBe(3);
    expect(server.requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
      "Bearer token-3",
    ]);
  });

  test("a rejected refresh is shared by every waiter and never cached", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    let attempts = 0;
    const flaky = client({
      maxRetries: 0,
      accessToken: async () => {
        attempts += 1;
        await delay(5);
        if (attempts === 1) {
          throw new Error("refresh exploded");
        }
        return "token-ok";
      },
    });
    const results = await Promise.allSettled([
      flaky.getProject(PROJECT_PARAMS),
      flaky.getProject(PROJECT_PARAMS),
      flaky.getProject(PROJECT_PARAMS),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(server.requests).toHaveLength(0);
    await expect(flaky.getProject(PROJECT_PARAMS)).resolves.toEqual(PROJECT_BODY);
    expect(attempts).toBe(2);
  });

  test("a stale in-flight refresh can never overwrite a newer token", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    const issued: string[] = [];
    const stale = client({
      accessToken: async () => {
        const index = issued.length + 1;
        issued.push(`token-${index}`);
        await delay(index === 1 ? 30 : 1);
        return `token-${index}`;
      },
    });
    await stale.getProject(PROJECT_PARAMS);
    await stale.getProject(PROJECT_PARAMS);
    expect(issued).toEqual(["token-1", "token-2"]);
    expect(server.requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("a retry after a transient failure resolves the token again", async () => {
    server.script([{ kind: "text", body: "unavailable", status: 503 }, { kind: "json", body: PROJECT_BODY }]);
    let refreshes = 0;
    const retrying = client({
      maxRetries: 1,
      accessToken: () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await retrying.getProject(PROJECT_PARAMS);
    expect(refreshes).toBe(2);
    expect(server.requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("a caller abort during a refresh race stops the request without retrying", async () => {
    server.script([{ kind: "hang", ms: 1_000 }]);
    const controller = new AbortController();
    const aborting = client({
      timeoutMs: 5_000,
      maxRetries: 3,
      accessToken: async () => {
        await delay(10);
        return "token-abort";
      },
    });
    const pending = aborting.getProject(PROJECT_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 25);
    await expect(pending).rejects.toThrow();
    await delay(20);
    expect(server.requests).toHaveLength(1);
  });

  test("the MCP server inherits the SDK's single-flight refresh under concurrency", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    let refreshes = 0;
    const mcp = createMcpServer(
      client({
        accessToken: async () => {
          refreshes += 1;
          await delay(8);
          return "mcp-token";
        },
      })
    );
    const input = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, projectName: PROJECT };
    const results = await Promise.all([
      mcp.callTool("projects_get", input),
      mcp.callTool("projects_get", input),
      mcp.callTool("projects_get", input),
      mcp.callTool("projects_get", input),
    ]);
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(refreshes).toBe(1);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer mcp-token");
    }
  });

  test("a static token never triggers a refresh", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    const staticToken = client({ accessToken: "static-token" });
    await staticToken.getProject(PROJECT_PARAMS);
    await staticToken.getProject(PROJECT_PARAMS);
    expect(server.requests.map((request) => request.headers.get("Authorization"))).toEqual([
      "Bearer static-token",
      "Bearer static-token",
    ]);
  });

  test("no Authorization header is sent when the token resolves empty", async () => {
    server.script([{ kind: "json", body: PROJECT_BODY }]);
    const anonymous = client({ accessToken: async () => "" });
    await anonymous.getProject(PROJECT_PARAMS);
    expect(server.requests[0]?.headers.get("Authorization")).toBeNull();
  });
});
