import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoIcon } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";

const links = [
  { label: "Platform", to: "/how-it-works" },
  { label: "How it works", to: "/how-it-works" },
  { label: "Security", to: "/security" },
  { label: "Coverage", to: "/companies" },
  { label: "Pricing", to: "/pricing" },
] as const;

export function HomeNavbar() {
  const [open, setOpen] = useState(false);
  const { actualTheme } = useTheme();
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const isDark = actualTheme === "dark";
  const primaryTo = !loading && session ? "/app/overview" : "/signup";

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <header className="relative z-20 mx-auto grid w-full max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center px-6 pt-7 sm:px-10 lg:px-12">
        <Link to="/" aria-label="PSXL home" className="flex items-center"><LogoIcon size={32} /></Link>
        <nav aria-label="Main navigation" className="psxl-home-nav hidden items-center justify-self-center gap-6 text-[13px] md:flex">
          {links.map((item) => <Link key={item.label} to={item.to} className="psxl-nav-link">{item.label}</Link>)}
        </nav>
        <div className="flex items-center justify-self-end gap-2 sm:gap-3">
          <ThemeToggle surface={false} className="text-[#292929] dark:text-white" />
          <Link to="/signin" className="hidden rounded-full px-4 py-2.5 text-[13px] font-medium text-[#292929] transition hover:bg-black/5 dark:text-white md:inline-flex">Sign in</Link>
          <Link to={primaryTo} className="psxl-pill hidden text-[13px] sm:inline-flex">{!loading && session ? "Open workspace" : "Get started"} <ArrowUpRight size={14} /></Link>
          <button type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="psxl-mobile-navigation" onClick={() => setOpen((value) => !value)} className="relative z-[80] flex size-10 items-center justify-center rounded-full transition-colors md:hidden" style={{ color: isDark ? "#f2f2f0" : "#171717", background: isDark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.055)" }}>
            <AnimatePresence mode="wait" initial={false}>
              {open ? <motion.span key="close" initial={{ rotate: -90, opacity: 0, scale: .7 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: .7 }} transition={{ duration: .18 }}><X size={20} /></motion.span> : <motion.span key="menu" initial={{ rotate: 90, opacity: 0, scale: .7 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: -90, opacity: 0, scale: .7 }} transition={{ duration: .18 }}><Menu size={20} /></motion.span>}
            </AnimatePresence>
          </button>
        </div>
      </header>
      <AnimatePresence>
        {open && <motion.div id="psxl-mobile-navigation" role="dialog" aria-modal="true" aria-label="Main navigation" className="fixed inset-0 z-[70] flex min-h-[100svh] flex-col px-7 pb-[max(28px,env(safe-area-inset-bottom))] pt-8 md:hidden" style={{ background: isDark ? "#101010" : "#f4f4f0", color: isDark ? "#f2f2f0" : "#171717" }} initial={{ x: "100%", opacity: .92 }} animate={{ x: 0, opacity: 1 }} exit={{ x: "100%", opacity: .92 }} transition={{ duration: .48, ease: [0.22, 1, 0.36, 1] }}>
          <div className="flex items-center justify-between">
            <Link to="/" aria-label="PSXL home" onClick={() => setOpen(false)}><LogoIcon size={30} /></Link>
            <button type="button" aria-label="Close navigation menu" onClick={() => setOpen(false)} className="flex size-11 items-center justify-center rounded-full border" style={{ borderColor: isDark ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.16)" }}><X size={21} /></button>
          </div>
          <nav className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
            {links.map((item, index) => <motion.div key={item.label} initial={{ opacity: 0, y: 24, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -12 }} transition={{ duration: .42, delay: .12 + index * .075 }}><Link to={item.to} onClick={() => setOpen(false)} className="text-[clamp(1.65rem,8vw,2.5rem)] font-semibold uppercase tracking-[-.055em] transition-opacity hover:opacity-55">{item.label}</Link></motion.div>)}
            <div className="mt-5 flex items-center gap-5">
              <Link to="/signin" onClick={() => setOpen(false)} className="text-[11px] font-semibold uppercase tracking-[.18em]" style={{ color: isDark ? "#aaa" : "#666" }}>Sign in</Link>
              <button type="button" onClick={() => { setOpen(false); navigate({ to: primaryTo }); }} className="rounded-full px-5 py-3 text-[11px] font-semibold uppercase tracking-[.15em]" style={{ background: isDark ? "#f2f2f0" : "#171717", color: isDark ? "#171717" : "#f4f4f0" }}>{!loading && session ? "Open workspace" : "Get started"} <ArrowUpRight size={13} className="ml-1 inline" /></button>
            </div>
          </nav>
          <div className="flex items-center justify-between text-[9px] font-medium uppercase tracking-[.2em]" style={{ color: isDark ? "#777" : "#999" }}><span>PSXL · Your records, reconciled</span><span>Menu / 0{links.length}</span></div>
        </motion.div>}
      </AnimatePresence>
    </>
  );
}
