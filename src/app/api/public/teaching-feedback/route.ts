import { NextRequest, NextResponse } from "next/server";
import { supabaseService } from "@/lib/supabaseService";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { resolveOpenTeachingForm } from "@/lib/publicFeedback";
import {
  MAX_SUBMISSION_BYTES,
  SUBMISSIONS_PER_IP_PER_HOUR,
  exceedsDeclaredSize,
  jsonByteLength,
} from "@/lib/feedbackLimits";
import { normalizeCustomQuestions, normalizeOptionalQuestionIds } from "@/lib/teaching-feedback-questions";
import { isValidTeachingFeedbackAnswers } from "@/lib/teaching-feedback-submit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing ID" }, { status: 400 });
    }

    const gate = await resolveOpenTeachingForm(id);

    if (!gate.ok) {
      return NextResponse.json(
        gate.closed ? { error: gate.error, status: "closed" } : { error: gate.error },
        { status: gate.status }
      );
    }

    return NextResponse.json({
      id: gate.form.id,
      title: gate.form.title,
      activity_date: gate.form.activity_date,
      activity_type: gate.form.activity_type,
      optional_questions: normalizeOptionalQuestionIds(gate.form.optional_questions),
      custom_questions: normalizeCustomQuestions(gate.form.custom_questions),
    });
  } catch (error) {
    console.error("Teaching feedback fetch error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (exceedsDeclaredSize(req)) {
    return NextResponse.json({ error: "Submission too large" }, { status: 413 });
  }

  if (!checkRateLimit(`teaching-feedback-submit:${clientIp(req)}`, SUBMISSIONS_PER_IP_PER_HOUR)) {
    return NextResponse.json(
      { error: "Too many submissions from this device. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const { form_id, answers } = body;

    if (!form_id || !answers) {
      return NextResponse.json({ error: "Missing Data" }, { status: 400 });
    }

    const gate = await resolveOpenTeachingForm(form_id);

    if (!gate.ok) {
      return NextResponse.json(
        gate.closed
          ? { error: "This teaching feedback form is now closed.", status: "closed" }
          : { error: gate.error },
        { status: gate.status }
      );
    }

    const includedOptional = normalizeOptionalQuestionIds(gate.form.optional_questions);
    const customQuestions = normalizeCustomQuestions(gate.form.custom_questions);
    if (!isValidTeachingFeedbackAnswers(answers, includedOptional, customQuestions.length) || jsonByteLength(answers) > MAX_SUBMISSION_BYTES) {
      return NextResponse.json({ error: "Invalid answers" }, { status: 400 });
    }

    const { error } = await supabaseService.from("teaching_feedback_responses").insert({
      form_id: gate.form.id,
      answers,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error("Teaching feedback submission error:", error);
      return NextResponse.json({ error: "Submission Failed" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Teaching feedback submission error:", error);
    return NextResponse.json({ error: "Invalid Request" }, { status: 400 });
  }
}
