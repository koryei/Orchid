import { OrchidClient } from "../src/client";

const client = new OrchidClient({ baseUrl: "https://apimService1.management.azure-api.net" });
const template = "/loggers/{loggerid}";
const params = { loggerid: "loggerId" };
const query = { "api-version": client.apiVersion };

const iterations = 20_000;

for (let warmup = 0; warmup < 5_000; warmup += 1) {
  client.buildUrl(client.expandPath(template, params), query);
}

let sink = 0;
const started = performance.now();
for (let index = 0; index < iterations; index += 1) {
  sink += client.buildUrl(client.expandPath(template, params), query).href.length;
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations, sink }));
