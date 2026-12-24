import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabase } from "@/lib/supabase";
import { supabaseService } from "@/lib/supabaseService";
import { CORS_HEADERS, corsPreflight } from "@/lib/cors";
import { checkRateLimit } from "@/lib/rate-limit";
import { CANONICAL_SITE_ORIGIN, escapeHtml, isSingleEmailAddress } from "@/lib/security";

const resend = new Resend(process.env.RESEND_API_KEY);
const UUID_PATH = /^\/t\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isPrivateHost = (hostname: string): boolean =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname.startsWith("10.") ||
  hostname.startsWith("192.168.") ||
  /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);

/** Only a teaching form on this site, or a same-network preview, may be emailed. */
const isAllowedInviteLink = (link: string, req: NextRequest): boolean => {
  try {
    const target = new URL(link);
    if (!UUID_PATH.test(target.pathname)) return false;

    const allowed = new Set(
      [CANONICAL_SITE_ORIGIN, process.env.NEXT_PUBLIC_SITE_URL, req.nextUrl.origin]
        .filter((value): value is string => Boolean(value))
        .map((value) => {
          try {
            return new URL(value).origin;
          } catch {
            return null;
          }
        })
        .filter((value): value is string => value !== null)
    );
    if (allowed.has(target.origin)) return true;

    const requestHost = req.nextUrl.hostname;
    return isPrivateHost(requestHost) && isPrivateHost(target.hostname);
  } catch {
    return false;
  }
};

export const OPTIONS = corsPreflight;

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.split("Bearer ")[1];
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
    }

    if (!checkRateLimit(`teaching-invite:${user.id}`, 40)) {
      return NextResponse.json({ error: "Too many invites. Please try again later." }, { status: 429, headers: CORS_HEADERS });
    }

    const { email, link, title } = await req.json();
    if (!email || !link) {
      return NextResponse.json({ error: "Email and link are required" }, { status: 400, headers: CORS_HEADERS });
    }
    if (!isSingleEmailAddress(email)) {
      return NextResponse.json({ error: "Enter a single valid email address" }, { status: 400, headers: CORS_HEADERS });
    }
    if (!isAllowedInviteLink(link, req)) {
      return NextResponse.json({ error: "Invalid invite link" }, { status: 400, headers: CORS_HEADERS });
    }

    const formId = new URL(link).pathname.split("/")[2];
    const { data: form } = await supabaseService
      .from("teaching_feedback_forms")
      .select("id, status")
      .eq("id", formId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!form || form.status === "closed") {
      return NextResponse.json({ error: "Invalid invite link" }, { status: 400, headers: CORS_HEADERS });
    }

    const safeLink = escapeHtml(link);
    const inviteTitle =
      typeof title === "string" && title.trim() ? title.replace(/[\r\n]+/g, " ").trim() : "Teaching Feedback";
    const safeTitle = escapeHtml(inviteTitle);

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 16px; color: #1a1a1a;">
        <h2 style="font-size: 24px; font-weight: bold; margin-bottom: 16px; color: #111827;">Teaching feedback: ${safeTitle}</h2>
        <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 24px;">Hello,</p>
        <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 32px;">
          Please share a few minutes of anonymous feedback on this teaching session. You do not need an Umbil account. Please do not include names or other identifying details.
        </p>
        <div style="text-align: center; margin-bottom: 32px;">
          <a href="${safeLink}" style="display: inline-block; background-color: #1FB8CD; color: #ffffff; font-weight: bold; font-size: 16px; text-decoration: none; padding: 14px 28px; border-radius: 8px;">
            Give teaching feedback
          </a>
        </div>
        <p style="font-size: 14px; line-height: 21px; color: #6b7280; margin-bottom: 16px;">
          If the button does not work, copy this link into your browser:<br/>
          <a href="${safeLink}" style="color: #1FB8CD; word-break: break-all;">${safeLink}</a>
        </p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
        <p style="font-size: 12px; color: #9ca3af; text-align: center;">Sent securely via Umbil</p>
      </div>
    `;

    const data = await resend.emails.send({
      from: "Umbil <noreply@notifications.umbil.co.uk>",
      to: email.trim(),
      subject: `Teaching feedback: ${inviteTitle}`,
      html: htmlContent,
    });

    if (data.error) {
      console.error("Resend error:", data.error);
      return NextResponse.json({ error: "Failed to send email" }, { status: 500, headers: CORS_HEADERS });
    }

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Teaching invite exception:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500, headers: CORS_HEADERS });
  }
}
