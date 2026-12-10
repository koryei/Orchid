import { z } from "zod";
import {
  ElevenLabsClient,
  type AddVoiceResponse,
  type ClientOptions,
  type ExtendedSubscription,
  type GetHistoryResponse,
  type GetVoicesResponse,
  type Json,
  type UserResponse,
  type Voice,
  type VoiceSettings,
} from "./client.js";

export const VoiceSettingsInput = z
  .object({
    stability: z.number().min(0).max(1).describe("Determines how stable the generated speech is."),
    similarity_boost: z
      .number()
      .min(0)
      .max(1)
      .describe("Clarity plus similarity enhancement applied to the generated speech."),
  })
  .strict();

export const HistoryItemIdsInput = z
  .object({
    history_item_ids: z
      .array(z.string().min(1))
      .min(1)
      .describe("History item identifiers returned by the GET /v1/history endpoint."),
  })
  .strict();

export const HistoryItemIdInput = z
  .object({
    history_item_id: z.string().min(1).describe("Identifier of the generated history item."),
  })
  .strict();

export const VoiceIdInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice, listed by GET /v1/voices."),
  })
  .strict();

export const GetVoiceInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice, listed by GET /v1/voices."),
    with_settings: z
      .boolean()
      .optional()
      .describe("When true the response also contains the voice settings (requires authorization)."),
  })
  .strict();

export const SampleIdInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice that owns the sample."),
    sample_id: z.string().min(1).describe("Identifier of the sample attached to the voice."),
  })
  .strict();

export const TextToSpeechInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice that will speak the text."),
    text: z.string().min(1).describe("Text to convert into speech. Currently only English is supported."),
    voice_settings: VoiceSettingsInput.optional().describe(
      "Per-request settings overriding the stored settings of the voice.",
    ),
  })
  .strict();

export const AddVoiceInput = z
  .object({
    name: z.string().min(1).describe("Name that identifies the voice in the website dropdown."),
    files: z.array(z.instanceof(Blob)).min(1).describe("One or more audio files used to clone the voice."),
    description: z.string().optional().describe("Human readable description of the voice."),
    labels: z.string().optional().describe("Serialized labels dictionary for the voice."),
  })
  .strict();

export const EditVoiceInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice being edited."),
    name: z.string().min(1).describe("Name that identifies the voice in the website dropdown."),
    files: z.array(z.instanceof(Blob)).optional().describe("Additional audio files to add to the voice."),
    description: z.string().optional().describe("Human readable description of the voice."),
    labels: z.string().optional().describe("Serialized labels dictionary for the voice."),
  })
  .strict();

export const EditVoiceSettingsInput = z
  .object({
    voice_id: z.string().min(1).describe("Identifier of the voice whose settings are edited."),
    settings: VoiceSettingsInput.describe("The settings to persist for the voice."),
  })
  .strict();

export const EmptyInput = z.object({}).strict();

export type VoiceSettingsInput = z.infer<typeof VoiceSettingsInput>;
export type HistoryItemIdsInput = z.infer<typeof HistoryItemIdsInput>;
export type HistoryItemIdInput = z.infer<typeof HistoryItemIdInput>;
export type VoiceIdInput = z.infer<typeof VoiceIdInput>;
export type GetVoiceInput = z.infer<typeof GetVoiceInput>;
export type SampleIdInput = z.infer<typeof SampleIdInput>;
export type TextToSpeechInput = z.infer<typeof TextToSpeechInput>;
export type AddVoiceInput = z.infer<typeof AddVoiceInput>;
export type EditVoiceInput = z.infer<typeof EditVoiceInput>;
export type EditVoiceSettingsInput = z.infer<typeof EditVoiceSettingsInput>;
export type EmptyInput = z.infer<typeof EmptyInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface AnyMcpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/**
 * Declares a strongly typed tool (schema and handler are checked against the
 * declared input/output types) and erases it to the runtime tool shape.
 */
function tool<TInput, TOutput>(spec: McpTool<TInput, TOutput>): AnyMcpTool {
  return spec as unknown as AnyMcpTool;
}

