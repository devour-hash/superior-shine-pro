const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Vary": "Origin",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

const allowedServices = new Set([
  "driveways", "siding", "decks", "fences", "gutters", "bundle", "other",
]);

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 12000) return json({ error: "Request too large" }, 413);

  let input: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 12000) return json({ error: "Request too large" }, 413);
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid request" }, 400);
    input = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  // Honeypot: quietly accept bot submissions without writing them to the database.
  if (typeof input.website === "string" && input.website.trim()) {
    return json({ ok: true });
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const service = typeof input.service === "string" ? input.service : "";
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const digits = phone.replace(/\D/g, "");
  const turnstileToken = typeof input.turnstileToken === "string" ? input.turnstileToken : "";
  const formStartedAt = Number(input.formStartedAt);

  if (!name || name.length > 120) return json({ error: "Enter a valid name." }, 400);
  if (phone.length < 7 || phone.length > 40 || digits.length < 7) {
    return json({ error: "Enter a valid phone number." }, 400);
  }
  if (!allowedServices.has(service)) return json({ error: "Choose a valid service." }, 400);
  if (address.length > 240 || notes.length > 2000) return json({ error: "Some fields are too long." }, 400);
  if (!Number.isFinite(formStartedAt) || Date.now() - formStartedAt < 3000 || Date.now() - formStartedAt > 86400000) {
    return json({ error: "Please reload the form and try again." }, 400);
  }

  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
  const expectedHostname = Deno.env.get("TURNSTILE_EXPECTED_HOSTNAME");
  if (!turnstileSecret || !expectedHostname || !turnstileToken || turnstileToken.length > 2048) {
    console.error("Turnstile server configuration or token is missing.");
    return json({ error: "The request service is unavailable." }, 503);
  }

  try {
    const verifyBody = new FormData();
    verifyBody.set("secret", turnstileSecret);
    verifyBody.set("response", turnstileToken);
    const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: verifyBody,
    });
    const verification = await verifyResponse.json();
    if (!verifyResponse.ok || verification.success !== true ||
        typeof verification.hostname !== "string" ||
        verification.hostname.toLowerCase() !== expectedHostname.trim().toLowerCase()) {
      return json({ error: "Spam protection check failed. Please try again." }, 400);
    }
  } catch {
    console.error("Cloudflare Turnstile verification could not be reached.");
    return json({ error: "Spam protection is temporarily unavailable. Please try again." }, 503);
  }

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  const legacySecret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  let secretKey = legacySecret || "";
  try {
    if (secretKeysRaw) secretKey = JSON.parse(secretKeysRaw).default || secretKey;
  } catch {
    console.error("Supabase secret-key settings could not be read.");
  }
  if (!projectUrl || !secretKey) {
    console.error("Supabase server configuration is missing.");
    return json({ error: "The request service is unavailable." }, 503);
  }

  try {
    const response = await fetch(`${projectUrl.replace(/\/$/, "")}/rest/v1/quote_requests`, {
      method: "POST",
      headers: {
        apikey: secretKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        name,
        phone,
        address: address || null,
        service,
        notes: notes || null,
        status: "new",
      }),
    });

    if (!response.ok) {
      console.error("Saving a quote request failed with HTTP", response.status);
      return json({ error: "The request could not be saved." }, 500);
    }
    return json({ ok: true });
  } catch {
    console.error("Supabase could not be reached while saving a quote request.");
    return json({ error: "The request service is unavailable." }, 503);
  }
});
