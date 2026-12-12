/**
 * Typed surface of every OpenAPI operation exposed by the IP Messaging client.
 *
 * The methods are installed from the route table at load time, so this file
 * only declares their precise parameter and return types.
 */
import type { RequestOptions } from "./engine";
import type * as F from "./client-types";
import type * as P from "./pages";
import type * as T from "./types";

/** One SDK method: positional arguments in, one decoded resource out. */
type Call<A extends readonly unknown[], R> = (...args: A) => Promise<R>;

type Path2 = [string, string, RequestOptions?];
type Path3 = [string, string, string, RequestOptions?];

export interface IpMessagingApi {
  listCredentials: Call<[F.PageQuery?, RequestOptions?], P.CredentialPage>;
  createCredential: Call<[F.CreateCredentialForm, RequestOptions?], T.Credential>;
  deleteCredential: Call<[string, RequestOptions?], void>;
  fetchCredential: Call<[string, RequestOptions?], T.Credential>;
  updateCredential: Call<[string, F.UpdateCredentialForm, RequestOptions?], T.Credential>;
  listServices: Call<[F.PageQuery?, RequestOptions?], P.ServicePage>;
  createService: Call<[F.CreateServiceForm, RequestOptions?], T.Service>;
  listBindings: Call<[string, F.ListBindingsQuery?, RequestOptions?], P.BindingPage>;
  deleteBinding: Call<[string, string, RequestOptions?], void>;
  fetchBinding: Call<[string, string, RequestOptions?], T.Binding>;
  listChannels: Call<[string, F.ListChannelsQuery?, RequestOptions?], P.ChannelPage>;
  createChannel: Call<[string, F.CreateChannelForm, RequestOptions?], T.Channel>;
  listInvites: Call<[string, string, F.ListInvitesQuery?, RequestOptions?], P.InvitePage>;
  createInvite: Call<[string, string, F.CreateInviteForm, RequestOptions?], T.Invite>;
  deleteInvite: Call<Path3, void>;
  fetchInvite: Call<Path3, T.Invite>;
  listMembers: Call<[string, string, F.ListMembersQuery?, RequestOptions?], P.MemberPage>;
  createMember: Call<[string, string, F.CreateMemberForm, RequestOptions?], T.Member>;
  deleteMember: Call<Path3, void>;
  fetchMember: Call<Path3, T.Member>;
  updateMember: Call<[string, string, string, F.UpdateMemberForm, RequestOptions?], T.Member>;
  listMessages: Call<[string, string, F.ListMessagesQuery?, RequestOptions?], P.MessagePage>;
  createMessage: Call<[string, string, F.CreateMessageForm, RequestOptions?], T.Message>;
  deleteMessage: Call<Path3, void>;
  fetchMessage: Call<Path3, T.Message>;
  updateMessage: Call<[string, string, string, F.UpdateMessageForm, RequestOptions?], T.Message>;
  listChannelWebhooks: Call<[string, string, F.PageQuery?, RequestOptions?], P.ChannelWebhookPage>;
  createChannelWebhook: Call<[string, string, F.CreateChannelWebhookForm, RequestOptions?], T.ChannelWebhook>;
  deleteChannelWebhook: Call<Path3, void>;
  fetchChannelWebhook: Call<Path3, T.ChannelWebhook>;
  updateChannelWebhook: Call<[string, string, string, F.UpdateChannelWebhookForm, RequestOptions?], T.ChannelWebhook>;
  deleteChannel: Call<[string, string, RequestOptions?], void>;
  fetchChannel: Call<[string, string, RequestOptions?], T.Channel>;
  updateChannel: Call<[string, string, F.UpdateChannelForm, RequestOptions?], T.Channel>;
  listRoles: Call<[string, F.PageQuery?, RequestOptions?], P.RolePage>;
  createRole: Call<[string, F.CreateRoleForm, RequestOptions?], T.Role>;
  deleteRole: Call<[string, string, RequestOptions?], void>;
  fetchRole: Call<[string, string, RequestOptions?], T.Role>;
  updateRole: Call<[string, string, F.UpdateRoleForm, RequestOptions?], T.Role>;
  listUsers: Call<[string, F.PageQuery?, RequestOptions?], P.UserPage>;
  createUser: Call<[string, F.CreateUserForm, RequestOptions?], T.User>;
  deleteUser: Call<[string, string, RequestOptions?], void>;
  fetchUser: Call<[string, string, RequestOptions?], T.User>;
  updateUser: Call<[string, string, F.UpdateUserForm, RequestOptions?], T.User>;
  listUserBindings: Call<[string, string, F.ListUserBindingsQuery?, RequestOptions?], P.UserBindingPage>;
  deleteUserBinding: Call<Path3, void>;
  fetchUserBinding: Call<Path3, T.UserBinding>;
  listUserChannels: Call<[string, string, F.PageQuery?, RequestOptions?], P.UserChannelPage>;
  deleteUserChannel: Call<Path3, void>;
  fetchUserChannel: Call<Path3, T.UserChannel>;
  updateUserChannel: Call<[string, string, string, F.UpdateUserChannelForm, RequestOptions?], T.UserChannel>;
  deleteService: Call<[string, RequestOptions?], void>;
  fetchService: Call<[string, RequestOptions?], T.Service>;
  updateService: Call<[string, F.UpdateServiceForm, RequestOptions?], T.Service>;
}
