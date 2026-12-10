import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type JobStreamListResult } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SCOPE = {
  subscriptionId: "51766542-3ed7-4a72-a187-0c8ab644ddab",
  resourceGroupName: "mygroup",
  automationAccountName: "ContoseAutomationAccount",
};

const STREAM_LIST: JobStreamListResult = {
  value: [{ id: "stream-1", properties: { jobStreamId: "stream-1", streamType: "Output" } }],
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(handler: (url: URL, call: number) => Response): FetchLike {
  let calls = 0;
  return async (input) => {
    calls += 1;
    return handler(new URL(input instanceof Request ? input.url : String(input)), calls);
  };
}

describe("MCP stream and job action tools", () => {
  test("job_stream_list_by_job forwards the filter to the SDK", async () => {
    const seenFilters: (string | null)[] = [];
    const tools = createMcpTools(
      new OrchidClient({
        fetch: mockFetch((url) => {
          seenFilters.push(url.searchParams.get("$filter"));
          return json(STREAM_LIST);
        }),
      })
    );
    const tool = tools.find((entry) => entry.name === "job_stream_list_by_job");
    if (!tool) {
      throw new Error("job_stream_list_by_job tool missing");
    }
    const result = await tool.handler({ ...SCOPE, jobName: "foo", filter: "streamType eq 'Output'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(STREAM_LIST));
    expect(seenFilters).toEqual(["streamType eq 'Output'"]);
  });

  test("job_stream_get requires a jobStreamId", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(STREAM_LIST.value?.[0])) }));
    const tool = tools.find((entry) => entry.name === "job_stream_get");
    if (!tool) {
      throw new Error("job_stream_get tool missing");
    }
    const invalid = await tool.handler({ ...SCOPE, jobName: "foo" });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ ...SCOPE, jobName: "foo", jobStreamId: "stream-1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("stream-1");
  });

  test("job_stop and job_suspend post to their action paths", async () => {
    const paths: string[] = [];
    const tools = createMcpTools(
      new OrchidClient({
        fetch: mockFetch((url) => {
          paths.push(url.pathname);
          return new Response(null, { status: 200 });
        }),
      })
    );
    for (const name of ["job_stop", "job_suspend"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler({ ...SCOPE, jobName: "foo" });
      expect(result.isError).toBeUndefined();
    }
    expect(paths.map((p) => p.split("/").pop())).toEqual(["stop", "suspend"]);
  });

  test("job_get_runbook_content returns the raw script text", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json("get-date")) }));
    const tool = tools.find((entry) => entry.name === "job_get_runbook_content");
    if (!tool) {
      throw new Error("job_get_runbook_content tool missing");
    }
    const result = await tool.handler({ ...SCOPE, jobName: "foo" });
    expect(result.content[0]?.text).toBe("get-date");
  });
});
