import { z } from "zod";
import {
  TvmazeClient,
  type ClientOptions,
  type MarkType,
  type QueryParams,
} from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolConfig<T> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<T>;
  run: (input: T, client: TvmazeClient) => Promise<unknown>;
}

const markTypeShape = z
  .union([z.literal(0), z.literal(1), z.literal(2)])
  .describe("0 for watched, 1 for acquired, 2 for skipped.");

const markedAtShape = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Epoch timestamp for when the episode was watched, or 0 for unknown.");

const episodeIdShape = z.number().int().positive().describe("The TVmaze episode ID.");
const showIdShape = z.number().int().positive().describe("The TVmaze show ID.");
const networkIdShape = z.number().int().positive().describe("The TVmaze network ID.");
const personIdShape = z.number().int().positive().describe("The TVmaze person ID.");
const webchannelIdShape = z.number().int().positive().describe("The TVmaze web channel ID.");
const tagIdShape = z.number().int().positive().describe("The TVmaze tag ID.");

const voteShape = z
  .number()
  .int()
  .min(1)
  .max(10)
  .optional()
  .describe("The vote number, from 1 to 10.");

const votedAtShape = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Epoch timestamp for when the vote was cast; omit for the current time.");

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  function defineTool<T>(config: ToolConfig<T>): McpTool {
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: config.inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = config.inputSchema.parse(input);
        return config.run(parsed, new TvmazeClient(options));
      },
    };
  }

  return [
    defineTool({
      name: "startAuth",
      description: "Start an authentication request for a user email address and receive a poll token.",
      method: "POST",
      path: "/auth/start",
      operationId: "POST_auth-start",
      inputSchema: z
        .object({
          email: z.string().min(1).describe("The user's email address."),
          email_confirmation: z
            .boolean()
            .optional()
            .describe("Whether to email the user a confirmation link; defaults to true."),
        })
        .strict(),
      run: (input, client) => client.startAuth(input),
    }),
    defineTool({
      name: "pollAuth",
      description: "Poll an authentication request; returns the user's API key once confirmed.",
      method: "POST",
      path: "/auth/poll",
      operationId: "POST_auth-poll",
      inputSchema: z
        .object({ token: z.string().min(1).describe("Token returned by the auth start endpoint.") })
        .strict(),
      run: (input, client) => client.pollAuth(input),
    }),
    defineTool({
      name: "validateAuth",
      description: "Validate the supplied HTTP Basic credentials and report the premium level.",
      method: "GET",
      path: "/auth/validate",
      operationId: "GET_auth-validate",
      inputSchema: z.object({}).strict(),
      run: (_input, client) => client.validateAuth(),
    }),
    defineTool({
      name: "postScrobbleEpisodes",
      description: "Mark episodes as acquired or watched based on their IDs.",
      method: "POST",
      path: "/scrobble/episodes",
      operationId: "POST_scrobble-episodes",
      inputSchema: z
        .object({
          episodes: z
            .array(
              z
                .object({
                  episode_id: episodeIdShape,
                  marked_at: markedAtShape,
                  type: markTypeShape.optional(),
                })
                .strict()
            )
            .describe("Episodes to mark."),
        })
        .strict(),
      run: (input, client) => client.postScrobbleEpisodes(input.episodes),
    }),
    defineTool({
      name: "putScrobbleEpisode",
      description: "Mark a single episode as acquired or watched based on its ID.",
      method: "PUT",
      path: "/scrobble/episodes/{episode_id}",
      operationId: "PUT_scrobble-episodes-episode_id",
      inputSchema: z
        .object({
          episode_id: episodeIdShape,
          marked_at: markedAtShape,
          type: markTypeShape.optional(),
        })
        .strict(),
      run: ({ episode_id, ...payload }, client) =>
        client.putScrobbleEpisode(episode_id, payload),
    }),
    defineTool({
      name: "postScrobbleShows",
      description: "Mark episodes within a show as acquired or watched based on their attributes.",
      method: "POST",
      path: "/scrobble/shows",
      operationId: "POST_scrobble-shows",
      inputSchema: z
        .object({
          tvmaze_id: z.number().int().optional().describe("The show's TVmaze ID."),
          thetvdb_id: z.number().int().optional().describe("The show's TheTVDB ID."),
          imdb_id: z.number().int().optional().describe("The show's IMDB ID."),
          episodes: z
            .array(
              z
                .object({
                  airdate: z.string().optional().describe("The episode airdate."),
                  episode: z.number().int().optional().describe("The episode number."),
                  marked_at: markedAtShape,
                  season: z.number().int().optional().describe("The season number."),
                  type: markTypeShape.optional(),
                })
                .strict()
            )
            .describe("Episodes to mark."),
        })
        .strict(),
      run: ({ episodes, ...query }, client) =>
        client.postScrobbleShows(episodes, query as QueryParams),
    }),
    defineTool({
      name: "getScrobbleShow",
      description: "List watched and acquired episodes for a show.",
      method: "GET",
      path: "/scrobble/shows/{show_id}",
      operationId: "GET_scrobble-shows-show_id",
      inputSchema: z
        .object({
          show_id: showIdShape,
          embed: z.enum(["episode"]).optional().describe("Embed full episode info."),
        })
        .strict(),
      run: ({ show_id, ...query }, client) => client.getScrobbleShow(show_id, query),
    }),
    defineTool({
      name: "listUserEpisodes",
      description: "List the episodes the user marked as watched or acquired.",
      method: "GET",
      path: "/user/episodes",
      operationId: "GET_user-episodes",
      inputSchema: z
        .object({
          show_id: z.number().int().optional().describe("Only return episodes from this specific show."),
        })
        .strict(),
      run: (input, client) => client.listUserEpisodes(input),
    }),
    defineTool({
      name: "deleteUserEpisode",
      description: "Unmark an episode for the user.",
      method: "DELETE",
      path: "/user/episodes/{episode_id}",
      operationId: "DELETE_user-episodes-episode_id",
      inputSchema: z.object({ episode_id: episodeIdShape }).strict(),
      run: (input, client) => client.deleteUserEpisode(input.episode_id),
    }),
    defineTool({
      name: "getUserEpisode",
      description: "Check whether an episode is marked for the user.",
      method: "GET",
      path: "/user/episodes/{episode_id}",
      operationId: "GET_user-episodes-episode_id",
      inputSchema: z.object({ episode_id: episodeIdShape }).strict(),
      run: (input, client) => client.getUserEpisode(input.episode_id),
    }),
    defineTool({
      name: "putUserEpisode",
      description: "Mark an episode for the user, optionally with an explicit timestamp and mark type.",
      method: "PUT",
      path: "/user/episodes/{episode_id}",
      operationId: "PUT_user-episodes-episode_id",
      inputSchema: z
        .object({ episode_id: episodeIdShape, marked_at: markedAtShape, type: markTypeShape.optional() })
        .strict(),
      run: ({ episode_id, ...payload }, client) => client.putUserEpisode(episode_id, payload),
    }),
    defineTool({
      name: "listFollowedNetworks",
      description: "List the networks the user follows.",
      method: "GET",
      path: "/user/follows/networks",
      operationId: "GET_user-follows-networks",
      inputSchema: z
        .object({ embed: z.enum(["network"]).optional().describe("Embed full network info.") })
        .strict(),
      run: (input, client) => client.listFollowedNetworks(input),
    }),
    defineTool({
      name: "deleteFollowedNetwork",
      description: "Unfollow a network.",
      method: "DELETE",
      path: "/user/follows/networks/{network_id}",
      operationId: "DELETE_user-follows-networks-network_id",
      inputSchema: z.object({ network_id: networkIdShape }).strict(),
      run: (input, client) => client.deleteFollowedNetwork(input.network_id),
    }),
    defineTool({
      name: "getFollowedNetwork",
      description: "Check whether the user follows a network.",
      method: "GET",
      path: "/user/follows/networks/{network_id}",
      operationId: "GET_user-follows-networks-network_id",
      inputSchema: z.object({ network_id: networkIdShape }).strict(),
      run: (input, client) => client.getFollowedNetwork(input.network_id),
    }),
    defineTool({
      name: "followNetwork",
      description: "Follow a network.",
      method: "PUT",
      path: "/user/follows/networks/{network_id}",
      operationId: "PUT_user-follows-networks-network_id",
      inputSchema: z.object({ network_id: networkIdShape }).strict(),
      run: (input, client) => client.followNetwork(input.network_id),
    }),
    defineTool({
      name: "listFollowedPeople",
      description: "List the people the user follows.",
      method: "GET",
      path: "/user/follows/people",
      operationId: "GET_user-follows-people",
      inputSchema: z
        .object({ embed: z.enum(["person"]).optional().describe("Embed full person info.") })
        .strict(),
      run: (input, client) => client.listFollowedPeople(input),
    }),
    defineTool({
      name: "deleteFollowedPerson",
      description: "Unfollow a person.",
      method: "DELETE",
      path: "/user/follows/people/{person_id}",
      operationId: "DELETE_user-follows-people-person_id",
      inputSchema: z.object({ person_id: personIdShape }).strict(),
      run: (input, client) => client.deleteFollowedPerson(input.person_id),
    }),
    defineTool({
      name: "getFollowedPerson",
      description: "Check whether the user follows a person.",
      method: "GET",
      path: "/user/follows/people/{person_id}",
      operationId: "GET_user-follows-people-person_id",
      inputSchema: z.object({ person_id: personIdShape }).strict(),
      run: (input, client) => client.getFollowedPerson(input.person_id),
    }),
    defineTool({
      name: "followPerson",
      description: "Follow a person.",
      method: "PUT",
      path: "/user/follows/people/{person_id}",
      operationId: "PUT_user-follows-people-person_id",
      inputSchema: z.object({ person_id: personIdShape }).strict(),
      run: (input, client) => client.followPerson(input.person_id),
    }),
    defineTool({
      name: "listFollowedShows",
      description: "List the shows the user follows.",
      method: "GET",
      path: "/user/follows/shows",
      operationId: "GET_user-follows-shows",
      inputSchema: z.object({ embed: z.enum(["show"]).optional().describe("Embed full show info.") }).strict(),
      run: (input, client) => client.listFollowedShows(input),
    }),
    defineTool({
      name: "deleteFollowedShow",
      description: "Unfollow a show.",
      method: "DELETE",
      path: "/user/follows/shows/{show_id}",
      operationId: "DELETE_user-follows-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape }).strict(),
      run: (input, client) => client.deleteFollowedShow(input.show_id),
    }),
    defineTool({
      name: "getFollowedShow",
      description: "Check whether the user follows a show.",
      method: "GET",
      path: "/user/follows/shows/{show_id}",
      operationId: "GET_user-follows-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape }).strict(),
      run: (input, client) => client.getFollowedShow(input.show_id),
    }),
    defineTool({
      name: "followShow",
      description: "Follow a show.",
      method: "PUT",
      path: "/user/follows/shows/{show_id}",
      operationId: "PUT_user-follows-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape }).strict(),
      run: (input, client) => client.followShow(input.show_id),
    }),
    defineTool({
      name: "listFollowedWebchannels",
      description: "List the web channels the user follows.",
      method: "GET",
      path: "/user/follows/webchannels",
      operationId: "GET_user-follows-webchannels",
      inputSchema: z
        .object({ embed: z.enum(["webchannel"]).optional().describe("Embed full webchannel info.") })
        .strict(),
      run: (input, client) => client.listFollowedWebchannels(input),
    }),
    defineTool({
      name: "deleteFollowedWebchannel",
      description: "Unfollow a web channel.",
      method: "DELETE",
      path: "/user/follows/webchannels/{webchannel_id}",
      operationId: "DELETE_user-follows-webchannels-webchannel_id",
      inputSchema: z.object({ webchannel_id: webchannelIdShape }).strict(),
      run: (input, client) => client.deleteFollowedWebchannel(input.webchannel_id),
    }),
    defineTool({
      name: "getFollowedWebchannel",
      description: "Check whether the user follows a web channel.",
      method: "GET",
      path: "/user/follows/webchannels/{webchannel_id}",
      operationId: "GET_user-follows-webchannels-webchannel_id",
      inputSchema: z.object({ webchannel_id: webchannelIdShape }).strict(),
      run: (input, client) => client.getFollowedWebchannel(input.webchannel_id),
    }),
    defineTool({
      name: "followWebchannel",
      description: "Follow a web channel.",
      method: "PUT",
      path: "/user/follows/webchannels/{webchannel_id}",
      operationId: "PUT_user-follows-webchannels-webchannel_id",
      inputSchema: z.object({ webchannel_id: webchannelIdShape }).strict(),
      run: (input, client) => client.followWebchannel(input.webchannel_id),
    }),
    defineTool({
      name: "listTags",
      description: "List all tags of the user.",
      method: "GET",
      path: "/user/tags",
      operationId: "GET_user-tags",
      inputSchema: z.object({}).strict(),
      run: (_input, client) => client.listTags(),
    }),
    defineTool({
      name: "createTag",
      description: "Create a new tag.",
      method: "POST",
      path: "/user/tags",
      operationId: "POST_user-tags",
      inputSchema: z
        .object({ name: z.string().min(1).describe("Name of the tag.") })
        .strict(),
      run: (input, client) => client.createTag(input),
    }),
    defineTool({
      name: "deleteTag",
      description: "Delete a specific tag.",
      method: "DELETE",
      path: "/user/tags/{tag_id}",
      operationId: "DELETE_user-tags-tag_id",
      inputSchema: z.object({ tag_id: tagIdShape }).strict(),
      run: (input, client) => client.deleteTag(input.tag_id),
    }),
    defineTool({
      name: "updateTag",
      description: "Update a specific tag.",
      method: "PATCH",
      path: "/user/tags/{tag_id}",
      operationId: "PATCH_user-tags-tag_id",
      inputSchema: z
        .object({ tag_id: tagIdShape, name: z.string().min(1).describe("New name of the tag.") })
        .strict(),
      run: ({ tag_id, ...payload }, client) => client.updateTag(tag_id, payload),
    }),
    defineTool({
      name: "listTagShows",
      description: "List all shows under a tag.",
      method: "GET",
      path: "/user/tags/{tag_id}/shows",
      operationId: "GET_user-tags-tag_id-shows",
      inputSchema: z
        .object({ tag_id: tagIdShape, embed: z.enum(["show"]).optional().describe("Embed full show info.") })
        .strict(),
      run: ({ tag_id, ...query }, client) => client.listTagShows(tag_id, query),
    }),
    defineTool({
      name: "untagShow",
      description: "Remove a tag from a show.",
      method: "DELETE",
      path: "/user/tags/{tag_id}/shows/{show_id}",
      operationId: "DELETE_user-tags-tag_id-shows-show_id",
      inputSchema: z.object({ tag_id: tagIdShape, show_id: showIdShape }).strict(),
      run: (input, client) => client.untagShow(input.tag_id, input.show_id),
    }),
    defineTool({
      name: "tagShow",
      description: "Tag a show with a specific tag.",
      method: "PUT",
      path: "/user/tags/{tag_id}/shows/{show_id}",
      operationId: "PUT_user-tags-tag_id-shows-show_id",
      inputSchema: z.object({ tag_id: tagIdShape, show_id: showIdShape }).strict(),
      run: (input, client) => client.tagShow(input.tag_id, input.show_id),
    }),
    defineTool({
      name: "listEpisodeVotes",
      description: "List the episodes the user voted for.",
      method: "GET",
      path: "/user/votes/episodes",
      operationId: "GET_user-votes-episodes",
      inputSchema: z.object({}).strict(),
      run: (_input, client) => client.listEpisodeVotes(),
    }),
    defineTool({
      name: "deleteEpisodeVote",
      description: "Remove an episode vote.",
      method: "DELETE",
      path: "/user/votes/episodes/{episode_id}",
      operationId: "DELETE_user-votes-episodes-episode_id",
      inputSchema: z.object({ episode_id: episodeIdShape }).strict(),
      run: (input, client) => client.deleteEpisodeVote(input.episode_id),
    }),
    defineTool({
      name: "getEpisodeVote",
      description: "Check whether the user voted for an episode.",
      method: "GET",
      path: "/user/votes/episodes/{episode_id}",
      operationId: "GET_user-votes-episodes-episode_id",
      inputSchema: z.object({ episode_id: episodeIdShape }).strict(),
      run: (input, client) => client.getEpisodeVote(input.episode_id),
    }),
    defineTool({
      name: "voteEpisode",
      description: "Vote for an episode.",
      method: "PUT",
      path: "/user/votes/episodes/{episode_id}",
      operationId: "PUT_user-votes-episodes-episode_id",
      inputSchema: z
        .object({ episode_id: episodeIdShape, vote: voteShape, voted_at: votedAtShape })
        .strict(),
      run: ({ episode_id, ...payload }, client) => client.voteEpisode(episode_id, payload),
    }),
    defineTool({
      name: "listShowVotes",
      description: "List the shows the user voted for.",
      method: "GET",
      path: "/user/votes/shows",
      operationId: "GET_user-votes-shows",
      inputSchema: z.object({ embed: z.enum(["show"]).optional().describe("Embed full show info.") }).strict(),
      run: (input, client) => client.listShowVotes(input),
    }),
    defineTool({
      name: "deleteShowVote",
      description: "Remove a show vote.",
      method: "DELETE",
      path: "/user/votes/shows/{show_id}",
      operationId: "DELETE_user-votes-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape }).strict(),
      run: (input, client) => client.deleteShowVote(input.show_id),
    }),
    defineTool({
      name: "getShowVote",
      description: "Check whether the user voted for a show.",
      method: "GET",
      path: "/user/votes/shows/{show_id}",
      operationId: "GET_user-votes-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape }).strict(),
      run: (input, client) => client.getShowVote(input.show_id),
    }),
    defineTool({
      name: "voteShow",
      description: "Vote for a show.",
      method: "PUT",
      path: "/user/votes/shows/{show_id}",
      operationId: "PUT_user-votes-shows-show_id",
      inputSchema: z.object({ show_id: showIdShape, vote: voteShape, voted_at: votedAtShape }).strict(),
      run: ({ show_id, ...payload }, client) => client.voteShow(show_id, payload),
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Re-exported for consumers that build typed mark payloads. */
export type { MarkType };
