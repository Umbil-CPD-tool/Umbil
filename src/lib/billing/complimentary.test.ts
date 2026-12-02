import assert from "node:assert/strict";
import { before, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

/**
 * Runs the real access code against a stubbed Supabase REST layer.
 * The URL is a placeholder and fetch is replaced, so nothing can reach a live project.
 */
const SUPABASE_URL = "http://supabase.test";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const VALID_TOKEN = "valid-token";
const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;
const FUTURE = new Date(NOW + 5 * DAY_MS).toISOString();
const PAST = new Date(NOW - 5 * DAY_MS).toISOString();

type Row = Record<string, unknown>;
type RecordedCall = { method: string; table: string; body: Row | null };

type World = {
  profile: Row | null;
  notice: Row | null;
  usage: Row[];
  noticeFails: boolean;
};

const freshWorld = (): World => ({
  profile: { id: USER_ID, email: "gp@example.com", is_pro: false, is_admin: false, subscription_status: null },
  notice: null,
  usage: [],
  noticeFails: false,
});

let world = freshWorld();
let calls: RecordedCall[] = [];
let inFlight = 0;
/** One wave is a group of requests that overlap. Sequential awaits each start a new wave. */
let waves = 0;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const respond = (method: string, url: URL, body: Row | null): Response => {
  if (url.pathname === "/auth/v1/user") {
    return json({ id: USER_ID, aud: "authenticated", email: world.profile?.email ?? "gp@example.com" });
  }

  const table = url.pathname.replace("/rest/v1/", "");
  calls.push({ method, table, body });

  if (table === "profiles") {
    if (method === "PATCH") {
      if (world.profile && body) world.profile = { ...world.profile, ...body };
      return new Response(null, { status: 204 });
    }
    return json(world.profile ? [world.profile] : []);
  }
  if (table === "pro_access_notices") {
    if (world.noticeFails) return json({ message: "boom", code: "XX000" }, 500);
    return json(world.notice ? [world.notice] : []);
  }
  if (table === "usage_tracking") return json(world.usage);

  throw new Error(`Unexpected request in test: ${method} ${url.pathname}`);
};

const stubFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Row) : null;

  if (inFlight === 0) waves += 1;
  inFlight += 1;
  try {
    // Yield so requests started together are seen as overlapping.
    await new Promise((resolve) => setTimeout(resolve, 5));
    return respond(method, url, body);
  } finally {
    inFlight -= 1;
  }
};

type Complimentary = typeof import("./complimentary");
type AllowanceRoute = typeof import("@/app/api/usage/allowance/route");

let complimentary: Complimentary;
let allowanceRoute: AllowanceRoute;

before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_KEY = "test-service-key";
  globalThis.fetch = stubFetch as typeof fetch;
  complimentary = await import("./complimentary");
  allowanceRoute = await import("@/app/api/usage/allowance/route");
});

beforeEach(() => {
  world = freshWorld();
  calls = [];
  inFlight = 0;
  waves = 0;
});

const profileWrites = () => calls.filter((call) => call.table === "profiles" && call.method === "PATCH");

describe("readProNotice", () => {
  it("returns the notice for a student or clinician offer", async () => {
    world.notice = { offer: "student", access_until: FUTURE };
    assert.deepEqual(await complimentary.readProNotice(USER_ID), { offer: "student", access_until: FUTURE });

    world.notice = { offer: "clinician", access_until: PAST };
    assert.deepEqual(await complimentary.readProNotice(USER_ID), { offer: "clinician", access_until: PAST });
  });

  it("returns nothing when there is no notice, no end date, or an unknown offer", async () => {
    assert.equal(await complimentary.readProNotice(USER_ID), null);

    world.notice = { offer: "student", access_until: null };
    assert.equal(await complimentary.readProNotice(USER_ID), null);

    world.notice = { offer: "team", access_until: FUTURE };
    assert.equal(await complimentary.readProNotice(USER_ID), null);
  });

  it("returns nothing when the notice lookup fails", async () => {
    world.notice = { offer: "student", access_until: FUTURE };
    world.noticeFails = true;
    assert.equal(await complimentary.readProNotice(USER_ID), null);
  });

  it("never returns a notice for the kept support login", async () => {
    world.notice = { offer: "clinician", access_until: PAST };
    world.profile = { ...world.profile, email: "  Umbil.Support@gmail.com " };
    assert.equal(await complimentary.readProNotice(USER_ID), null);
  });

  it("still returns the notice when the profile row is missing", async () => {
    world.profile = null;
    world.notice = { offer: "clinician", access_until: FUTURE };
    assert.deepEqual(await complimentary.readProNotice(USER_ID), { offer: "clinician", access_until: FUTURE });
  });

  it("reads the email and the notice together, not one after the other", async () => {
    world.notice = { offer: "clinician", access_until: FUTURE };
    await complimentary.readProNotice(USER_ID);
    assert.equal(waves, 1);
    assert.equal(calls.length, 2);
  });
});

