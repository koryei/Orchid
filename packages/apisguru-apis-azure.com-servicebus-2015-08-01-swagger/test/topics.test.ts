import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { NAMESPACE_NAME, RESOURCE_GROUP, RULE, SUB_ID, TOPIC, TOPIC_PATH, TOPIC_RULE_PATH } from "./fixtures";

const NS_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE_NAME,
} as const;

const TOPIC_PARAMS = { ...NS_PARAMS, topicName: TOPIC } as const;
const TOPIC_RULE_PARAMS = { ...TOPIC_PARAMS, authorizationRuleName: RULE } as const;

interface Recorded {
  url: URL;
  method: string;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
    });
    const isDelete = init?.method === "DELETE";
    return new Response(isDelete ? null : JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("topic operations not covered elsewhere", () => {
  test("deleteTopic, listTopicAuthorizationRules and deleteTopicAuthorizationRule route correctly", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.deleteTopic(TOPIC_PARAMS);
    await client.listTopicAuthorizationRules(TOPIC_PARAMS);
    await client.deleteTopicAuthorizationRule(TOPIC_RULE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `DELETE ${TOPIC_PATH}`,
      `GET ${TOPIC_PATH}/authorizationRules`,
      `DELETE ${TOPIC_RULE_PATH}`,
    ]);
    expect(calls.every((call) => call.url.searchParams.get("api-version") === "2015-08-01")).toBe(true);
  });

  test("the topics_delete MCP tool dispatches to the SDK delete and returns a null payload", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("topics_delete", TOPIC_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([`DELETE ${TOPIC_PATH}`]);
  });

  test("an apiVersion override is carried into the query string of every generated method", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, apiVersion: "2015-08-01" });
    await client.listTopicAuthorizationRules(TOPIC_PARAMS, { apiVersion: "2021-05-01-preview" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-05-01-preview");
  });
});
