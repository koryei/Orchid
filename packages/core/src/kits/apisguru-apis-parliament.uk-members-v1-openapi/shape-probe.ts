import type { House } from "./models";
import type { GetMemberParams, MemberVotingParams, RequestOptions } from "./params";
import { OrchidClient } from "./client";

/**
 * Compile-time checks that the generated methods keep their declared
 * parameter and option shapes for a few representative operations.
 */
export async function shapeProbe(client: OrchidClient): Promise<void> {
  const options: RequestOptions = {};
  const memberParams: GetMemberParams = { detailsForDate: "2024-01-31" };
  const voting: MemberVotingParams = { house: 1 as House, page: 2 };
  const member = await client.getMember(1, memberParams, options);
  const votes = await client.getMemberVoting(1, voting, options);
  const houses: House[] = [1, 2];
  void member;
  void votes;
  void houses;
}
