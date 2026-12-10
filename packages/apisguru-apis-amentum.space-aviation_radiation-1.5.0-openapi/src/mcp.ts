import { z } from "zod";
import {
  AviationRadiationClient,
  type ClientOptions,
  type DoseResponse,
  type IntensityResponse,
  type RouteDoseResponse,
} from "./client.js";

const cari7Particles = [
  "total",
  "neutron",
  "photon",
  "e-",
  "e+",
  "mu-",
  "mu+",
  "proton",
  "pi-",
  "pi+",
  "deuteron",
  "triton",
  "helion",
  "alpha",
  "Li",
  "Be",
  "B",
  "C",
  "N",
  "O",
  "F",
  "Ne",
  "Na",
  "Mg",
  "Al",
  "Si",
  "P",
  "S",
  "Cl",
  "Ar",
  "K",
  "Ca",
  "Sc",
  "Ti",
  "V",
  "Cr",
  "Mn",
  "Fe",
] as const;

const parmaParticles = ["total", "e-", "e+", "mu+", "mu-", "gamma", "neutron", "proton", "alpha"] as const;

const calendarFields = {
  year: z.number().int().describe("Year in YYYY."),
  month: z.number().int().min(1).max(12).describe("Month in MM."),
  day: z.number().int().min(1).max(31).describe("Day in DD."),
};

const positionFields = {
  latitude: z.number().min(-90).max(90).describe("Latitude in degrees, -90 (S) to 90 (N)."),
  longitude: z.number().min(-180).max(180).describe("Longitude in degrees, -180 (W) to 180 (E)."),
};

export const Cari7PointInput = z
  .object({
    altitude: z.number().min(0).max(47).describe("Altitude in km, 0 to 47 (upper limit of the stratosphere)."),
    ...positionFields,
    ...calendarFields,
    utc: z.number().int().min(0).max(23).describe("Hour in 24 hour time (UTC)."),
    particle: z.enum(cari7Particles).describe("Particle type; 'total' accumulates the dose over all particles."),
  })
  .strict();

export type Cari7PointInput = z.infer<typeof Cari7PointInput>;

export const ParmaPointInput = z
  .object({
    altitude: z.number().min(0).max(47).optional().describe("Altitude in km. Specify altitude OR atmosphericDepth."),
    atmosphericDepth: z
      .number()
      .min(0.913)
      .max(1032.66)
      .optional()
      .describe("Atmospheric depth in g/cm2. Specify altitude OR atmosphericDepth, not both."),
    ...positionFields,
    ...calendarFields,
    particle: z.enum(parmaParticles).describe("Particle type; 'total' accumulates the dose over all particles."),
  })
  .strict();

export type ParmaPointInput = z.infer<typeof ParmaPointInput>;

export const ParmaIntensityInput = ParmaPointInput.extend({
  angle: z.number().min(0).max(1).describe("Direction cosine; 1.0 is the downward direction."),
}).strict();

export type ParmaIntensityInput = z.infer<typeof ParmaIntensityInput>;

export const RouteDoseInput = z
  .object({
    origin: z.string().min(1).describe("ICAO/IATA code or 'latitude,longitude' of the origin airport."),
    destination: z.string().min(1).describe("ICAO/IATA code or 'latitude,longitude' of the destination airport."),
    altitude: z.number().min(0).max(20).optional().describe("Constant flight altitude in km (with duration)."),
    duration: z.number().min(0).max(20).optional().describe("Flight duration in hours for a constant altitude."),
    initialAltitude: z.number().min(0).max(20).optional().describe("Initial altitude in km for a step climb."),
    cruisingAltitudes: z.array(z.number().min(0).max(20)).optional().describe("Cruising altitudes in km."),
    climbTimes: z.array(z.number().min(0)).optional().describe("Climb times in hours per cruising altitude."),
    cruisingTimes: z.array(z.number().min(0)).optional().describe("Cruising times in hours per cruising altitude."),
    descentTime: z.number().min(0).optional().describe("Descent time in hours to the final altitude."),
    finalAltitude: z.number().min(0).max(20).optional().describe("Final altitude in km."),
    ...calendarFields,
  })
  .strict();

export type RouteDoseInput = z.infer<typeof RouteDoseInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): AviationRadiationClient {
  return new AviationRadiationClient(options);
}

export function createCari7AmbientDoseTool(
  options: ClientOptions = {}
): McpTool<Cari7PointInput, DoseResponse> {
  return {
    name: "cari7_ambient_dose",
    description:
      "CARI7 ambient dose equivalent rate H*(10) at a point, for one particle type or accumulated over all particles.",
    method: "GET",
    path: "/cari7/ambient_dose",
    operationId: "app.api_cari7.endpoints.CARI7.ambient_dose",
    inputSchema: Cari7PointInput,
    handler: async (input: Cari7PointInput): Promise<DoseResponse> => {
      const parsed = Cari7PointInput.parse(input);
      return clientFor(options).cari7AmbientDose(parsed);
    },
  };
}

