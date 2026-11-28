import { createFileRoute } from "@tanstack/react-router";
import { Sprout } from "lucide-react";
import { EmptyPage } from "@/components/grove/empty-page";
import { grovePageHead } from "@/lib/grove-page-head";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => grovePageHead("Grow", "Your personal chess growth in Grove, a free chess training app."),
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return (
    <EmptyPage title="Grow" subtitle="Your chess, taking root." empty="Nothing planted yet." icon={Sprout} />
  );
}
