"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Home, Menu, X } from "lucide-react";
import styles from "./Navbar.module.css";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", isHome: true },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dataset", label: "Eksplorasi Dataset" },
  { href: "/clustering", label: "Pola Belanja" },
  { href: "/association", label: "Rekomendasi Produk" },
  { href: "/model-analytics", label: "Model Analytics" },
];

export function Navbar() {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();

  const headerRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const hadActiveRef = useRef(false);
  const [pill, setPill] = useState<{ left: number; width: number; animate: boolean } | null>(null);

  const activeHref = isLanding
    ? null
    : NAV_ITEMS.find(
        (item) => !item.isHome && (pathname === item.href || pathname.startsWith(`${item.href}/`))
      )?.href ?? null;

  const measurePill = useCallback(
    (allowAnimate: boolean) => {
      if (!activeHref) {
        hadActiveRef.current = false;
        setPill(null);
        return;
      }
      const el = linkRefs.current[activeHref];
      if (!el) return;
      const shouldAnimate = allowAnimate && hadActiveRef.current && !reduced;
      hadActiveRef.current = true;
      setPill({
        left: el.offsetLeft,
        width: el.offsetWidth,
        animate: shouldAnimate,
      });
    },
    [activeHref, reduced]
  );

  useLayoutEffect(() => {
    measurePill(true);
  }, [measurePill]);

  useEffect(() => {
    const onResize = () => measurePill(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measurePill]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
    };
  }, [open]);

  if (isLanding) {
    return null;
  }

  return (
    <header ref={headerRef} className={styles.wrapper}>
      <nav className={`container ${styles.bar}`} aria-label="Navigasi utama">
        <Link href="/" className={styles.brand} onClick={() => setOpen(false)}>
          <img
            src="/brand/logo.png"
            alt="Logo Bakalytics"
            width={32}
            height={32}
            className={styles.logo}
          />
          <span className={styles.wordmark}>
            Baka<span className={styles.accent}>lytics</span>
          </span>
        </Link>

        <ul ref={listRef} className={styles.desktopLinks}>
          {pill && (
            <span
              aria-hidden="true"
              className={`${styles.activePillBg} ${pill.animate ? styles.activePillAnimate : ""}`}
              style={{
                width: `${pill.width}px`,
                transform: `translate3d(${pill.left}px, 0, 0)`,
              }}
            />
          )}
          {NAV_ITEMS.map((item) => {
            const active = item.href === activeHref;
            return (
              <li key={item.href}>
                <Link
                  ref={(el) => {
                    linkRefs.current[item.href] = el;
                  }}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.link} ${active ? styles.linkActiveText : ""}`}
                >
                  <span className={styles.linkLabel}>
                    {item.isHome && <Home size={15} aria-hidden="true" />}
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          className={styles.mobileToggle}
          aria-expanded={open}
          aria-controls="mobile-nav-dropdown"
          aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={19} /> : <Menu size={19} />}
          <span>Menu</span>
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav-dropdown"
            aria-label="Menu navigasi mobile"
            className={`container ${styles.mobileDropdownWrap}`}
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
            }
          >
            <div className={styles.mobileDropdown}>
              {NAV_ITEMS.map((item) => {
                const active = item.href === activeHref;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`${styles.mobileLink} ${active ? styles.mobileLinkActive : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    {item.isHome && <Home size={16} aria-hidden="true" />}
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