describe("settleComplimentaryAccess", () => {
  it("ends complimentary Pro once the notice window has passed", async () => {
    world.profile = { ...world.profile, is_pro: true };
    world.notice = { offer: "clinician", access_until: PAST };

    await complimentary.settleComplimentaryAccess(USER_ID);

    assert.deepEqual(profileWrites().map((call) => call.body), [{ is_pro: false }]);
    assert.equal(world.profile?.is_pro, false);
  });

  it("leaves access alone while the notice window is open or when there is no notice", async () => {
    world.profile = { ...world.profile, is_pro: true };
    await complimentary.settleComplimentaryAccess(USER_ID);

    world.notice = { offer: "student", access_until: FUTURE };
    await complimentary.settleComplimentaryAccess(USER_ID);

    assert.equal(profileWrites().length, 0);
    assert.equal(world.profile?.is_pro, true);
  });

  it("never removes Pro from admins, paying accounts, or the support login", async () => {
    world.notice = { offer: "clinician", access_until: PAST };

    world.profile = { ...freshWorld().profile, is_pro: true, is_admin: true };
    await complimentary.settleComplimentaryAccess(USER_ID);

    for (const status of ["active", "trialing", "past_due"]) {
      world.profile = { ...freshWorld().profile, is_pro: true, subscription_status: status };
      await complimentary.settleComplimentaryAccess(USER_ID);
    }

    world.profile = { ...freshWorld().profile, is_pro: true, email: "umbil.support@gmail.com" };
    await complimentary.settleComplimentaryAccess(USER_ID);

    assert.equal(profileWrites().length, 0);
  });

  it("does not write when the account is already on the free plan", async () => {
    world.notice = { offer: "clinician", access_until: PAST };
    await complimentary.settleComplimentaryAccess(USER_ID);
    assert.equal(profileWrites().length, 0);
  });
});

const getAllowance = async (token: string | null = VALID_TOKEN) => {
  const response = await allowanceRoute.GET(
    new NextRequest("http://localhost/api/usage/allowance", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    })
  );
  return { status: response.status, body: (await response.json()) as Row };
};

const thisMonth = new Date(NOW).toISOString();

describe("GET /api/usage/allowance", () => {
  it("rejects a request without a token", async () => {
    const { status, body } = await getAllowance(null);
    assert.equal(status, 401);
    assert.deepEqual(body, { error: "Unauthorized" });
    assert.equal(calls.length, 0);
  });

  it("reports this month's use against the free caps", async () => {
    world.usage = [
      { feature: "ask_questions", usage_count: 4, last_reset_date: thisMonth },
      { feature: "tools", usage_count: 1, last_reset_date: thisMonth },
    ];

    const { status, body } = await getAllowance();
    const questions = body.questions as { used: number; limit: number; remaining: number };

    assert.equal(status, 200);
    assert.equal(body.unlimited, false);
    assert.equal(body.transition, null);
    assert.equal(questions.used, 4);
    assert.equal(questions.remaining, questions.limit - 4);
  });

  it("marks paying and Pro accounts as unlimited", async () => {
    world.profile = { ...world.profile, is_pro: true };
    assert.equal((await getAllowance()).body.unlimited, true);

    world.profile = { ...freshWorld().profile, subscription_status: "trialing" };
    assert.equal((await getAllowance()).body.unlimited, true);
  });

  it("shows the transition offer while complimentary access is ending", async () => {
    world.profile = { ...world.profile, is_pro: true };
    world.notice = { offer: "clinician", access_until: FUTURE };

    const { body } = await getAllowance();
    const transition = body.transition as { offer: string; accessUntil: string; endsLabel: string };

    assert.equal(body.unlimited, true);
    assert.equal(transition.offer, "clinician");
    assert.equal(transition.accessUntil, FUTURE);
    assert.equal(
      transition.endsLabel,
      new Date(FUTURE).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/London",
      })
    );
  });

  it("hides the transition offer from accounts that already pay", async () => {
    world.profile = { ...world.profile, is_pro: true, subscription_status: "active" };
    world.notice = { offer: "clinician", access_until: FUTURE };
    assert.equal((await getAllowance()).body.transition, null);
  });

  it("ends expired complimentary access before reporting the allowance", async () => {
    world.profile = { ...world.profile, is_pro: true };
    world.notice = { offer: "student", access_until: PAST };

    const { body } = await getAllowance();
    const transition = body.transition as { offer: string };

    assert.equal(body.unlimited, false);
    assert.equal(transition.offer, "student");
    assert.deepEqual(profileWrites().map((call) => call.body), [{ is_pro: false }]);
  });

  it("answers in two round trips: sign-in check, then access with usage together", async () => {
    world.notice = { offer: "clinician", access_until: FUTURE };
    await getAllowance();
    assert.equal(waves, 2);
    assert.equal(calls.filter((call) => call.table === "pro_access_notices").length, 1);
  });
});

describe("settleAccess", () => {
  it("reads the profile and notice together, even when complimentary Pro must end", async () => {
    world.profile = { ...world.profile, is_pro: true };
    world.notice = { offer: "clinician", access_until: PAST };

    const access = await complimentary.settleAccess(USER_ID);

    assert.equal(access.is_pro, false);
    assert.equal(access.notice?.offer, "clinician");
    assert.equal(calls.filter((call) => call.table === "profiles" && call.method !== "PATCH").length, 1);
    assert.equal(calls.filter((call) => call.table === "pro_access_notices").length, 1);
    assert.deepEqual(profileWrites().map((call) => call.body), [{ is_pro: false }]);
  });
});
