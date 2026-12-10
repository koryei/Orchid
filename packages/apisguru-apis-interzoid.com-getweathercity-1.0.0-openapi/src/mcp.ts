import { z } from "zod";
import { WeatherClient, type ClientOptions, type WeatherInfo } from "./client.js";

export const GetWeatherInput = z
  .object({
    license: z.string().min(1).describe("Interzoid license API key issued for your account."),
    city: z.string().min(1).describe("US city name, for example San Francisco."),
    state: z.string().min(1).describe("US state name or code, for example CA."),
  })
  .strict();

export type GetWeatherInput = z.infer<typeof GetWeatherInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<WeatherInfo>;
}

export function createGetWeatherTool(options: ClientOptions = {}): McpTool<GetWeatherInput> {
  return {
    name: "get_weather",
    description:
      "Retrieve current US weather for a city and state: temperature in Fahrenheit and Celsius, wind speed and direction, relative humidity and visibility.",
    method: "GET",
    path: "/getweather",
    operationId: "getweather",
    inputSchema: GetWeatherInput,
    handler: async (input: GetWeatherInput): Promise<WeatherInfo> => {
      const parsed = GetWeatherInput.parse(input);
      const client = new WeatherClient(options);
      return client.getWeather(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetWeatherInput>[] = [createGetWeatherTool()];

export function findTool(name: string): McpTool<GetWeatherInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
