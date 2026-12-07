import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Database,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Workflow,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAiOperations } from "@/lib/data-hooks";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/app/operations/agents/$agentId")({
  component: AgentWorkspacePage,
});

type ActivityEvent = {
  id: string;
  job_id: string | null;
  event_type: string;
  status: string;
  summary: string;
  details: Record<string, unknown> | null;
  created_at: string;
};

type AgentJob = {
  id: string;
  trigger_type: string;
  status: string;
  created_at: string;
  updated_at: string;
  error_message: string | null;
  result_summary: Record<string, unknown> | null;
  attempt_count: number;
};

const roleIcons: Record<string, typeof Bot> = {
  ingestion_sync: Database,
  reconciliation: Workflow,
  exception_triage: CircleAlert,
  compliance_audit: ShieldCheck,
  reliability_maintenance: Activity,
};

function formatWhen(value?: string | null) {
  if (!value) return "No activity recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function asNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function AgentWorkspacePage() {
  const { agentId } = Route.useParams();
  const { profile } = useAuth();
  const orgId = profile?.org_id;
  const queryClient = useQueryClient();
  const operations = useAiOperations(orgId);
  const role = operations.data?.roles.find((item) => item.role_code === agentId);

  const activityQuery = useQuery({
    queryKey: ["agent_activity_events", orgId, agentId],
    enabled: Boolean(orgId && role),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_activity_events" as never)
        .select("id,job_id,event_type,status,summary,details,created_at")
        .eq("org_id", orgId!)
        .eq("agent_role_code", agentId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as ActivityEvent[];
    },
    refetchInterval: 5_000,
    staleTime: 2_000,
  });

  const jobsQuery = useQuery({
    queryKey: ["agent_workspace_jobs", orgId, agentId],
    enabled: Boolean(orgId && role),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_jobs")
        .select("id,trigger_type,status,created_at,updated_at,error_message,result_summary,attempt_count")
        .eq("org_id", orgId!)
        .eq("agent_role_code", agentId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data ?? []) as AgentJob[];
    },
    refetchInterval: 5_000,
    staleTime: 2_000,
  });

  useEffect(() => {
    if (!orgId) return;
    const channel = supabase
      .channel(`agent-activity-${orgId}-${agentId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_activity_events",
          filter: `agent_role_code=eq.${agentId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["agent_activity_events", orgId, agentId] });
          void queryClient.invalidateQueries({ queryKey: ["agent_workspace_jobs", orgId, agentId] });
          void queryClient.invalidateQueries({ queryKey: ["ai_operations", orgId] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orgId, agentId, queryClient]);

  const jobs = jobsQuery.data ?? [];
  const events = activityQuery.data ?? [];
  const running = jobs.filter((job) => job.status === "running").length;
  const queued = jobs.filter((job) => job.status === "pending").length;
  const completed = jobs.filter((job) => job.status === "done").length;
  const failed = jobs.filter((job) => ["failed", "failed_invariant", "dead_letter"].includes(job.status)).length;
  const lastActivity = events[0]?.created_at ?? jobs[0]?.updated_at ?? null;

  const chartData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return {
        key: date.toISOString().slice(0, 10),
        day: date.toLocaleDateString(undefined, { weekday: "short" }),
        events: 0,
        findings: 0,
      };
    });
    const byDay = new Map(days.map((day) => [day.key, day]));
    for (const event of events) {
      const key = new Date(event.created_at).toISOString().slice(0, 10);
      const bucket = byDay.get(key);
      if (!bucket) continue;
      bucket.events += 1;
      const details = event.details ?? {};
      const result = (details["result_summary"] ?? {}) as Record<string, unknown>;
      bucket.findings += asNumber(result["flags"]) + asNumber(result["anomalies"]) + (Array.isArray(result["findings"]) ? result["findings"].length : 0);
    }
    return days;
  }, [events]);

  const Icon = roleIcons[agentId] ?? Bot;

  if (operations.isLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-sm" style={{ color: "var(--ink-2)" }}>Loading agent workspace…</div>;
  }

  if (!role) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Link to="/app/operations" className="inline-flex items-center gap-2 text-sm" style={{ color: "var(--color-accent)" }}><ArrowLeft size={15} /> Back to AI Operations</Link>
        <div className="mt-6 rounded-2xl p-6" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <h1 className="text-lg font-semibold">Agent not found</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-2)" }}>This agent is not provisioned for the current workspace.</p>
        </div>
      </div>
    );
  }

  const isPaused = !role.enabled;
  const recentlyActive = Boolean(lastActivity && Date.now() - new Date(lastActivity).getTime() < 30 * 60 * 1000);
  const stateLabel = isPaused ? "Paused" : running > 0 ? "Processing work" : recentlyActive ? "Monitoring · recent activity" : "Standing by for events";
  const stateTone = isPaused ? "var(--ink-3)" : running > 0 ? "var(--ok)" : "var(--color-accent)";

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/operations" className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: "var(--ink-2)" }}><ArrowLeft size={15} /> All agents</Link>
        <div className="flex items-center gap-2">
          <Link to="/app/integrations" className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold" style={{ border: "1px solid var(--hairline)" }}>Manage sources <ArrowUpRight size={13} /></Link>
          <button type="button" onClick={() => { void activityQuery.refetch(); void jobsQuery.refetch(); }} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold" style={{ border: "1px solid var(--hairline)" }}><RefreshCw size={13} /> Refresh</button>
        </div>
      </div>

      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mb-7 rounded-3xl p-5 sm:p-7" style={{ border: "1px solid var(--hairline)", background: "linear-gradient(135deg, var(--surface), var(--surface-2))" }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--accent-8)", color: "var(--color-accent)" }}><Icon size={22} /></div>
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--color-accent)" }}>PSXL agent workspace</p>
              <h1 className="text-2xl font-bold tracking-tight">{role.display_name}</h1>
              <p className="mt-1 max-w-2xl text-sm leading-6" style={{ color: "var(--ink-2)" }}>{role.mission}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold" style={{ color: stateTone, background: "var(--surface)" }}>
            <motion.span animate={isPaused || (!running && !recentlyActive) ? {} : { opacity: [1, 0.35, 1] }} transition={{ duration: 1.8, repeat: Infinity }} className="size-2 rounded-full" style={{ background: stateTone }} />
            {stateLabel}
          </span>
        </div>
        <p className="mt-5 max-w-3xl text-sm leading-6" style={{ color: "var(--ink-2)" }}>{role.description}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {role.allowed_tools.map((tool) => <span key={tool} className="rounded-lg px-2.5 py-1.5 text-[11px]" style={{ background: "var(--surface)", color: "var(--ink-2)" }}>{tool.replaceAll("_", " ")}</span>)}
        </div>
      </motion.header>

      <section className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Jobs processed", value: completed, icon: CheckCircle2, tone: "var(--ok)" },
          { label: "Currently running", value: running, icon: Activity, tone: "var(--color-accent)" },
          { label: "Queued", value: queued, icon: Clock3, tone: "var(--warn)" },
          { label: "Failed / needs attention", value: failed, icon: XCircle, tone: "var(--bad)" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl p-4" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
            <metric.icon size={16} style={{ color: metric.tone }} />
            <div className="mt-3 text-2xl font-semibold tabular-nums">{metric.value}</div>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-2)" }}>{metric.label}</p>
          </div>
        ))}
      </section>

      <section className="mb-7 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-2xl p-4 sm:p-5" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <div><h2 className="text-sm font-semibold">Activity over time</h2><p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Recorded activity and findings · last 7 days</p></div>
            <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: "var(--ok)" }}><span className="size-1.5 rounded-full" style={{ background: "var(--ok)" }} /> Live updates</span>
          </div>
          <div className="h-56 w-full">
            {events.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs><linearGradient id="agentActivityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.3} /><stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0.01} /></linearGradient></defs>
                  <CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: "var(--ink-3)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "var(--ink-3)", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--hairline)", borderRadius: 12, color: "var(--color-text)", fontSize: 12 }} />
                  <Area type="monotone" dataKey="events" name="Agent events" stroke="var(--color-accent)" strokeWidth={2} fill="url(#agentActivityFill)" isAnimationActive animationDuration={700} /><Area type="monotone" dataKey="findings" name="Findings" stroke="var(--warn)" strokeWidth={2} fill="transparent" isAnimationActive animationDuration={850} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <Activity size={22} style={{ color: "var(--ink-3)" }} />
                <p className="text-sm font-medium">Waiting for the first recorded event</p>
                <p className="max-w-sm text-xs" style={{ color: "var(--ink-3)" }}>This chart fills from real queue and worker events. It will not invent activity when this agent has no jobs.</p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl p-5" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
          <div className="flex items-center gap-2"><Sparkles size={16} style={{ color: "var(--color-accent)" }} /><h2 className="text-sm font-semibold">Agent operating profile</h2></div>
          <dl className="mt-4 space-y-4 text-sm">
            <div><dt className="text-xs" style={{ color: "var(--ink-3)" }}>Policy tier</dt><dd className="mt-1 font-semibold">{role.policy_override ?? role.default_policy_tier}</dd></div>
            <div><dt className="text-xs" style={{ color: "var(--ink-3)" }}>Last activity</dt><dd className="mt-1 font-semibold">{formatWhen(lastActivity)}</dd></div>
            <div><dt className="text-xs" style={{ color: "var(--ink-3)" }}>Success metrics</dt><dd className="mt-2 flex flex-wrap gap-1.5">{role.success_metrics.map((metric) => <span key={metric} className="rounded-md px-2 py-1 text-[10px]" style={{ background: "var(--surface-2)" }}>{metric.replaceAll("_", " ")}</span>)}</dd></div>
            <div><dt className="text-xs" style={{ color: "var(--ink-3)" }}>Escalation path</dt><dd className="mt-1 text-xs leading-5" style={{ color: "var(--ink-2)" }}>{role.escalation_path}</dd></div>
          </dl>
        </div>
      </section>

      <section className="rounded-2xl p-5" style={{ border: "1px solid var(--hairline)", background: "var(--surface)" }}>
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Activity & findings</h2><p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Verified queue events and worker outcomes for this agent</p></div><span className="text-xs tabular-nums" style={{ color: "var(--ink-3)" }}>{events.length} events</span></div>
        {activityQuery.isError || jobsQuery.isError ? (
          <div className="rounded-xl p-4 text-sm" style={{ background: "color-mix(in srgb, var(--bad) 7%, transparent)", color: "var(--bad)" }}>
            Could not load the agent activity stream. Apply the latest Supabase migration and verify workspace read permissions.
          </div>
        ) : events.length ? (
          <div className="divide-y" style={{ borderColor: "var(--hairline)" }}>
            {events.map((event) => {
              const resultSummary = (event.details?.["result_summary"] ?? {}) as Record<string, unknown>;
              const aiEnrichment = resultSummary["ai_enrichment"] as Record<string, unknown> | undefined;
              const aiAnalysis = aiEnrichment?.["analysis"] as Record<string, unknown> | undefined;
              return (
              <div key={event.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--surface-2)", color: event.event_type === "failed" ? "var(--bad)" : event.event_type === "completed" ? "var(--ok)" : "var(--color-accent)" }}><Activity size={13} /></span>
                  <div className="min-w-0"><p className="text-sm font-medium">{event.summary}</p><p className="mt-1 text-[11px]" style={{ color: "var(--ink-3)" }}>{event.event_type.replaceAll("_", " ")} · {formatWhen(event.created_at)}</p>{typeof resultSummary["summary"] === "string" && <p className="mt-1 text-xs leading-5" style={{ color: "var(--ink-2)" }}>{String(resultSummary["summary"])}</p>}{Array.isArray(resultSummary["findings"]) && (resultSummary["findings"] as unknown[]).slice(0, 3).map((finding, index) => <p key={index} className="mt-1 text-[11px] leading-5" style={{ color: "var(--warn)" }}>• {String(finding)}</p>)}{aiEnrichment?.["status"] === "completed" && <div className="mt-3 rounded-lg p-3" style={{ background: "var(--surface-2)" }}><p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--color-accent)" }}>AI analysis · {String(aiEnrichment["model"] ?? "OpenRouter")}</p>{typeof aiAnalysis?.["executive_summary"] === "string" && <p className="mt-1 text-xs leading-5" style={{ color: "var(--ink)" }}>{String(aiAnalysis["executive_summary"])}</p>}{Array.isArray(aiAnalysis?.["key_insights"]) && (aiAnalysis["key_insights"] as unknown[]).slice(0, 3).map((insight, index) => <p key={index} className="mt-1 text-[11px] leading-5" style={{ color: "var(--ink-2)" }}>• {String(insight)}</p>)}{Array.isArray(aiAnalysis?.["recommended_reviews"]) && (aiAnalysis["recommended_reviews"] as unknown[]).slice(0, 3).map((review, index) => <p key={index} className="mt-1 text-[11px] leading-5" style={{ color: "var(--warn)" }}>Review: {String(review)}</p>)}</div>}{aiEnrichment?.["status"] && aiEnrichment["status"] !== "completed" && <p className="mt-2 text-[10px]" style={{ color: "var(--ink-3)" }}>AI enrichment: {String(aiEnrichment["status"])}</p>}{event.details?.["error_message"] && <p className="mt-1 text-xs" style={{ color: "var(--bad)" }}>{String(event.details["error_message"])}</p>}</div>
                </div>
                <span className="rounded-full px-2 py-1 text-[10px] font-semibold uppercase" style={{ background: "var(--surface-2)", color: event.event_type === "failed" ? "var(--bad)" : event.event_type === "completed" ? "var(--ok)" : "var(--ink-2)" }}>{event.status.replaceAll("_", " ")}</span>
              </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center"><PauseCircle size={24} className="mx-auto" style={{ color: "var(--ink-3)" }} /><p className="mt-3 text-sm font-medium">No activity recorded yet</p><p className="mx-auto mt-1 max-w-md text-xs leading-5" style={{ color: "var(--ink-3)" }}>Connect a supported source or import a ledger to create real work for this agent. The activity feed records queued, running, completed and failed jobs.</p><Link to="/app/integrations" className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold" style={{ background: "var(--color-accent)", color: "var(--accent-fg)" }}>Connect a source <ArrowUpRight size={13} /></Link></div>
        )}
      </section>
      <p className="mt-5 flex items-center gap-2 text-[11px]" style={{ color: "var(--ink-3)" }}><Clock3 size={12} /> Dashboard refreshes every 5 seconds and subscribes to Supabase Realtime when enabled. Background job frequency depends on configured event triggers and Autopilot scheduling.</p>
    </div>
  );
}
