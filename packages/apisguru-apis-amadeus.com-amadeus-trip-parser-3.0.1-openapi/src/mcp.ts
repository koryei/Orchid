import { z } from "zod";
import {
  TripParserClient,
  type ClientOptions,
  type DocumentEnvelope,
  type TripParserResponse,
} from "./client.js";

export const DocumentMetaDataInput = z
  .object({
    documentType: z
      .string()
      .describe("Type of the document in the payload as defined by its owner, e.g. PDF, HTML, EML.")
      .optional(),
    encoding: z
      .enum(["BASE_64", "BASE_64_URL"])
      .describe("Encoding used for the payload: BASE_64 or BASE_64_URL.")
      .optional(),
    name: z.string().describe("Name of the document in the payload, e.g. BOOKING_DOCUMENT.").optional(),
  })
  .strict();

export const DocumentEnvelopeInput = z
  .object({
    metaData: DocumentMetaDataInput.describe(
      "Meta data describing the payload so it can be identified and decoded."
    ).optional(),
    payload: z
      .string()
      .describe("The document itself: raw text or base64 encoded bytes, as announced by metaData.encoding.")
      .optional(),
  })
  .strict();

export const PostTripParserInput = z
  .object({
    document: DocumentEnvelopeInput.describe(
      "Document envelope carrying the travel document (PDF, HTML or EML) to be parsed into a trip."
    ),
  })
  .strict();

export type PostTripParserInput = z.infer<typeof PostTripParserInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createPostTripParserTool(
  options: ClientOptions = {}
): McpTool<PostTripParserInput, TripParserResponse> {
  return {
    name: "post_trip_parser",
    description:
      "Parses a travel document (PDF, HTML or EML, raw or base64 encoded) and returns the structured trip it contains: air, hotel, car and train products, stakeholders, references and price.",
    method: "POST",
    path: "/travel/trip-parser",
    operationId: "PostTripParserRequest",
    inputSchema: PostTripParserInput,
    handler: async (input: PostTripParserInput): Promise<TripParserResponse> => {
      const parsed = PostTripParserInput.parse(input);
      const client = new TripParserClient(options);
      const document: DocumentEnvelope = parsed.document;
      return client.postTripParser({ document });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<PostTripParserInput, TripParserResponse>[] = [
  createPostTripParserTool(),
];

export function findTool(
  name: string
): McpTool<PostTripParserInput, TripParserResponse> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
