import { buildUrl, encodeForm } from "../src/client.js";

const ITERATIONS = 20_000;

function measure(): number {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    buildUrl(
      "https://video.twilio.com",
      "/v1/Rooms/{RoomSid}/Recordings/{Sid}",
      { RoomSid: `RM${i}`, Sid: `RT${i}` },
      { PageSize: 50, Status: "completed" }
    );
    encodeForm({ FriendlyName: `room-${i}`, Trim: true, VideoCodecs: ["VP8", "H264"] });
  }
  return performance.now() - started;
}

const elapsedMs = measure();
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
