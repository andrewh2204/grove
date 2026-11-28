import { createFileRoute } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { EmptyPage } from "@/components/grove/empty-page";
import { grovePageHead } from "@/lib/grove-page-head";

export const Route = createFileRoute("/me")({
  head: () => grovePageHead("Me", "Your personal chess progress and growth in Grove."),
  component: Me,
});

function Me() {
  return <EmptyPage title="Me" subtitle="Growing at your own pace." empty="Your story starts here." icon={UserRound} />;
}