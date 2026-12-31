import { invitePicture, LINK_SIZE } from "@/lib/invite/picture";
import { loadInviter } from "@/lib/invite/server";

export const alt = "Two Futero player cards, one against the other";
export const size = LINK_SIZE;
export const contentType = "image/jpeg";

/** The picture chats show under an invite link. */
export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  return invitePicture(await loadInviter((await params).username), LINK_SIZE);
}
