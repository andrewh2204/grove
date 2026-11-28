import { createFileRoute } from "@tanstack/react-router";
import { Swords } from "lucide-react";
import { EmptyPage } from "@/components/grove/empty-page";
import { grovePageHead } from "@/lib/grove-page-head";

export const Route = createFileRoute("/games")({
  head: () => grovePageHead("Games", "Your chess games and game reviews in Grove."),
  component: Games,
});

function Games() {
  return <EmptyPage title="Games" subtitle="Every game is a seed." empty="No games yet." icon={Swords} />;
}