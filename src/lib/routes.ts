// Page addresses. Kept free of app state so both server and client components can use them.

export const isCommunityPlaceId = (id: string) => id.startsWith("c-");

/**
 * The page of a place. Built-in places are pre-rendered at /p/{id}; community places are added after
 * the site is built, so they share one page that reads the id from the query string.
 */
export const placeHref = (id: string) =>
  isCommunityPlaceId(id) ? `/place/?id=${encodeURIComponent(id)}` : `/p/${encodeURIComponent(id)}/`;

/** `href` with one more query parameter. */
export const withQuery = (href: string, query: string) => `${href}${href.includes("?") ? "&" : "?"}${query}`;
