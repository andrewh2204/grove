// Each tab has its own share title; the root only supplies shared defaults.
// The share image is set here, per route, never in __root (see the note there).
// Update SITE when Grove moves to its own domain: link previews need a full address.
const SITE = "https://grove-chess.lovable.app";
const SHARE_IMAGE = `${SITE}/og-image.jpg`;

export function grovePageHead(tab: string, description: string, shareTitle = `${tab} · Grove`) {
  return {
    meta: [
      { title: `${tab} · Grove` },
      { name: "description", content: description },
      { property: "og:title", content: shareTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:image", content: SHARE_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Grove: a free chess trainer that grows with your games, beside a glowing tree" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: SHARE_IMAGE },
    ],
  };
}
