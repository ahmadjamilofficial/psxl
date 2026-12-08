import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bot,
  BookOpen,
  ChevronDown,
  CreditCard,
  Cloud,
  CloudOff,
  RefreshCw,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Plus,
  PieChart,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Star,
  Sun,
  TrendingUp,
  User,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth-context";
import { CommandBarProvider } from "@/components/intelligence/AuditXCommandBar";
import {
  NotificationBell,
  NotificationCenter,
} from "@/components/notifications/NotificationCenter";
import { usePendingApprovals } from "@/lib/data-hooks";
import { useEcosystemSync } from "@/lib/use-ecosystem-sync";
import { useTheme } from "@/lib/theme-context";
import { brandText } from "@/lib/brand";
import { GlobalSymbolSearch } from "@/components/market/GlobalSymbolSearch";

const SIDEBAR_KEY = "psxl.sidebar.expanded";
const MEGA_GROUPS_KEY = "psxl.sidebar.mega-groups";
function readSidebarPref(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return false;
  }
}
function writeSidebarPref(v: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SIDEBAR_KEY, String(v));
  } catch {
    /* ignore */
  }
}

const primaryItem = { label: brandText("Ask {{brand}}"), icon: Sparkles, to: "/app/parser" } as const;

const navGroups = [
  {
    title: "Market",
    items: [
      { label: "Overview", icon: LayoutDashboard, to: "/app/overview" },
      { label: "Market Intelligence", icon: TrendingUp, to: "/app/market-intelligence" },
      { label: "Market Distribution", icon: PieChart, to: "/app/market-distribution" },
    ],
  },
  {
    title: "Analysis",
    items: [
      { label: "Companies", icon: BarChart3, to: "/app/companies" },
      { label: "Quantitative Lab", icon: FlaskConical, to: "/app/quantitative-lab" },
      { label: "Market Analysis", icon: Zap, to: "/app/market-analysis" },
    ],
  },
  {
    title: "Personal",
    items: [
      { label: "Portfolio", icon: Wallet, to: "/app/portfolio" },
      { label: "Watchlists", icon: Star, to: "/app/watchlists" },
      { label: "Ledger", icon: BookOpen, to: "/app/ledger" },
      { label: "Tax Center", icon: Shield, to: "/app/tax" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Agents", icon: Bot, to: "/app/agent" },
      { label: "Financial world", icon: Wallet, to: "/app/financial-world" },
      { label: "Integrations", icon: Share2, to: "/app/integrations" },
      { label: "Exceptions", icon: Activity, to: "/app/reconciliation" },
      { label: "Activity", icon: Activity, to: "/app/activity" },
      { label: "Audit Trail", icon: Shield, to: "/app/audit-trail" },
      { label: "Review Inbox", icon: Inbox, to: "/app/review" },
      { label: "Settings", icon: Settings, to: "/app/settings" },
      { label: "Billing", icon: CreditCard, to: "/app/billing" },
    ],
  },
] as const;

const mobileTabs = [
  { label: "Overview", icon: LayoutDashboard, to: "/app/overview" },
  { label: "Portfolio", icon: Wallet, to: "/app/portfolio" },
  { label: brandText("Ask {{brand}}"), icon: Sparkles, to: "/app/parser" },
  { label: "Ledger", icon: BookOpen, to: "/app/ledger" },
] as const;

function NavItem({
  label,
  icon: Icon,
  to,
  active,
  collapsed,
  accent,
  badge,
  onClick,
}: {
  label: string;
  icon: typeof LayoutDashboard;
  to: string;
  active: boolean;
  collapsed: boolean;
  accent?: boolean;
  badge?: number;
  onClick?: (() => void) | undefined;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      title={label}
      className={`group/nav-item relative flex items-center rounded-lg text-sm font-medium transition-all duration-200 ease-out hover:translate-x-0.5 ${
        collapsed ? "size-10 justify-center hover:scale-[1.04]" : "gap-3 px-3 py-2.5"
      }`}
      style={{
        background: active || accent ? "var(--sidebar-accent)" : "transparent",
        color: active || accent ? "var(--sidebar-primary)" : "var(--sidebar-foreground)",
        opacity: active || accent ? 1 : 0.72,
      }}
      onMouseEnter={(e) => {
        if (!active && !accent) {
          (e.currentTarget as HTMLElement).style.background = "var(--sidebar-accent)";
          (e.currentTarget as HTMLElement).style.color = "var(--sidebar-accent-foreground)";
          (e.currentTarget as HTMLElement).style.opacity = "1";
        }
      }}
      onMouseLeave={(e) => {
        if (!active && !accent) {
          (e.currentTarget as HTMLElement).style.background = "transparent";
          (e.currentTarget as HTMLElement).style.color = "var(--sidebar-foreground)";
          (e.currentTarget as HTMLElement).style.opacity = "0.72";
        }
      }}
    >
      <Icon size={18} strokeWidth={1.75} />
      {!collapsed && <span className="truncate">{label}</span>}
      {badge != null && badge > 0 && (
        <span
          className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
          style={{ background: "var(--bad)", color: "#fff" }}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {collapsed && badge != null && badge > 0 && (
        <span
          className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
          style={{ background: "var(--bad)", color: "#fff" }}
        >
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </Link>
  );
}

function InnerShell({ children }: { children: ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const nav = useNavigate();
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const demoMode = currentPath === "/demo";
  const demoView = new URLSearchParams(routerState.location.search).get("view") ?? "overview";
  const { setTheme, actualTheme } = useTheme();
  const syncStatus = useEcosystemSync(profile?.org_id);

  const [expanded, setExpanded] = useState(() => readSidebarPref());
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [openMegaGroups, setOpenMegaGroups] = useState<string[]>(() => {
    if (typeof window === "undefined") return ["Market", "Analysis", "Personal", "System"];
    try {
      const saved = localStorage.getItem(MEGA_GROUPS_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      const valid = Array.isArray(parsed) ? parsed.filter((name): name is string => ["Market", "Analysis", "Personal", "System"].includes(name)) : [];
      return valid.length ? valid : ["Market", "Analysis", "Personal", "System"];
    } catch {
      return ["Market", "Analysis", "Personal", "System"];
    }
  });
  const [activeMegaGroup, setActiveMegaGroup] = useState("Market");
  const [megaPickerOpen, setMegaPickerOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { data: pendingApprovals } = usePendingApprovals(profile?.org_id);
  const reviewBadge = (pendingApprovals ?? []).length;

  useEffect(() => {
    writeSidebarPref(expanded);
  }, [expanded]);

  useEffect(() => {
    try {
      localStorage.setItem(MEGA_GROUPS_KEY, JSON.stringify(openMegaGroups));
    } catch {
      // Navigation still works for this session when storage is unavailable.
    }
    if (openMegaGroups.length && !openMegaGroups.includes(activeMegaGroup)) {
      setActiveMegaGroup(openMegaGroups[0]!);
    }
  }, [openMegaGroups, activeMegaGroup]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleSignOut() {
    await signOut();
    setUserMenuOpen(false);
    nav({ to: "/signin", replace: true });
  }

  const displayName = profile?.full_name || user?.email?.split("@")[0] || "User";
  const orgName = profile?.org_name || "My Organisation";
  const rawPlan = (profile?.plan || "free").toLowerCase();
  const planLabel = rawPlan.includes("tax") ? "Tax Pro" : rawPlan.includes("investor") ? "Investor" : rawPlan.includes("pro") ? "Pro" : "Starter";
  const workspaceLabel = orgName.length > 20 ? "Workspace" : orgName;
  const toFor = (to: string) => demoMode ? `/demo?view=${to.replace("/app/", "").split("?")[0]}` : to;
  const visibleNavGroups = navGroups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, to: toFor(item.to) })),
  }));
  const currentNavPath = demoMode ? `/app/${demoView}` : currentPath;
  const routeMegaGroup = navGroups.find((group) =>
    group.items.some((item) => currentNavPath === item.to || currentNavPath.startsWith(item.to + "/")),
  )?.title;
  useEffect(() => {
    if (routeMegaGroup && openMegaGroups.includes(routeMegaGroup)) {
      setActiveMegaGroup(routeMegaGroup);
    }
  }, [routeMegaGroup, openMegaGroups]);
  const activeNavGroup = visibleNavGroups.find((group) => group.title === activeMegaGroup);
  const closeMegaGroup = (title: string) => {
    const next = openMegaGroups.filter((item) => item !== title);
    setOpenMegaGroups(next);
    if (activeMegaGroup === title) setActiveMegaGroup(next[0] ?? "");
  };
  const openMegaGroup = (title: string) => {
    setOpenMegaGroups((current) => current.includes(title) ? current : [...current, title]);
    setActiveMegaGroup(title);
    setMegaPickerOpen(false);
  };
  const visibleMobileTabs = mobileTabs.map((tab) => ({ ...tab, to: toFor(tab.to) }));
  const isAskPage = demoMode ? demoView === "parser" : currentPath.startsWith("/app/parser");
  const initials = displayName.charAt(0).toUpperCase();
  const avatarUrl = (profile?.avatar_url || user?.user_metadata?.["avatar_url"]) as
    string | undefined;

  const isActive = (to: string) => demoMode
      ? demoView === (to.split("?view=")[1] ?? "")
      : to === "/app/settings?tab=usage"
      ? currentPath === "/app/settings" &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("tab") === "usage"
      : currentPath === to || currentPath.startsWith(to + "/");
  const tabActive = visibleMobileTabs.some((tab) => isActive(tab.to));

  function SidebarContent({ collapsed, onClose }: { collapsed: boolean; onClose?: () => void }) {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <div className={`shrink-0 ${collapsed ? "flex flex-col items-center gap-3 p-3" : "p-4"}`}>
          <div className="flex w-full items-center justify-between">
            {collapsed ? (
              <button
                type="button"
                aria-label="Expand navigation"
                onClick={() => (onClose ? onClose() : setExpanded(true))}
                className="group/brand-mark flex size-10 items-center justify-center rounded-xl transition-all duration-200 ease-out hover:-translate-y-0.5 hover:scale-105 hover:bg-surface-hover"
                style={{ background: "var(--sidebar)", border: "1px solid var(--sidebar-border)" }}
              >
                <span className="transition-transform duration-200 ease-out group-hover/brand-mark:rotate-[-4deg]"><LogoMark size={20} /></span>
              </button>
            ) : (
              <>
                <Link to={toFor("/app/parser")} onClick={onClose} aria-label={brandText("{{brand}} home")}>
                  <Logo />
                </Link>
                <button
                  type="button"
                  aria-label="Collapse navigation"
                  onClick={() => (onClose ? onClose() : setExpanded(false))}
                  className="flex size-8 items-center justify-center rounded-xl transition-all duration-200 ease-out hover:-translate-x-0.5 hover:bg-surface-hover"
                  title="Collapse sidebar"
                >
                  <PanelLeft size={16} strokeWidth={1.75} style={{ color: "var(--ink-3)" }} />
                </button>
              </>
            )}
          </div>

          {!collapsed && (
            <div
              className="mt-4 flex w-full items-center justify-between rounded-md px-3 py-2.5 text-xs"
              style={{
                background: "var(--sidebar-accent)",
                border: "1px solid var(--sidebar-border)",
              }}
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{workspaceLabel}</p>
                <span className="mt-1 inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ background: "var(--surface-sunken)", color: "var(--ink-2)", border: "1px solid var(--sidebar-border)" }}>
                  {planLabel}
                </span>
              </div>
              <ChevronDown size={14} strokeWidth={1.75} style={{ color: "var(--ink-3)" }} />
            </div>
          )}
        </div>

        <nav
          className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-thin ${
            collapsed ? "flex flex-col items-center gap-1 px-3" : "space-y-4 px-4"
          }`}
        >
          <NavItem
            label={primaryItem.label}
            icon={primaryItem.icon}
            to={toFor(primaryItem.to)}
            collapsed={collapsed}
            accent
            active={isActive(primaryItem.to)}
            onClick={onClose}
          />

          {!collapsed && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1">
                {openMegaGroups.map((title) => (
                  <div key={title} className="inline-flex max-w-full items-center rounded-md border" style={{ borderColor: "var(--sidebar-border)", background: activeMegaGroup === title ? "var(--sidebar-accent)" : "transparent" }}>
                    <button type="button" onClick={() => setActiveMegaGroup(title)} className="max-w-[88px] truncate px-2 py-1.5 text-[10px] font-semibold" style={{ color: activeMegaGroup === title ? "var(--sidebar-primary)" : "var(--sidebar-foreground)" }}>
                      {title}
                    </button>
                    <button type="button" aria-label={`Close ${title} mega tab`} title={`Close ${title}`} onClick={() => closeMegaGroup(title)} className="px-1 py-1.5" style={{ color: "var(--ink-3)" }}>
                      <X size={11} />
                    </button>
                  </div>
                ))}
                <button type="button" aria-label="Open a mega tab" title="Open mega tab" onClick={() => setMegaPickerOpen((value) => !value)} className="flex size-7 items-center justify-center rounded-md border" style={{ borderColor: "var(--sidebar-border)", color: "var(--ink-3)" }}>
                  <Plus size={13} />
                </button>
              </div>
              {megaPickerOpen && (
                <div className="flex flex-wrap gap-1 rounded-md p-2" style={{ background: "var(--surface-sunken)", border: "1px solid var(--hairline)" }}>
                  {navGroups.filter((group) => !openMegaGroups.includes(group.title)).map((group) => (
                    <button key={group.title} type="button" onClick={() => openMegaGroup(group.title)} className="rounded px-2 py-1 text-[10px] font-semibold" style={{ color: "var(--ink-2)", border: "1px solid var(--hairline)" }}>
                      + {group.title}
                    </button>
                  ))}
                  {!navGroups.some((group) => !openMegaGroups.includes(group.title)) && <span className="px-1 py-1 text-[10px]" style={{ color: "var(--ink-3)" }}>All sections are open</span>}
                </div>
              )}
            </div>
          )}
          {(collapsed ? visibleNavGroups : activeNavGroup ? [activeNavGroup] : []).map((group) => (
            <div key={group.title} className={collapsed ? "flex flex-col items-center gap-1" : "space-y-0.5"}>
              {collapsed && <div className="my-1 h-px w-6" style={{ background: "var(--sidebar-border)" }} />}
              {group.items.map((item) => (
                <NavItem
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  to={item.to}
                  collapsed={collapsed}
                  active={isActive(item.to)}
                  badge={item.to === "/app/review" ? reviewBadge : undefined}
                  onClick={onClose}
                />
              ))}
            </div>
          ))}
        </nav>

        <div ref={collapsed ? undefined : userMenuRef} className="relative shrink-0 p-3">
          <button
            type="button"
            onClick={() => setUserMenuOpen((v) => !v)}
            title={displayName}
            className={`flex w-full items-center rounded-xl transition-colors ${
              collapsed ? "justify-center py-2" : "gap-3 px-3 py-2.5"
            }`}
            style={{ color: "var(--sidebar-foreground)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--sidebar-accent)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            <div
              className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold"
              style={{
                background: avatarUrl ? "transparent" : "var(--color-accent)",
                color: "var(--accent-fg)",
              }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
              ) : (
                initials
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
                  {user?.email ?? ""}
                </p>
              </div>
            )}
          </button>

          <AnimatePresence>
            {userMenuOpen && (
              <motion.div
                ref={collapsed ? userMenuRef : undefined}
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden rounded-2xl p-2"
                style={{
                  position: collapsed ? "fixed" : "absolute",
                  ...(collapsed
                    ? { bottom: "16px", left: "72px", minWidth: 220 }
                    : {
                        bottom: "100%",
                        left: "12px",
                        right: "12px",
                        marginBottom: "4px",
                        minWidth: 180,
                      }),
                  zIndex: 9999,
                  border: "1px solid var(--sidebar-border)",
                  background: "var(--sidebar)",
                  boxShadow: "var(--shadow-hover)",
                }}
              >
                <div className="flex items-center gap-2.5 px-3 py-2 mb-1">
                  <div
                    className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold"
                    style={{
                      background: avatarUrl ? "transparent" : "var(--color-accent)",
                      color: "var(--accent-fg)",
                    }}
                  >
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    <p className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
                      {user?.email ?? ""}
                    </p>
                  </div>
                </div>
                <div className="my-1 h-px" style={{ background: "var(--sidebar-border)" }} />
                <Link
                  to={toFor("/app/settings")}
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors"
                  style={{ color: "var(--sidebar-foreground)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--sidebar-accent)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <User size={16} strokeWidth={1.75} />
                  Account settings
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors"
                  style={{ color: "var(--bad)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--sidebar-accent)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <LogOut size={16} strokeWidth={1.75} />
                  Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div
      className="psxl-product-shell flex h-screen overflow-hidden"
      style={{
        height: "100dvh",
        minHeight: 0,
        background: "var(--color-login-bg)",
        fontFamily: "var(--font-body)",
        color: "var(--color-text)",
      }}
    >
      <motion.aside
        animate={{ width: expanded ? 256 : 64 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="relative hidden h-dvh h-screen min-h-0 shrink-0 overflow-hidden lg:sticky lg:top-0 lg:flex lg:flex-col"
        onClick={() => { if (!expanded) setExpanded(true); }}
        style={{ background: "var(--sidebar)", borderRight: "1px solid var(--sidebar-border)", cursor: expanded ? "default" : "pointer" }}
      >
        {SidebarContent({ collapsed: !expanded })}
      </motion.aside>



      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className="flex shrink-0 items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6"
          style={{ background: "var(--sidebar)" }}
        >
          <div className="min-w-0 lg:hidden">
            <LogoMark size={22} />
          </div>
          <GlobalSymbolSearch />
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[10px] font-semibold sm:px-2.5 sm:text-xs"
              title={syncStatus === "live" ? "Workspace sync is connected. Market quote availability is shown separately on market pages." : syncStatus === "connecting" ? "Connecting to workspace sync" : "Workspace sync is unavailable; pages will refresh periodically."}
              style={{ background: "var(--sidebar-accent)", color: syncStatus === "live" ? "var(--ok)" : "var(--ink-3)" }}
              aria-live="polite"
            >
              {syncStatus === "live" ? <Cloud size={14} /> : syncStatus === "connecting" ? <RefreshCw size={13} className="animate-spin" /> : <CloudOff size={14} />}
              <span className="hidden sm:inline">{syncStatus === "live" ? "Workspace synced" : syncStatus === "connecting" ? "Syncing" : "Offline"}</span>
            </div>
            <button
              type="button"
              onClick={() => setTheme(actualTheme === "dark" ? "light" : "dark")}
              className="flex items-center justify-center rounded-xl p-2 transition-colors hover:bg-surface-hover"
              title={actualTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              style={{ color: "var(--ink-2)" }}
            >
              {actualTheme === "dark" ? (
                <Sun size={18} strokeWidth={1.75} />
              ) : (
                <Moon size={18} strokeWidth={1.75} />
              )}
            </button>

            {!isAskPage && (
              <Link
                to={toFor("/app/parser")}
                className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white"
                style={{
                  background: "var(--color-accent)",
                  boxShadow: "var(--shadow-accent)",
                }}
              >
                <Sparkles size={14} strokeWidth={2} />
                {brandText("Ask {{brand}}")}
              </Link>
            )}

            <div className="relative">
              <NotificationBell userId={user?.id} onClick={() => setNotifOpen(true)} />
              <NotificationCenter open={notifOpen} onClose={() => setNotifOpen(false)} />
            </div>
          </div>
        </header>

        <main
          className={`app-mobile-main min-h-0 flex-1 ${isAskPage ? "overflow-hidden" : "overflow-y-auto scrollbar-thin"}`}
        >
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden"
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
      >
        <div
          className="mx-auto flex max-w-lg items-stretch justify-between rounded-lg px-1.5 py-1.5"
          style={{
            background: "color-mix(in oklch, var(--sidebar) 88%, transparent)",
            border: "1px solid var(--sidebar-border)",
            boxShadow: "0 18px 50px color-mix(in oklch, var(--color-text) 18%, transparent)",
            backdropFilter: "blur(22px) saturate(1.4)",
          }}
        >
          {visibleMobileTabs.map((tab) => {
            const active = isActive(tab.to);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                onClick={() => setMoreOpen(false)}
                className="relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-md px-1 py-1 text-[9px] font-semibold"
                style={{
                  color: active ? "var(--sidebar-primary)" : "var(--ink-3)",
                  background: active ? "var(--sidebar-accent)" : "transparent",
                }}
              >
                <Icon size={17} strokeWidth={active ? 2.1 : 1.7} />
                <span className="max-w-full truncate">{tab.label}</span>
                {tab.to === "/app/review" && reviewBadge > 0 && (
                  <span
                    className="absolute end-2 top-1 flex size-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                    style={{ background: "var(--bad)" }}
                  >
                    {reviewBadge > 9 ? "9+" : reviewBadge}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[9px] font-semibold"
            style={{
              color: moreOpen || !tabActive ? "var(--sidebar-primary)" : "var(--ink-3)",
              background: moreOpen || !tabActive ? "var(--sidebar-accent)" : "transparent",
            }}
          >
            <MoreHorizontal size={17} strokeWidth={moreOpen || !tabActive ? 2.1 : 1.7} />
            <span className="max-w-full truncate">More</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 lg:hidden"
              style={{ background: "var(--scrim)", backdropFilter: "blur(6px)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              className="fixed inset-x-0 bottom-0 z-50 lg:hidden"
              initial={{ y: "110%" }}
              animate={{ y: 0 }}
              exit={{ y: "110%" }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <div
                className="mx-auto max-h-[78dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] px-4 pb-28 pt-3"
                style={{
                  background: "var(--sidebar)",
                  border: "1px solid var(--sidebar-border)",
                  boxShadow: "var(--shadow-hover)",
                }}
              >
                <div
                  className="mx-auto mb-4 h-1 w-10 rounded-full"
                  style={{ background: "var(--sidebar-border)" }}
                />
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm font-semibold">More</p>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    aria-label="Close navigation"
                  >
                    <X size={18} strokeWidth={1.75} />
                  </button>
                </div>
                <div
                  className="mb-4 flex items-center gap-3 rounded-2xl px-3 py-3"
                  style={{
                    background: "var(--sidebar-accent)",
                    border: "1px solid var(--sidebar-border)",
                  }}
                >
                  <div
                    className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold"
                    style={{
                      background: avatarUrl ? "transparent" : "var(--color-accent)",
                      color: "var(--accent-fg)",
                    }}
                  >
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    <p className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
                      {workspaceLabel} · {planLabel}
                    </p>
                  </div>
                </div>
                {visibleNavGroups.map((group) => (
                  <div key={group.title} className="mb-4">
                    <p
                      className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: "var(--ink-3)" }}
                    >
                      {group.title}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.to);
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setMoreOpen(false)}
                            className="flex items-center gap-2.5 rounded-2xl px-3 py-3 text-sm font-medium"
                            style={{
                              background: active
                                ? "var(--sidebar-accent)"
                                : "var(--color-login-bg)",
                              color: active
                                ? "var(--sidebar-primary)"
                                : "var(--sidebar-foreground)",
                              border: "1px solid var(--sidebar-border)",
                            }}
                          >
                            <Icon size={16} strokeWidth={1.75} />
                            <span className="truncate">{item.label}</span>
                            {item.to === "/app/review" && reviewBadge > 0 && (
                              <span
                                className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                                style={{ background: "var(--bad)" }}
                              >
                                {reviewBadge}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mb-2 flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-medium"
                  style={{ color: "var(--bad)", border: "1px solid var(--sidebar-border)" }}
                >
                  <LogOut size={16} strokeWidth={1.75} />
                  Sign out
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <CommandBarProvider>
      <InnerShell>{children}</InnerShell>
    </CommandBarProvider>
  );
}
