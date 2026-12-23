const SUPABASE_URL = "https://trfxkzblxdzlghhrytpv.supabase.co";
const SUPABASE_KEY = "sb_publishable_negkkrCwAbe_GLnSNwl4XA_t74V1530";
const SITE_URL = "https://giftstackchristmas.netlify.app";

function escapeAttr(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function fallbackNameFromSlug(slug: string): string {
  const cleaned = slug.replace(/-\d+$/, "").replace(/[-_]+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 24);
}

async function fetchOwnerName(slug: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);
  try {
    const url = `${SUPABASE_URL}/rest/v1/stacks?id=eq.${encodeURIComponent(slug)}&select=owner&limit=1`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      signal: controller.signal,
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0 && typeof rows[0].owner === "string") {
        const owner = rows[0].owner.trim();
        if (owner) return owner.slice(0, 24);
      }
    }
  } catch {
  } finally {
    clearTimeout(timeout);
  }
  return fallbackNameFromSlug(slug);
}

export default async (request: Request, context: { next: () => Promise<Response> }) => {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("s") || "").trim();
  if (!slug) return context.next();

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  const owner = await fetchOwnerName(slug);
  if (!owner) return response;

  const safeOwner = escapeAttr(owner);
  const title = `Leave ${safeOwner} a Christmas message!`;
  const desc = `Tap to leave ${safeOwner} a Christmas message and a gift too — it stays sealed until December 25th!`;
  const fullUrl = escapeAttr(`${SITE_URL}/?s=${encodeURIComponent(slug)}`);

  let html = await response.text();
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${title} — GiftStack</title>`);
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/i,
    `<meta property="og:title" content="${title}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/i,
    `<meta property="og:description" content="${desc}" />`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*" \/>/i,
    `<meta property="og:url" content="${fullUrl}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/i,
    `<meta name="twitter:title" content="${title}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/i,
    `<meta name="twitter:description" content="${desc}" />`
  );

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
