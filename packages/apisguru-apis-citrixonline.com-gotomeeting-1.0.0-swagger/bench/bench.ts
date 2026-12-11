/**
 * Deterministic micro-benchmark for the GoToMeeting SDK + MCP dispatch path.
 *
 * Runs at least 10000 real dispatches through the SDK client (against an
 * in-memory fetch, so no sockets are involved) and through the MCP tool layer,
 * then prints the measured throughput as the last line:
 *   {"opsPerSec": 123456, "iterations": 10000}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const fakeFetch: FetchLike = async (_input, init) => {
  const method = init?.method ?? "GET";
  if (method === "DELETE" || method === "PUT") {
    return new Response(null, { status: 204 });
  }
  if (method === "POST") {
    return new Response(JSON.stringify([{ meetingid: 1, joinURL: "https://global.gotomeeting.com/join/1" }]), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify([
      { groupkey: 1, groupName: "Support", parentKey: 1, status: "active", numOrganizers: 3 },
    ]),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};

const client = new OrchidClient({
  baseUrl: "https://api.citrixonline.com/G2M/rest",
  accessToken: "bench-token",
  fetch: fakeFetch,
  maxRetries: 0,
  timeoutMs: 60_000,
});

const server = createMcpServer(client);
const meetingBody = {
  subject: "Bench sync",
  starttime: "2015-07-01T22:00:00Z",
  endtime: "2015-07-01T23:00:00Z",
  passwordrequired: false,
  conferencecallinfo: "PSTN",
  timezonekey: "",
  meetingtype: "scheduled" as const,
};

async function dispatchSdk(index: number): Promise<void> {
  switch (index % 6) {
    case 0:
      await client.getGroups();
      return;
    case 1:
      await client.getMeeting({ meetingId: index });
      return;
    case 2:
      await client.getOrganizerUpcomingMeetings({ organizerKey: index });
      return;
    case 3:
      await client.getOrganizers({ email: "a@b.test" });
      return;
    case 4:
      await client.createMeeting({ body: meetingBody });
      return;
    default:
      await client.deleteMeeting({ meetingId: index });
      return;
  }
}

const MCP_CALLS: readonly { name: string; input: unknown }[] = [
  { name: "get_groups", input: {} },
  { name: "get_meeting", input: { meetingId: 5 } },
  { name: "get_organizer_upcoming_meetings", input: { organizerKey: 6 } },
  { name: "get_organizers", input: { email: "a@b.test" } },
  { name: "create_meeting", input: { body: meetingBody } },
  { name: "delete_meeting", input: { meetingId: 7 } },
];

async function run(): Promise<void> {
  for (let index = 0; index < 500; index += 1) {
    await dispatchSdk(index);
    const call = MCP_CALLS[index % MCP_CALLS.length];
    await server.callTool(call.name, call.input);
  }

  const started = performance.now();
  let iterations = 0;
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatchSdk(index);
    const call = MCP_CALLS[index % MCP_CALLS.length];
    const result = await server.callTool(call.name, call.input);
    if (result.isError === true) {
      throw new Error(`MCP dispatch failed for ${call.name}`);
    }
    iterations += 1;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
