import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stubFetch(payload: unknown): FetchLike {
  return async () => json(payload);
}

function recordingFetch(urls: string[], bodies: string[]): FetchLike {
  return async (input, init) => {
    urls.push(new URL(String(input)).pathname);
    bodies.push(String(init?.body ?? ""));
    return json({ meta: { httpStatus: "200 - OK" } });
  };
}

describe("MCP wiring", () => {
  test("default server exposes the same catalogue as MCP_TOOLS", () => {
    expect(MCP_SERVER.tools).toHaveLength(MCP_TOOLS.length);
    expect(MCP_SERVER.listTools().map((tool) => tool.name)).toEqual(
      MCP_TOOLS.map((tool) => tool.name)
    );
    expect(MCP_SERVER.name).toBe("apisguru-apis-qualtrics.com-0.2-openapi");
    expect(MCP_SERVER.version).toBe("0.2.0");
  });

  test("generate_distribution_links forwards every option", async () => {
    const urls: string[] = [];
    const bodies: string[] = [];
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(urls, bodies) }));
    const result = await server.callTool("generate_distribution_links", {
      options: {
        surveyId: "SV_1",
        mailingListId: "CG_1",
        linkType: "Individual",
        description: "wave 1",
        expirationDate: "2021-01-21 00:00:00",
        action: "CreateDistribution",
      },
    });
    expect(result.isError).toBeUndefined();
    expect(urls[0]).toBe("/API/v3/distributions");
    expect(JSON.parse(bodies[0] ?? "{}")).toEqual({
      surveyId: "SV_1",
      mailingListId: "CG_1",
      linkType: "Individual",
      description: "wave 1",
      expirationDate: "2021-01-21 00:00:00",
      action: "CreateDistribution",
    });
  });

  test("get_survey rejects an unknown extra property", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: stubFetch({}) }));
    const result = await server.callTool("get_survey", { surveyId: "SV_1", extra: 1 });
    expect(result.isError).toBe(true);
  });

  test("delete_event_subscription calls the eventsubscriptions endpoint", async () => {
    const urls: string[] = [];
    const bodies: string[] = [];
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(urls, bodies) }));
    const deleted = await server.callTool("delete_event_subscription", {
      body: {
        topics: "surveyengine.completedResponse.SV_1",
        publicationUrl: "https://hook.test/1",
      },
    });
    expect(deleted.isError).toBeUndefined();
    expect(urls).toEqual(["/API/v3/eventsubscriptions/"]);
    expect(JSON.parse(bodies[0] ?? "{}")).toEqual({
      topics: "surveyengine.completedResponse.SV_1",
      publicationUrl: "https://hook.test/1",
    });
  });

  test("get_event_subscriptions calls the subscription endpoint", async () => {
    const urls: string[] = [];
    const bodies: string[] = [];
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(urls, bodies) }));
    const fetched = await server.callTool("get_event_subscriptions", {
      subscriptionId: "SUB_9",
    });
    expect(fetched.isError).toBeUndefined();
    expect(urls).toEqual(["/API/v3/eventsubscriptions/SUB_9"]);
  });
});
