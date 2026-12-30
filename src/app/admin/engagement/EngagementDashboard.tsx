"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  briefingFilename,
  buildEngagementBriefingMarkdown,
  downloadTextFile,
} from "@/lib/engagement/exportReport";
import type { ModelSpendReport } from "@/lib/billing/modelSpend";
import type { ProAccessBreakdown } from "@/lib/engagement/proAccess";
import { changePct, formatChange, type EngagementPayload, type GrowthFunnelCounts } from "@/lib/engagement/types";
import {
  buildTrendCharts,
  DEFAULT_TREND_RANGE,
  isTrendRangeId,
  trendRangeLabel,
  TREND_RANGES,
  type TrendRangeId,
} from "@/lib/engagement/trendRange";
import { formatMinorUnits, type StripeRevenueSummary } from "@/lib/stripe/revenue";
import { ENGAGEMENT_SECTIONS, engagementStep } from "@/lib/engagement/dashboardSections";
import { mergeToolRows } from "@/lib/engagement/toolNames";
import ConversionJourney from "./ConversionJourney";
import styles from "./engagement.module.css";

const fmt = (value: number): string => Number(value).toLocaleString("en-GB");

const useChartInk = () => {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDark(root.classList.contains("dark"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark
    ? { dark, grid: "#3a3a3a", tick: "#d4d4d4", tooltipBg: "#1e1e1e", tooltipBorder: "#3a3a3a", label: "#ffffff" }
    : { dark, grid: "#e2e8f0", tick: "#64748b", tooltipBg: "#ffffff", tooltipBorder: "#e2e8f0", label: "#0f172a" };
};

const axisTick = { fill: "var(--umbil-muted)", fontSize: 12 };

const countTick = (value: number | string): string => fmt(Number(value));

const trendTooltipStyle = (ink: { tooltipBg: string; tooltipBorder: string; label: string }) => ({
  background: ink.tooltipBg,
  border: `1px solid ${ink.tooltipBorder}`,
  borderRadius: 10,
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
  color: ink.label,
  fontSize: 13,
  padding: "8px 10px",
});

type TrendSeries = {
  key: string;
  label: string;
  color: string;
};

const TrendPlot = ({
  data,
  series,
  tickGap,
}: {
  data: ReadonlyArray<Record<string, string | number>>;
  series: TrendSeries[];
  tickGap: number;
}) => {
  const ink = useChartInk();
  const tick = { ...axisTick, fill: ink.tick };
  return (
  <div className={styles.chart}>
    <ResponsiveContainer>
      <LineChart data={[...data]} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={ink.grid} />
        <XAxis dataKey="week" minTickGap={tickGap} tick={tick} tickMargin={8} stroke={ink.grid} />
        <YAxis
          domain={[0, "auto"]}
          allowDecimals={false}
          tick={tick}
          tickFormatter={countTick}
          width={52}
          stroke={ink.grid}
        />
        <Tooltip
          formatter={(value, name) => [fmt(Number(value)), String(name)]}
          contentStyle={trendTooltipStyle(ink)}
          labelStyle={{ color: ink.label, fontWeight: 600 }}
        />
        <Legend wrapperStyle={{ color: ink.label }} />
        {series.map((item) => (
          <Line
            key={item.key}
            type="monotone"
            dataKey={item.key}
            name={item.label}
            stroke={item.color}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  </div>
  );
};

const complimentarySentence = (access: ProAccessBreakdown): string => {
  const split = access.complimentaryBreakdown;
  return `${fmt(split.students)} students, ${fmt(split.staff)} staff, ${fmt(split.friendsAndDoctors)} friends and doctors`;
};

const teal = "var(--umbil-brand-teal)";

const SECTIONS = ENGAGEMENT_SECTIONS;

const shortMonth = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 7);
  return date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
};

const Delta = ({ current, previous }: { current: number; previous: number }) => {
  const pct = changePct(current, previous);
  const cls = pct == null || pct === 0 ? styles.flat : pct > 0 ? styles.up : styles.down;
  return <span className={cls}>{formatChange(current, previous)} vs last week</span>;
};

const heatStyle = (pct: number | null) => {
  if (pct == null) {
    return { background: "var(--umbil-bg-subtle, #f8fafc)", color: "var(--umbil-muted)" };
  }
  if (pct >= 35) return { background: "color-mix(in srgb, var(--umbil-brand-teal) 28%, white)", color: "#115e59" };
  if (pct >= 25) return { background: "color-mix(in srgb, var(--umbil-brand-teal) 16%, white)", color: "#134e4a" };
  return { background: "#fff7ed", color: "#9a3412" };
};

const pctOf = (value: number, total: number): string => {
  if (total <= 0) return "—";
  return `${Math.round((value / total) * 100)}%`;
};

const Block = ({
  id,
  step,
  title,
  summary,
  children,
}: {
  id: string;
  step: string;
  title: string;
  summary: ReactNode;
  children: ReactNode;
}) => (
  <section id={id} className={styles.block}>
    <header className={styles.blockHead}>
      <p className={styles.kicker}>{step}</p>
      <h2 className={styles.blockTitle}>{title}</h2>
      <p className={styles.blockSummary}>{summary}</p>
    </header>
    <div className={styles.blockBody}>{children}</div>
  </section>
);

const ActivationPath = ({ report }: { report: EngagementPayload["activation"] }) => {
  if (!report) return null;
  const started = report.tracking_started_at
    ? new Date(report.tracking_started_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Europe/London",
      })
    : null;

  return (
    <div style={{ marginTop: 22 }}>
      <h3 className={styles.panelTitle}>From signup to the first question</h3>
      <p className={`${styles.note} ${styles.noteTop}`}>
        {started
          ? `Counted since ${started}. Older accounts that never asked are not in these numbers.`
          : "No one has hit these steps yet. This fills in from the next signup."}{" "}
        Guest questions are tied to an account only after that browser signs in.
      </p>
      <div className={styles.stats}>
        <Stat label="Opened signup" value={fmt(report.signup_form_devices)} hint={`${fmt(report.signup_form_opened)} opens`} />
        <Stat label="Submitted signup" value={fmt(report.signup_submitted_devices)} hint={`${fmt(report.signup_submitted)} submits`} />
        <Stat label="Entered the code" value={fmt(report.signup_verified_devices)} hint={`${fmt(report.signup_verified_users)} people`} />
        <Stat label="Reached the ask box" value={fmt(report.composer_focused_people)} hint={`${fmt(report.composer_focused)} focuses`} />
      </div>
      <div className={styles.stats}>
        <Stat label="Skipped the tour" value={fmt(report.welcome_skipped_users)} hint="Went straight to the ask box" />
        <Stat label="Started the tour" value={fmt(report.tour_started_users)} hint={`${fmt(report.tour_finished_users)} finished it`} />
        <Stat label="Guest limit" value={fmt(report.question_blocked_guest_people)} hint="Hit 3 questions, then the signup wall" />
        <Stat label="Tour blocked a question" value={fmt(report.question_blocked_tour_people)} hint="Tried to ask while the tour was open" />
      </div>
      <p className={styles.note}>
        {fmt(report.linked_accounts)} accounts are linked to a browser. {fmt(report.linked_guest_questions)} of those browsers had already asked as a guest, and {fmt(report.linked_never_asked)} of those still have not asked while signed in.
      </p>
    </div>
  );
};

const FunnelSteps = ({ funnel }: { funnel: GrowthFunnelCounts }) => {
  const steps = [
    { label: "Signed up", value: funnel.signups, hint: "Registered accounts" },
    { label: "Asked a question", value: funnel.ever_asked, hint: `${funnel.never_asked} never started` },
    { label: "Asked 5+", value: funnel.reached_5, hint: "Past first-use curiosity" },
    { label: "Asked 50+", value: funnel.reached_50, hint: "Regular users" },
    { label: "Asked 100+", value: funnel.reached_100, hint: "Heavy users" },
    { label: "Pro flagged", value: funnel.pro_flagged, hint: "Includes complimentary access" },
    { label: "Paying on Stripe", value: funnel.stripe_active, hint: "Currently billed" },
  ];
  const max = Math.max(1, funnel.signups);

  return (
    <div className={styles.funnel}>
      {steps.map((step) => (
        <div key={step.label} className={styles.funnelRow}>
          <div>
            <p className={styles.funnelLabel}>{step.label}</p>
            <p className={styles.funnelHint}>{step.hint}</p>
          </div>
          <div className={styles.funnelTrack}>
            <div className={styles.funnelBar} style={{ width: `${Math.max(3, Math.round((step.value / max) * 100))}%` }} />
          </div>
          <p className={styles.funnelValue}>{fmt(step.value)}</p>
          <p className={styles.funnelPct}>{pctOf(step.value, funnel.signups)}</p>
        </div>
      ))}
    </div>
  );
};

const Stat = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
}) => (
  <div className={styles.stat}>
    <p className={styles.statLabel}>{label}</p>
    <p className={styles.statValue}>{value}</p>
    {hint ? <p className={styles.statHint}>{hint}</p> : null}
  </div>
);