export function createCari7EffectiveDoseTool(
  options: ClientOptions = {}
): McpTool<Cari7PointInput, DoseResponse> {
  return {
    name: "cari7_effective_dose",
    description: "CARI7 effective dose rate at a point, for one particle type or accumulated over all particles.",
    method: "GET",
    path: "/cari7/effective_dose",
    operationId: "app.api_cari7.endpoints.CARI7.effective_dose",
    inputSchema: Cari7PointInput,
    handler: async (input: Cari7PointInput): Promise<DoseResponse> => {
      const parsed = Cari7PointInput.parse(input);
      return clientFor(options).cari7EffectiveDose(parsed);
    },
  };
}

export function createParmaAmbientDoseTool(
  options: ClientOptions = {}
): McpTool<ParmaPointInput, DoseResponse> {
  return {
    name: "parma_ambient_dose",
    description:
      "PARMA ambient dose equivalent rate H*(10) at a point given altitude or atmospheric depth, position, date and particle.",
    method: "GET",
    path: "/parma/ambient_dose",
    operationId: "app.api_parma.endpoints.PARMA.ambient_dose",
    inputSchema: ParmaPointInput,
    handler: async (input: ParmaPointInput): Promise<DoseResponse> => {
      const parsed = ParmaPointInput.parse(input);
      return clientFor(options).parmaAmbientDose(parsed);
    },
  };
}

export function createParmaEffectiveDoseTool(
  options: ClientOptions = {}
): McpTool<ParmaPointInput, DoseResponse> {
  return {
    name: "parma_effective_dose",
    description: "PARMA effective dose rate at a point, accounting for organ sensitivities and radiation quality.",
    method: "GET",
    path: "/parma/effective_dose",
    operationId: "app.api_parma.endpoints.PARMA.effective_dose",
    inputSchema: ParmaPointInput,
    handler: async (input: ParmaPointInput): Promise<DoseResponse> => {
      const parsed = ParmaPointInput.parse(input);
      return clientFor(options).parmaEffectiveDose(parsed);
    },
  };
}

export function createParmaDifferentialIntensityTool(
  options: ClientOptions = {}
): McpTool<ParmaIntensityInput, IntensityResponse> {
  return {
    name: "parma_differential_intensity",
    description:
      "PARMA energy differential intensity spectrum for a particle at a given zenith angle, with energies in MeV.",
    method: "GET",
    path: "/parma/differential_intensity",
    operationId: "app.api_parma.endpoints.PARMA.differential_intensity",
    inputSchema: ParmaIntensityInput,
    handler: async (input: ParmaIntensityInput): Promise<IntensityResponse> => {
      const parsed = ParmaIntensityInput.parse(input);
      return clientFor(options).parmaDifferentialIntensity(parsed);
    },
  };
}

export function createRouteAmbientDoseTool(
  options: ClientOptions = {}
): McpTool<RouteDoseInput, RouteDoseResponse> {
  return {
    name: "route_ambient_dose",
    description:
      "Ambient equivalent dose along a great circle flight route, for constant altitude or a step climb profile.",
    method: "GET",
    path: "/route/ambient_dose",
    operationId: "app.api_icaro.endpoints.ICARO.ambient_dose",
    inputSchema: RouteDoseInput,
    handler: async (input: RouteDoseInput): Promise<RouteDoseResponse> => {
      const parsed = RouteDoseInput.parse(input);
      return clientFor(options).routeAmbientDose(parsed);
    },
  };
}

export function createRouteEffectiveDoseTool(
  options: ClientOptions = {}
): McpTool<RouteDoseInput, RouteDoseResponse> {
  return {
    name: "route_effective_dose",
    description: "Total effective dose along a great circle flight route, for constant altitude or a step climb.",
    method: "GET",
    path: "/route/effective_dose",
    operationId: "app.api_icaro.endpoints.ICARO.effective_dose",
    inputSchema: RouteDoseInput,
    handler: async (input: RouteDoseInput): Promise<RouteDoseResponse> => {
      const parsed = RouteDoseInput.parse(input);
      return clientFor(options).routeEffectiveDose(parsed);
    },
  };
}

type AnyTool =
  | McpTool<Cari7PointInput, DoseResponse>
  | McpTool<ParmaPointInput, DoseResponse>
  | McpTool<ParmaIntensityInput, IntensityResponse>
  | McpTool<RouteDoseInput, RouteDoseResponse>;

export const MCP_TOOLS: readonly AnyTool[] = [
  createCari7AmbientDoseTool(),
  createCari7EffectiveDoseTool(),
  createParmaAmbientDoseTool(),
  createParmaDifferentialIntensityTool(),
  createParmaEffectiveDoseTool(),
  createRouteAmbientDoseTool(),
  createRouteEffectiveDoseTool(),
];

export function findTool(name: string): AnyTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
