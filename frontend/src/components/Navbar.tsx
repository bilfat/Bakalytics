"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Menu, X } from "lucide-react";
import styles from "./Navbar.module.css";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dataset", label: "Eksplorasi Dataset" },
  { href: "/clustering", label: "Pola Belanja" },
  { href: "/association", label: "Rekomendasi Produk" },
  { href: "/model-analytics", label: "Model Analytics" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();

  const listRef = useRef<HTMLUListElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const hadActiveRef = useRef(false);
  const [pill, setPill] = useState<{ left: number; width: number; animate: boolean } | null>(null);

  const activeHref =
    NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href ??
    null;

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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.wrapper}>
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
                  <span className={styles.linkLabel}>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          className={styles.mobileToggle}
          aria-expanded={open}
          aria-controls="mobile-nav-drawer"
          aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={19} /> : <Menu size={19} />}
          <span>Menu</span>
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <div className={styles.drawerPortal}>
            <motion.div
              className={styles.backdrop}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              id="mobile-nav-drawer"
              aria-label="Menu navigasi mobile"
              className={styles.drawer}
              initial={reduced ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={reduced ? undefined : { x: "100%" }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
              }
            >
              <div className={styles.drawerHeader}>
                <span className={styles.wordmark}>
                  Baka<span className={styles.accent}>lytics</span>
                </span>
                <button
                  type="button"
                  className={styles.drawerClose}
                  aria-label="Tutup menu"
                  onClick={() => setOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>
              <div className={styles.drawerLinks}>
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
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
}