const EngagementDashboard = ({
  payload,
  revenue,
  revenueError,
  proAccess,
  proAccessError,
  modelSpend,
}: {
  payload: EngagementPayload;
  revenue: StripeRevenueSummary | null;
  revenueError: string | null;
  proAccess: ProAccessBreakdown | null;
  proAccessError: string | null;
  modelSpend: ModelSpendReport | null;
}) => {
  const ink = useChartInk();
  const [sending, setSending] = useState(false);
  const [sendNote, setSendNote] = useState<string | null>(null);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<TrendRangeId>(DEFAULT_TREND_RANGE);
  const [conversion, setConversion] = useState(payload.conversion ?? null);
  const { snapshot: s, activity: a, growth, lifetime: l } = payload;
  const f = growth.funnel;
  const attributed = growth.acquisition.filter((row) => row.source !== "(none)");
  const askedSameDay = f.ever_asked > 0 ? Math.round((f.asked_within_1d / f.ever_asked) * 100) : 0;

  const trends = useMemo(() => buildTrendCharts(payload, trendRange), [payload, trendRange]);
  const toolsThisWeek = useMemo(
    () =>
      mergeToolRows(payload.tools.filter((t) => t.uses_7d > 0)).map((t) => ({
        ...t,
        label: `${t.tool_name} · ${t.users_7d} users`,
      })),
    [payload.tools]
  );
  const lifetimeTools = useMemo(() => mergeToolRows(l.tools), [l.tools]);
  const heavyTools = useMemo(() => mergeToolRows(growth.heavy_tools), [growth.heavy_tools]);
  const grades = useMemo(() => {
    const total = payload.grades.reduce((sum, row) => sum + row.active_30d, 0) || 1;
    const known = payload.grades.filter((row) => row.grade !== "Unknown");
    const unknown = payload.grades.filter((row) => row.grade === "Unknown");
    return [...known, ...unknown].map((row) => ({
      ...row,
      share: Math.round((row.active_30d / total) * 100),
    }));
  }, [payload.grades]);
  const unknownShare = grades.find((row) => row.grade === "Unknown")?.share ?? 0;

  const sendNow = async () => {
    setSending(true);
    setSendNote(null);
    try {
      const res = await fetch("/api/admin/engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slack: true, range: trendRange }),
      });
      const json = (await res.json()) as { error?: string; emailed?: number; slack?: boolean };
      if (!res.ok) throw new Error(json.error || "Send failed");
      setSendNote(`Sent to ${json.emailed ?? 0} inbox${json.emailed === 1 ? "" : "es"}${json.slack ? " and Slack" : ""}.`);
    } catch (error) {
      setSendNote(error instanceof Error ? error.message : "Send failed");
    } finally {
      setSending(false);
    }
  };

  const money = (amount: number) => formatMinorUnits(amount, revenue?.currency ?? "gbp");
  const usd = (amount: number | null | undefined) => (amount == null ? "—" : `$${amount.toFixed(2)}`);

  const downloadBriefing = () => {
    downloadTextFile(
      briefingFilename(payload.generated_at, "md"),
      buildEngagementBriefingMarkdown(payload, revenue, proAccess, modelSpend, new Date(), trendRange),
      "text/markdown"
    );
  };

  const downloadJson = () => {
    downloadTextFile(
      briefingFilename(payload.generated_at, "json"),
      JSON.stringify({ ...payload, stripe_revenue: revenue, pro_access: proAccess, model_spend: modelSpend }, null, 2),
      "application/json"
    );
  };

  const copyBriefing = async () => {
    try {
      await navigator.clipboard.writeText(
        buildEngagementBriefingMarkdown(payload, revenue, proAccess, modelSpend, new Date(), trendRange)
      );
      setCopyNote("Copied — paste it into ChatGPT or Claude.");
    } catch {
      setCopyNote("Could not copy. Use Download briefing instead.");
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <p className={styles.kicker}>Internal</p>
          <h1 style={{ margin: "4px 0 6px" }}>How sticky is Umbil?</h1>
          <p style={{ margin: 0, color: "var(--umbil-muted)" }}>
            {new Date(payload.generated_at).toLocaleString("en-GB", { timeZone: "Europe/London" })}
          </p>
        </div>
        <div className={styles.actions}>
          <button className="btn btn--primary" type="button" onClick={sendNow} disabled={sending}>
            {sending ? "Sending…" : "Email this week"}
          </button>
          <button className="btn" type="button" onClick={downloadBriefing}>
            Download briefing
          </button>
          <button className={styles.textBtn} type="button" onClick={() => void copyBriefing()}>
            Copy for AI
          </button>
          <button className={styles.textBtn} type="button" onClick={downloadJson}>
            JSON
          </button>
        </div>
      </div>
      {sendNote ? <p className={styles.note}>{sendNote}</p> : null}
      {copyNote ? <p className={styles.note}>{copyNote}</p> : null}

      <nav className={styles.toc} aria-label="Jump to section">
        {SECTIONS.map((section) => (
          <a key={section.id} href={`#${section.id}`}>
            {section.label}
          </a>
        ))}
      </nav>

      <Block
        id="this-week"
        step={engagementStep("this-week")}
        title="People who get going do come back"
        summary={
          <>
            <strong>{fmt(s.wau)}</strong> people used Umbil this week (<Delta current={s.wau} previous={s.wau_prev} />
            ). About <strong>{s.wau_mau_pct}%</strong> of this month’s users returned in the last 7 days.
          </>
        }
      >
        <div className={styles.stats}>
          <Stat label="Typical weekday" value={String(s.weekday_dau)} hint="Average Mon–Fri users, last 14 days" />
          <Stat label="This week" value={fmt(s.wau)} hint={<Delta current={s.wau} previous={s.wau_prev} />} />
          <Stat label="This month" value={fmt(s.mau)} hint={`${s.wau_mau_pct}% come back most weeks`} />
          <Stat
            label="Still using after 4 weeks"
            value={s.week4_retention_pct == null ? "—" : `${s.week4_retention_pct}%`}
            hint={`Week 1 ${s.week1_retention_pct ?? "—"}% · week 12 ${s.week12_retention_pct ?? "—"}%`}
          />
        </div>
        <div className={styles.stats}>
          <Stat
            label="Questions"
            value={fmt(s.questions_7d)}
            hint={<Delta current={s.questions_7d} previous={s.questions_prev_7d} />}
          />
          <Stat label="Tools" value={fmt(a.tools_7d)} hint={`${a.tool_users_7d} people · mostly referrals`} />
          <Stat label="Learning logged" value={fmt(a.cpd_7d)} hint={`${a.cpd_users_7d} people saved CPD`} />
          <Stat
            label="New signups"
            value={fmt(a.signups_7d)}
            hint={<Delta current={a.signups_7d} previous={a.signups_prev_7d} />}
          />
        </div>
        <div className={styles.stats}>
          {payload.ask_modes.map((mode) => (
            <Stat
              key={mode.style}
              label={mode.label}
              value={fmt(mode.questions_7d)}
              hint={
                <>
                  {fmt(mode.users_7d)} people · <Delta current={mode.questions_7d} previous={mode.questions_prev_7d} />
                </>
              }
            />
          ))}
        </div>
        {payload.ask_modes_ready ? null : (
          <p className={`${styles.note} ${styles.noteTop}`}>
            Answer-style charts need the SQL in <code>supabase/ask_mode_analytics.sql</code> run once in the Supabase
            SQL editor.
          </p>
        )}
      </Block>

      <Block
        id="this-week-detail"
        step={engagementStep("this-week-detail")}
        title="What they used, and who was busiest"
        summary={`${unknownShare}% of this month’s users have no usable grade, so they show as Unknown. First names are omitted when they are only a title.`}
      >
        <div className={styles.grid2}>
          <div>
            <h3 className={styles.panelTitle}>Tools this week</h3>
            <div className={styles.chart}>
              <ResponsiveContainer>
                <BarChart data={toolsThisWeek} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--umbil-divider)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--umbil-muted)", fontSize: 12 }} stroke="var(--umbil-divider)" />
                  <YAxis type="category" dataKey="tool_name" width={148} tick={{ fill: "var(--umbil-text)", fontSize: 12 }} stroke="var(--umbil-divider)" />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const row = item?.payload as { users_7d?: number } | undefined;
                      return [`${value} uses · ${row?.users_7d ?? 0} people`, "This week"];
                    }}
                    contentStyle={trendTooltipStyle(ink)}
                    labelStyle={{ color: ink.label, fontWeight: 600 }}
                  />
                  <Bar dataKey="uses_7d" name="Uses" fill={teal} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <h3 className={styles.panelTitle}>Who used it this month</h3>
            <div className={styles.chart}>
              <ResponsiveContainer>
                <BarChart data={grades} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--umbil-divider)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--umbil-muted)", fontSize: 12 }} stroke="var(--umbil-divider)" />
                  <YAxis type="category" dataKey="grade" width={148} tick={{ fill: "var(--umbil-text)", fontSize: 12 }} stroke="var(--umbil-divider)" />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const row = item?.payload as { questions_30d?: number; share?: number } | undefined;
                      return [`${value} people · ${row?.questions_30d ?? 0} questions · ${row?.share ?? 0}%`, "30 days"];
                    }}
                    contentStyle={trendTooltipStyle(ink)}
                    labelStyle={{ color: ink.label, fontWeight: 600 }}
                  />
                  <Bar dataKey="active_30d" name="People" fill={teal} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <h3 className={styles.panelTitle} style={{ marginTop: 16 }}>
          Busiest users
        </h3>
        <p className={`${styles.note} ${styles.noteTop}`}>
          The ten people who asked the most this week, shown by grade. A zero means they asked a lot and did not use a tool or save a learning log.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Grade</th>
                <th>Questions</th>
                <th>Tools</th>
                <th>Learning</th>
              </tr>
            </thead>
            <tbody>
              {payload.top_users.map((user, index) => (
                <tr key={`${user.grade}-${user.questions}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{user.grade}</td>
                  <td>{user.questions}</td>
                  <td>{user.tools}</td>
                  <td>{user.learning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      <Block
        id="trends"
        step={engagementStep("trends")}
        title="Questions and users over time"
        summary="Each chart has its own scale, so a smaller series is not drawn over a larger one. Weekly active users are logged-in people who asked at least one question. The week still in progress is left off, so an early Monday does not look like a drop. The range changes these charts together."
      >
        <div className={styles.trendToolbar}>
          <label className={styles.trendLabel} htmlFor="trend-range">
            Range
          </label>
          <select
            id="trend-range"
            className={styles.trendSelect}
            value={trendRange}
            aria-describedby="trend-range-note"
            onChange={(event) => {
              const next = event.target.value;
              if (isTrendRangeId(next)) setTrendRange(next);
            }}
          >
            {TREND_RANGES.map((range) => (
              <option key={range.id} value={range.id}>
                {range.label}
              </option>
            ))}
          </select>
          <p id="trend-range-note" className={styles.trendNote}>
            Email and the briefing use {trendRangeLabel(trendRange)}.
          </p>
        </div>
        <div className={styles.grid2}>
          <div>
            <h3 className={styles.panelTitle}>Standard questions</h3>
            {trends.questions.length === 0 ? (
              <p className={styles.note}>No finished week in this range.</p>
            ) : (
              <TrendPlot
                data={trends.questions}
                tickGap={32}
                series={[{ key: "Standard", label: "Standard", color: ink.dark ? "#e5e7eb" : "#0f172a" }]}
              />
            )}
          </div>
          <div>
            <h3 className={styles.panelTitle}>Weekly active users</h3>
            {trends.wau.length === 0 ? (
              <p className={styles.note}>No finished week in this range.</p>
            ) : (
              <TrendPlot
                data={trends.wau}
                tickGap={32}
                series={[{ key: "wau", label: "People", color: "#1fb8cd" }]}
              />
            )}
          </div>
        </div>
        <div className={styles.grid2} style={{ marginTop: 22 }}>
          <div>
            <h3 className={styles.panelTitle}>Clinic and Deep Dive</h3>
            {trends.questions.length === 0 ? (
              <p className={styles.note}>No finished week in this range.</p>
            ) : (
              <TrendPlot
                data={trends.questions}
                tickGap={32}
                series={[
                  { key: "Clinic", label: "Clinic", color: "#1fb8cd" },
                  { key: "Deep Dive", label: "Deep Dive", color: "#b45309" },
                ]}
              />
            )}
          </div>
          <div>
            <h3 className={styles.panelTitle}>Tools and learning logged</h3>
            {trends.work.length === 0 ? (
              <p className={styles.note}>No finished week in this range.</p>
            ) : (
              <TrendPlot
                data={trends.work}
                tickGap={32}
                series={[
                  { key: "tools", label: "Tools", color: "#1fb8cd" },
                  { key: "learning", label: "Learning logged", color: ink.dark ? "#c4b5fd" : "#334155" },
                ]}
              />
            )}
          </div>
        </div>
      </Block>

      <Block
        id="retention"
        step={engagementStep("retention")}
        title="It levels off rather than falling to zero"
        summary="Of people whose first question was in that month, how many asked again 1, 2 and 3 months later. A dash means that month has not finished yet. Stronger green is better."
      >
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>First used</th>
                <th>New users</th>
                <th>Month 1</th>
                <th>Month 2</th>
                <th>Month 3</th>
              </tr>
            </thead>
            <tbody>
              {payload.retention_monthly.map((row) => (
                <tr key={row.cohort_month}>
                  <td>{shortMonth(row.cohort_month)}</td>
                  <td>{row.cohort_size}</td>
                  <td>
                    <span className={styles.heat} style={heatStyle(row.month_1_pct)}>
                      {row.month_1_pct == null ? "—" : `${row.month_1_pct}%`}
                    </span>
                  </td>
                  <td>
                    <span className={styles.heat} style={heatStyle(row.month_2_pct)}>
                      {row.month_2_pct == null ? "—" : `${row.month_2_pct}%`}
                    </span>
                  </td>
                  <td>
                    <span className={styles.heat} style={heatStyle(row.month_3_pct)}>
                      {row.month_3_pct == null ? "—" : `${row.month_3_pct}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      <Block
        id="since-launch"
        step={engagementStep("since-launch")}
        title="A real core group, not just registrations"
        summary={
          <>
            {fmt(l.questions_total)} questions from {fmt(l.users_ever_asked)} people who actually asked. The typical
            user asked {fmt(l.median_questions)}; a smaller group uses Umbil a lot.
          </>
        }
      >
        <div className={styles.stats}>
          <Stat
            label="Questions"
            value={fmt(l.questions_total)}
            hint={`${fmt(l.questions_logged_in)} signed-in · ${fmt(l.questions_anonymous)} anonymous`}
          />
          <Stat
            label="People who have asked"
            value={fmt(l.users_ever_asked)}
            hint={`${fmt(l.signups)} signups · ${fmt(l.signups - l.users_ever_asked)} never started`}
          />
          <Stat label="Tools run" value={fmt(l.tools_total)} hint={`${fmt(l.tool_users)} people used a tool`} />
          <Stat label="Learning logged" value={fmt(l.cpd_total)} hint={`${fmt(l.cpd_users)} people saved CPD`} />
        </div>
        <div className={styles.stats}>
          <Stat
            label="Typical user"
            value={`${fmt(l.median_questions)} questions`}
            hint={`Median. Mean is ${fmt(l.mean_questions)} because a few people ask a lot`}
          />
          <Stat
            label="Top 20% of users"
            value={`${l.top20_question_share_pct}%`}
            hint="Share of all signed-in questions"
          />
          <Stat
            label="Asked 100+"
            value={fmt(l.asked_100)}
            hint={`${fmt(l.asked_50)} asked 50+ · ${fmt(l.asked_once)} asked only once`}
          />
          <Stat
            label="LLM cost"
            value={
              modelSpend?.llm.totalGbp == null ? "—" : `£${modelSpend.llm.totalGbp.toFixed(2)}`
            }
            hint={`Together ${usd(modelSpend?.llm.togetherUsd)} · OpenAI ${usd(modelSpend?.llm.openaiUsd)}`}
          />
        </div>
        <div className={styles.grid2} style={{ marginTop: 16 }}>
          <div>
            <h3 className={styles.panelTitle}>Tools since launch</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Tool</th>
                    <th>Uses</th>
                    <th>People</th>
                  </tr>
                </thead>
                <tbody>
                  {lifetimeTools.map((row) => (
                    <tr key={row.tool_name}>
                      <td>{row.tool_name}</td>
                      <td>{fmt(row.uses)}</td>
                      <td>{fmt(row.users)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h3 className={styles.panelTitle}>Who has ever asked</h3>
            <p className={`${styles.note} ${styles.noteTop}`}>Unknown usually means they never filled in their grade.</p>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Grade</th>
                    <th>People</th>
                    <th>Questions</th>
                  </tr>
                </thead>
                <tbody>
                  {l.grades.map((row) => (
                    <tr key={row.grade}>
                      <td>{row.grade}</td>
                      <td>{fmt(row.users)}</td>
                      <td>{fmt(row.questions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <h3 className={styles.panelTitle}>Answer styles since launch</h3>
          <p className={`${styles.note} ${styles.noteTop}`}>
            Logged-in questions only. Older events without a stored style count as Standard, unless clinic mode was
            already flagged.
          </p>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Mode</th>
                  <th>Questions</th>
                  <th>People</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {payload.ask_modes.map((row) => (
                  <tr key={row.style}>
                    <td>{row.label}</td>
                    <td>{fmt(row.questions_all)}</td>
                    <td>{fmt(row.users_all)}</td>
                    <td>{pctOf(row.questions_all, l.questions_logged_in)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Block>

      <Block
        id="funnel"
        step={engagementStep("funnel")}
        title="The drop is signup to first question, then Pro"
        summary={
          <>
            Of people who ask at least once, <strong>{askedSameDay}%</strong> do it within 24 hours. Stickiness is not
            the main problem. Getting people started — and then giving regulars a reason to pay — is.
          </>
        }
      >
        <FunnelSteps funnel={f} />
        <ActivationPath report={payload.activation} />
      </Block>

      <Block
        id="regulars"
        step={engagementStep("regulars")}
        title={`${fmt(l.asked_100)} people who asked 100+ questions`}
        summary={
          <>
            GPs are the group that converts: {growth.heavy_by_grade.find((row) => row.grade === "GP")?.pro_flagged ?? 0}{" "}
            of them have a Pro flag, and {f.heavy_and_stripe} heavy users are paying. Referral Writer is the tool that
            has clicked.
          </>
        }
      >
        <div className={styles.grid2}>
          <div>
            <h3 className={styles.panelTitle}>By grade</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Grade</th>
                    <th>People</th>
                    <th>Avg questions</th>
                    <th>Weeks</th>
                    <th>Pro</th>
                    <th>Stripe</th>
                  </tr>
                </thead>
                <tbody>
                  {growth.heavy_by_grade.map((row) => (
                    <tr key={row.grade}>
                      <td>{row.grade}</td>
                      <td>{row.users}</td>
                      <td>{row.avg_questions}</td>
                      <td>{row.avg_weeks_active}</td>
                      <td>{row.pro_flagged}</td>
                      <td>{row.stripe_active}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h3 className={styles.panelTitle}>Tools they run</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Tool</th>
                    <th>Uses</th>
                    <th>People</th>
                  </tr>
                </thead>
                <tbody>
                  {heavyTools.map((row) => (
                    <tr key={row.tool_name}>
                      <td>{row.tool_name}</td>
                      <td>{fmt(row.uses)}</td>
                      <td>{fmt(row.heavy_users)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Block>

      <Block
        id="revenue"
        step={engagementStep("revenue")}
        title="What Pro and Team are bringing in"
        summary={
          proAccess ? (
            <>
              <strong>{fmt(proAccess.usingPro)}</strong> people can use Pro.{" "}
              <strong>{fmt(proAccess.paying)}</strong> are paying, <strong>{fmt(proAccess.trialing)}</strong> are on the
              free trial, and <strong>{fmt(proAccess.complimentary)}</strong> are complimentary ({complimentarySentence(proAccess)}).
              {revenue ? (
                <>
                  {" "}
                  That paying group is <strong>{money(revenue.mrrPence)}</strong> a month.
                </>
              ) : null}
            </>
          ) : revenue ? (
            <>
              <strong>{fmt(revenue.activeSubscriptions)}</strong> people are paying,{" "}
              <strong>{money(revenue.mrrPence)}</strong> a month.{" "}
              <strong>{money(revenue.collected30dPence)}</strong> came in over the last 30 days.
            </>
          ) : (
            "Stripe revenue could not be loaded. The engagement numbers below are unchanged."
          )
        }
      >
        {revenueError ? <p className={`${styles.note} ${styles.noteTop}`}>{revenueError}</p> : null}
        {proAccessError ? <p className={`${styles.note} ${styles.noteTop}`}>{proAccessError}</p> : null}
        {proAccess ? (
          <div className={styles.stats}>
            <Stat label="Using Pro" value={fmt(proAccess.usingPro)} hint="Anyone who can open Pro features" />
            <Stat label="Paying" value={fmt(proAccess.paying)} hint="Billed subscription, not the free trial" />
            <Stat label="Free trial" value={fmt(proAccess.trialing)} hint="7-day trial, not billed yet" />
            <Stat
              label="Complimentary"
              value={fmt(proAccess.complimentary)}
              hint="No current subscription"
            />
          </div>
        ) : null}
        {proAccess && proAccess.complimentary > 0 ? (
          <>
            <h3 className={styles.panelTitle}>Complimentary, in more detail</h3>
            <div className={styles.statsThree}>
              <Stat
                label="Students"
                value={fmt(proAccess.complimentaryBreakdown.students)}
                hint="UK university email"
              />
              <Stat
                label="Staff"
                value={fmt(proAccess.complimentaryBreakdown.staff)}
                hint="Admin accounts"
              />
              <Stat
                label="Friends and doctors"
                value={fmt(proAccess.complimentaryBreakdown.friendsAndDoctors)}
                hint="Switched on by hand"
              />
            </div>
          </>
        ) : null}
        {revenue ? (
          <>
            <div className={styles.stats}>
              <Stat
                label="Monthly recurring"
                value={money(revenue.mrrPence)}
                hint="Annual plans counted as a twelfth"
              />
              <Stat
                label="Last 30 days"
                value={money(revenue.collected30dPence)}
                hint={`${money(revenue.collectedAllPence)} collected in total`}
              />
              <Stat
                label="Pro"
                value={money(revenue.byFamily.find((row) => row.family === "pro")?.mrrPence ?? 0)}
                hint={
                  revenue.plansInUse.some((row) => row.family === "pro" && row.earlier)
                    ? `${fmt(revenue.byFamily.find((row) => row.family === "pro")?.active ?? 0)} paying · includes earlier prices`
                    : `${fmt(revenue.byFamily.find((row) => row.family === "pro")?.active ?? 0)} paying`
                }
              />
              <Stat
                label="Team"
                value={
                  (revenue.byFamily.find((row) => row.family === "team")?.active ?? 0) === 0 &&
                  (revenue.byFamily.find((row) => row.family === "team")?.mrrPence ?? 0) === 0
                    ? "None yet"
                    : money(revenue.byFamily.find((row) => row.family === "team")?.mrrPence ?? 0)
                }
                hint={
                  (revenue.byFamily.find((row) => row.family === "team")?.active ?? 0) === 0
                    ? "No team subscriptions"
                    : `${fmt(revenue.byFamily.find((row) => row.family === "team")?.active ?? 0)} paying`
                }
              />
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Paying</th>
                    <th>Monthly</th>
                    <th>Last 30 days</th>
                    <th>All time</th>
                  </tr>
                </thead>
                <tbody>
                  {revenue.plansInUse.map((row) => (
                    <tr key={row.planType}>
                      <td>
                        {row.label}
                        {row.detail ? <div className={styles.funnelHint}>{row.detail}</div> : null}
                      </td>
                      <td>{fmt(row.active)}</td>
                      <td>{money(row.mrrPence)}</td>
                      <td>{money(row.collected30dPence)}</td>
                      <td>{money(row.collectedAllPence)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {revenue.collectedByMonth.length > 1 ? (
              <div style={{ marginTop: 16 }}>
                <h3 className={styles.panelTitle}>Collected by month</h3>
                <div className={styles.chart}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenue.collectedByMonth.map((row) => ({ month: row.label, Collected: row.amountPence / 100 }))}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--umbil-divider)" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: "var(--umbil-muted)" }} stroke="var(--umbil-divider)" />
                      <YAxis tick={{ fontSize: 12, fill: "var(--umbil-muted)" }} stroke="var(--umbil-divider)" />
                      <Tooltip
                        formatter={(value) => money(Math.round(Number(value) * 100))}
                        contentStyle={trendTooltipStyle(ink)}
                        labelStyle={{ color: ink.label, fontWeight: 600 }}
                      />
                      <Bar dataKey="Collected" fill={teal} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : null}
            {revenue.sourceNote ? <p className={styles.note}>{revenue.sourceNote}</p> : null}
            <p className={styles.note}>{revenue.note}</p>
          </>
        ) : null}
      </Block>

      <Block
        id="upgrade"
        step={engagementStep("upgrade")}
        title="Who hits a limit, and who starts paying"
        summary={
          conversion ? (
            <>
              Since {new Date(conversion.tracking_started_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })}
              , <strong>{fmt(conversion.events.limit_reached)}</strong> limit hits,{" "}
              <strong>{fmt(conversion.events.upgrade_clicked)}</strong> upgrade clicks, and{" "}
              <strong>{fmt(conversion.events.subscribed)}</strong> people started paying (
              {formatMinorUnits(conversion.mrr.subscribed_pence, "gbp")} a month).
            </>
          ) : (
            <>Upgrade tracking will appear here once the database function is available.</>
          )
        }
      >
        <ConversionJourney report={conversion} onChange={setConversion} />
      </Block>

      <Block
        id="ads"
        step={engagementStep("ads")}
        title="Judge campaigns on use, not clicks"
        summary="Once ads use tagged links, this table will show signup → first question → 5 questions by source."
      >
        {attributed.length === 0 ? (
          <>
            <p className={`${styles.note} ${styles.noteTop}`}>
              Nothing here yet. Marketing should point every Meta or Google ad at a tagged homepage link:
            </p>
            <code className={styles.code}>
              https://umbil.co.uk/?utm_source=facebook&utm_medium=paid&utm_campaign=gps_sept26
            </code>
          </>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Signups</th>
                  <th>Asked a question</th>
                  <th>Asked 5+</th>
                </tr>
              </thead>
              <tbody>
                {growth.acquisition.map((row) => (
                  <tr key={row.source}>
                    <td>{row.source}</td>
                    <td>{row.signups}</td>
                    <td>
                      {row.ever_asked} ({pctOf(row.ever_asked, row.signups)})
                    </td>
                    <td>
                      {row.reached_5} ({pctOf(row.reached_5, row.signups)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Block>

      <Block
        id="qia-impact"
        step={engagementStep("qia-impact")}
        title="QIA anonymised impact"
        summary="Read-only totals from clinicians who opted in to share anonymised QIA metrics. No names, notes, or case text."
      >
        {(() => {
          const impact = payload.qia_impact;
          if (!impact || impact.opted_in === 0) {
            return <p className={styles.note}>No opted-in QIA projects yet.</p>;
          }
          return (
            <>
              <div className={styles.stats}>
                <Stat label="Opted-in projects" value={fmt(impact.opted_in)} hint="Anonymised impact rows" />
                <Stat
                  label="Median % change"
                  value={impact.median_pct_change == null ? "—" : `${impact.median_pct_change}%`}
                  hint="Headline metric across opted-in projects"
                />
                <Stat
                  label="Mean % change"
                  value={impact.mean_pct_change == null ? "—" : `${impact.mean_pct_change}%`}
                  hint="Average of stored headline percentage change"
                />
                <Stat
                  label="Balancing score shift"
                  value={impact.mean_balancing_delta == null ? "—" : String(impact.mean_balancing_delta)}
                  hint="Mean Cycle 2 minus Cycle 1 secondary score"
                />
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Template</th>
                      <th>Opted-in projects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.by_template.map((row) => (
                      <tr key={row.template_key}>
                        <td>{row.template_key}</td>
                        <td>{fmt(row.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          );
        })()}
      </Block>
    </div>
  );
};

export default EngagementDashboard;
