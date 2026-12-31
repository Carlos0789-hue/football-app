import { invitePicture, STORY_SIZE } from "@/lib/invite/picture";
import { loadInviter } from "@/lib/invite/server";

/** The invite as a tall picture, for stories and group chats. */
export async function GET(_: Request, { params }: RouteContext<"/join/[username]/picture">) {
  return invitePicture(await loadInviter((await params).username), STORY_SIZE);
}
