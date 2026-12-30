import { AppShell } from "@/components/app-shell";
import { ChatWorkspace } from "@/components/chat-workspace";

export const metadata = { title: "Ask ClarioAI" };

export default function ChatPage() {
  return (
    <AppShell flush>
      <ChatWorkspace />
    </AppShell>
  );
}