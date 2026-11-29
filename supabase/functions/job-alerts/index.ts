import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "npm:resend@2.0.0";

// Weekly job alerts (pg_cron -> ping_job_alerts -> here).
// job_alert_batch() picks members and matching posts and marks them sent.
// POST: x-digest-secret header (same Vault secret as the other digests).
// GET ?u=<user id>&t=<signature>: one-click "stop job alerts" link from the
// email (no sign-in), then redirects to a confirmation page on the site.

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://muslimprosnet.com";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

async function sign(userId: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`job-alerts:${userId}`));
  return Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

const FN_URL = `${Deno.env.get("SUPABASE_URL")}/functions/v1/job-alerts`;

const KIND: Record<string, string> = { job: "Job", internship: "Internship", contract: "Contract / freelance", volunteer: "Volunteer" };

type Job = { id: string; kind: string; title: string; business: string | null; workplace: string; city: string | null; state: string | null };
type Row = { user_id: string; email: string; first_name: string | null; jobs: Job[] };

serve(async (req) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  const expected = Deno.env.get("DIGEST_SECRET");

  const params = new URL(req.url).searchParams;
  if (req.method === "GET" || params.has("u")) {
    // GET = link clicked; POST with ?u&t = mail app's one-click unsubscribe.
    const u = params.get("u") ?? "";
    const t = params.get("t") ?? "";
    const ok = !!expected && /^[0-9a-f-]{36}$/i.test(u) && t === (await sign(u, expected));
    if (ok) {
      const { error } = await supabase.rpc("stop_job_alerts", { _user_id: u });
      if (error) console.error("stop_job_alerts failed", error);
    }
    if (req.method !== "GET") return json({ success: ok }, ok ? 200 : 400);
    return new Response(null, { status: 302, headers: { Location: `${SITE}/unsubscribed?what=job-alerts${ok ? "" : "&error=1"}` } });
  }

  if (!expected || (req.headers.get("x-digest-secret") ?? "") !== expected) {
    return json({ success: false, error: "Forbidden" }, 403);
  }

  try {
    const { data, error } = await supabase.rpc("job_alert_batch");
    if (error) throw error;
    const rows = (data ?? []) as Row[];
    let sent = 0;
    for (const r of rows) {
      const items = r.jobs
        .map((j) => {
          const where = j.workplace === "remote" ? "Remote" : [j.city, j.state].filter(Boolean).join(", ") || (j.workplace === "hybrid" ? "Hybrid" : "On-site");
          const meta = [KIND[j.kind] ?? j.kind, j.business, where].filter(Boolean).join(" · ");
          return `<tr><td style="padding:12px 0;border-bottom:1px solid #e5e7eb">
            <a href="${SITE}/jobs/${j.id}" style="color:#346b47;font-weight:600;text-decoration:none">${esc(j.title)}</a><br>
            <span style="color:#6b7280;font-size:14px">${esc(meta)}</span></td></tr>`;
        })
        .join("");
      const n = r.jobs.length;
      const stop = `${FN_URL}?u=${r.user_id}&t=${await sign(r.user_id, expected)}`;
      const hi = r.first_name ? `Assalamu alaikum ${esc(r.first_name)},` : "Assalamu alaikum,";
      const { error: sendError } = await resend.emails.send({
        from: "Muslim Pros Network <contact@muslimprosnet.com>",
        to: [r.email],
        headers: { "List-Unsubscribe": `<${stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        subject: n === 1 ? `New opportunity: ${r.jobs[0].title}` : `${n} new opportunities for you`,
        html: `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#f4f4f2;padding:32px 12px">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#346b47;color:#fff;padding:20px 28px;font-size:20px;font-weight:700">Muslim Pros Network</td></tr>
<tr><td style="padding:24px 28px;font-size:15px;line-height:1.5;color:#111">
<p style="margin:0 0 8px">${hi}</p>
<p style="margin:0 0 8px">New on the Jobs &amp; Opportunities board that match what you're open to:</p>
<table width="100%" cellpadding="0" cellspacing="0">${items}</table>
<p style="margin:20px 0 0"><a href="${SITE}/careers" style="background:#346b47;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">See all opportunities</a></p>
</td></tr>
<tr><td style="padding:16px 28px;font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb">
You get this weekly email because your profile says you're open to work, internships or volunteering.
<a href="${stop}" style="color:#6b7280">Stop job alerts</a> (one click, no sign-in), or change it any time in
<a href="${SITE}/settings?tab=notifications" style="color:#6b7280">Settings</a>.
</td></tr></table></td></tr></table></body></html>`,
      });
      if (sendError) console.error("job alert send failed", r.user_id, sendError);
      else sent++;
    }
    return json({ success: true, members: rows.length, sent });
  } catch (err) {
    console.error("job-alerts error:", err);
    return json({ success: false, error: "Internal error" }, 500);
  }
});
