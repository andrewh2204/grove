import { createFileRoute } from "@tanstack/react-router";
import { Leaf } from "lucide-react";
import { EmptyPage } from "@/components/grove/empty-page";
import { grovePageHead } from "@/lib/grove-page-head";

export const Route = createFileRoute("/train")({
  head: () => grovePageHead("Train", "Practice chess openings and strengthen your skills with Grove."),
  component: Train,
});

function Train() {
  return <EmptyPage title="Train" subtitle="A little practice. Stronger roots." empty="No training yet." icon={Leaf} />;
}