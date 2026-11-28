// Each tab has its own share title; the root only supplies shared defaults.
export function grovePageHead(tab: string, description: string) {
  return {
    meta: [
      { title: `${tab} · Grove` },
      { name: "description", content: description },
      { property: "og:title", content: `${tab} · Grove` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}