export function createMcpTools(options: ClientOptions = {}): AnyMcpTool[] {
  const client = new ElevenLabsClient(options);

  const getGeneratedItems = tool<EmptyInput, GetHistoryResponse>({
    name: "elevenlabs_get_generated_items",
    description: "Returns metadata about all generated audio items for the authenticated account.",
    method: "GET",
    path: "/v1/history",
    operationId: "Get_generated_items_v1_history_get",
    inputSchema: EmptyInput,
    handler: async (input) => {
      EmptyInput.parse(input);
      return client.getHistory();
    },
  });

  const deleteHistoryItems = tool<HistoryItemIdsInput, Json>({
    name: "elevenlabs_delete_history_items",
    description: "Deletes a batch of history items by their identifiers.",
    method: "POST",
    path: "/v1/history/delete",
    operationId: "Delete_history_items_v1_history_delete_post",
    inputSchema: HistoryItemIdsInput,
    handler: async (input) => {
      const parsed = HistoryItemIdsInput.parse(input);
      return client.deleteHistoryItems({ history_item_ids: parsed.history_item_ids });
    },
  });

  const downloadHistoryItems = tool<HistoryItemIdsInput, ArrayBuffer>({
    name: "elevenlabs_download_history_items",
    description:
      "Downloads one or more history items: a single audio file for one identifier, a zip archive for several.",
    method: "POST",
    path: "/v1/history/download",
    operationId: "Download_history_items_v1_history_download_post",
    inputSchema: HistoryItemIdsInput,
    handler: async (input) => {
      const parsed = HistoryItemIdsInput.parse(input);
      return client.downloadHistoryItems({ history_item_ids: parsed.history_item_ids });
    },
  });

  const deleteHistoryItem = tool<HistoryItemIdInput, Json>({
    name: "elevenlabs_delete_history_item",
    description: "Deletes a single history item by its identifier.",
    method: "DELETE",
    path: "/v1/history/{history_item_id}",
    operationId: "Delete_history_item_v1_history__history_item_id__delete",
    inputSchema: HistoryItemIdInput,
    handler: async (input) => {
      const parsed = HistoryItemIdInput.parse(input);
      return client.deleteHistoryItem(parsed.history_item_id);
    },
  });

  const getAudioFromHistoryItem = tool<HistoryItemIdInput, ArrayBuffer>({
    name: "elevenlabs_get_audio_from_history_item",
    description: "Returns the generated audio of a history item.",
    method: "GET",
    path: "/v1/history/{history_item_id}/audio",
    operationId: "Get_audio_from_history_item_v1_history__history_item_id__audio_get",
    inputSchema: HistoryItemIdInput,
    handler: async (input) => {
      const parsed = HistoryItemIdInput.parse(input);
      return client.getHistoryAudio(parsed.history_item_id);
    },
  });

  const textToSpeech = tool<TextToSpeechInput, ArrayBuffer>({
    name: "elevenlabs_text_to_speech",
    description: "Converts text into speech with the chosen voice and returns the audio payload.",
    method: "POST",
    path: "/v1/text-to-speech/{voice_id}",
    operationId: "Text_to_speech_v1_text_to_speech__voice_id__post",
    inputSchema: TextToSpeechInput,
    handler: async (input) => {
      const parsed = TextToSpeechInput.parse(input);
      return client.textToSpeech(parsed.voice_id, {
        text: parsed.text,
        voice_settings: parsed.voice_settings,
      });
    },
  });

  const textToSpeechStream = tool<TextToSpeechInput, ArrayBuffer>({
    name: "elevenlabs_text_to_speech_stream",
    description: "Converts text into speech with the chosen voice and returns the audio stream.",
    method: "POST",
    path: "/v1/text-to-speech/{voice_id}/stream",
    operationId: "Text_to_speech_v1_text_to_speech__voice_id__stream_post",
    inputSchema: TextToSpeechInput,
    handler: async (input) => {
      const parsed = TextToSpeechInput.parse(input);
      return client.textToSpeechStream(parsed.voice_id, {
        text: parsed.text,
        voice_settings: parsed.voice_settings,
      });
    },
  });

  const getUserInfo = tool<EmptyInput, UserResponse>({
    name: "elevenlabs_get_user_info",
    description: "Gets information about the authenticated user.",
    method: "GET",
    path: "/v1/user",
    operationId: "Get_user_info_v1_user_get",
    inputSchema: EmptyInput,
    handler: async (input) => {
      EmptyInput.parse(input);
      return client.getUser();
    },
  });

  const getUserSubscriptionInfo = tool<EmptyInput, ExtendedSubscription>({
    name: "elevenlabs_get_user_subscription_info",
    description: "Gets extended information about the subscription of the authenticated user.",
    method: "GET",
    path: "/v1/user/subscription",
    operationId: "Get_user_subscription_info_v1_user_subscription_get",
    inputSchema: EmptyInput,
    handler: async (input) => {
      EmptyInput.parse(input);
      return client.getUserSubscription();
    },
  });

  const getVoices = tool<EmptyInput, GetVoicesResponse>({
    name: "elevenlabs_get_voices",
    description: "Gets the list of all voices available to the authenticated user.",
    method: "GET",
    path: "/v1/voices",
    operationId: "Get_voices_v1_voices_get",
    inputSchema: EmptyInput,
    handler: async (input) => {
      EmptyInput.parse(input);
      return client.getVoices();
    },
  });

  const addVoice = tool<AddVoiceInput, AddVoiceResponse>({
    name: "elevenlabs_add_voice",
    description: "Adds a new cloned voice to the VoiceLab collection of the authenticated user.",
    method: "POST",
    path: "/v1/voices/add",
    operationId: "Add_voice_v1_voices_add_post",
    inputSchema: AddVoiceInput,
    handler: async (input) => {
      const parsed = AddVoiceInput.parse(input);
      return client.addVoice({
        name: parsed.name,
        files: parsed.files,
        description: parsed.description,
        labels: parsed.labels,
      });
    },
  });

  const getDefaultVoiceSettings = tool<EmptyInput, VoiceSettings>({
    name: "elevenlabs_get_default_voice_settings",
    description: "Gets the default settings applied to voices.",
    method: "GET",
    path: "/v1/voices/settings/default",
    operationId: "Get_default_voice_settings__v1_voices_settings_default_get",
    inputSchema: EmptyInput,
    handler: async (input) => {
      EmptyInput.parse(input);
      return client.getDefaultVoiceSettings();
    },
  });

  const deleteVoice = tool<VoiceIdInput, Json>({
    name: "elevenlabs_delete_voice",
    description: "Deletes a voice by its identifier.",
    method: "DELETE",
    path: "/v1/voices/{voice_id}",
    operationId: "Delete_voice_v1_voices__voice_id__delete",
    inputSchema: VoiceIdInput,
    handler: async (input) => {
      const parsed = VoiceIdInput.parse(input);
      return client.deleteVoice(parsed.voice_id);
    },
  });

  const getVoice = tool<GetVoiceInput, Voice>({
    name: "elevenlabs_get_voice",
    description: "Returns metadata about a specific voice, optionally including its settings.",
    method: "GET",
    path: "/v1/voices/{voice_id}",
    operationId: "Get_voice_v1_voices__voice_id__get",
    inputSchema: GetVoiceInput,
    handler: async (input) => {
      const parsed = GetVoiceInput.parse(input);
      return client.getVoice(parsed.voice_id, { with_settings: parsed.with_settings });
    },
  });

  const editVoice = tool<EditVoiceInput, Json>({
    name: "elevenlabs_edit_voice",
    description: "Edits a voice created by the authenticated user.",
    method: "POST",
    path: "/v1/voices/{voice_id}/edit",
    operationId: "Edit_voice_v1_voices__voice_id__edit_post",
    inputSchema: EditVoiceInput,
    handler: async (input) => {
      const parsed = EditVoiceInput.parse(input);
      return client.editVoice(parsed.voice_id, {
        name: parsed.name,
        files: parsed.files,
        description: parsed.description,
        labels: parsed.labels,
      });
    },
  });

  const deleteSample = tool<SampleIdInput, Json>({
    name: "elevenlabs_delete_sample",
    description: "Removes a sample from a voice by its identifier.",
    method: "DELETE",
    path: "/v1/voices/{voice_id}/samples/{sample_id}",
    operationId: "Delete_sample_v1_voices__voice_id__samples__sample_id__delete",
    inputSchema: SampleIdInput,
    handler: async (input) => {
      const parsed = SampleIdInput.parse(input);
      return client.deleteSample(parsed.voice_id, parsed.sample_id);
    },
  });

  const getAudioFromSample = tool<SampleIdInput, ArrayBuffer>({
    name: "elevenlabs_get_audio_from_sample",
    description: "Returns the audio corresponding to a sample attached to a voice.",
    method: "GET",
    path: "/v1/voices/{voice_id}/samples/{sample_id}/audio",
    operationId: "Get_audio_from_sample_v1_voices__voice_id__samples__sample_id__audio_get",
    inputSchema: SampleIdInput,
    handler: async (input) => {
      const parsed = SampleIdInput.parse(input);
      return client.getSampleAudio(parsed.voice_id, parsed.sample_id);
    },
  });

  const getVoiceSettings = tool<VoiceIdInput, VoiceSettings>({
    name: "elevenlabs_get_voice_settings",
    description: "Returns the persisted settings of a specific voice.",
    method: "GET",
    path: "/v1/voices/{voice_id}/settings",
    operationId: "Get_voice_settings_v1_voices__voice_id__settings_get",
    inputSchema: VoiceIdInput,
    handler: async (input) => {
      const parsed = VoiceIdInput.parse(input);
      return client.getVoiceSettings(parsed.voice_id);
    },
  });

  const editVoiceSettings = tool<EditVoiceSettingsInput, Json>({
    name: "elevenlabs_edit_voice_settings",
    description: "Persists new settings for a specific voice.",
    method: "POST",
    path: "/v1/voices/{voice_id}/settings/edit",
    operationId: "Edit_voice_settings_v1_voices__voice_id__settings_edit_post",
    inputSchema: EditVoiceSettingsInput,
    handler: async (input) => {
      const parsed = EditVoiceSettingsInput.parse(input);
      return client.editVoiceSettings(parsed.voice_id, parsed.settings);
    },
  });

  return [
    getGeneratedItems,
    deleteHistoryItems,
    downloadHistoryItems,
    deleteHistoryItem,
    getAudioFromHistoryItem,
    textToSpeech,
    textToSpeechStream,
    getUserInfo,
    getUserSubscriptionInfo,
    getVoices,
    addVoice,
    getDefaultVoiceSettings,
    deleteVoice,
    getVoice,
    editVoice,
    deleteSample,
    getAudioFromSample,
    getVoiceSettings,
    editVoiceSettings,
  ];
}

export const MCP_TOOLS: readonly AnyMcpTool[] = createMcpTools();

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
