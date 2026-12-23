import Link from "next/link";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";
import { ChatView } from "@/components/social/ChatView";

export const metadata = { title: "Chat" };

export default function ChatPage(props: PageProps<"/community/chat/[username]">) {
  return (
    <>
      <Header
        title={
          <Link href="/community" className="-my-2 inline-flex items-center gap-1 py-2 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> Friends
          </Link>
        }
      />
      <Suspense fallback={null}>
        <Chat params={props.params} />
      </Suspense>
    </>
  );
}

async function Chat({ params }: { params: PageProps<"/community/chat/[username]">["params"] }) {
  const { username } = await params;
  return <ChatView username={decodeURIComponent(username).toLowerCase()} />;
}
