import { OrchidClient } from "../src/client";

const client = new OrchidClient({ baseUrl: "https://apimService1.management.azure-api.net" });
const template = "/loggers/{loggerid}";
const params = { loggerid: "loggerId" };

const iterations = 20_000;

for (let warmup = 0; warmup < 1_000; warmup += 1) {
  client.buildUrl(client.expandPath(template, params), { "api-version": client.apiVersion });
}

const started = performance.now();
for (let index = 0; index < iterations; index += 1) {
  client.buildUrl(client.expandPath(template, params), { "api-version": client.apiVersion });
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations }));
