"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const appLinks = [
  { name: "Home", href: "/" },
  { name: "Dashboard", href: "/dashboard/graficos" },
  { name: "Add Transaction", href: "/dashboard/inserir" },
  { name: "Transactions", href: "/dashboard/transacoes" },
];

const authLinks = [
  { name: "Login", href: "/login" },
  { name: "Register", href: "/register" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [hasToken, setHasToken] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      setHasToken(Boolean(localStorage.getItem("token")));
    };

    syncAuth();
    window.addEventListener("storage", syncAuth);
    return () => window.removeEventListener("storage", syncAuth);
  }, [pathname]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    setHasToken(false);
    setMenuOpen(false);
    router.push("/login");
  };

  return (
    <header className="sf-header">
      <div className="sf-header-inner">
        <Link
          href="/"
          className="sf-brand"
          onClick={() => setMenuOpen(false)}
        >
          <span className="sf-brand-mark">SF</span>
          <span>Smart Finance</span>
        </Link>

        <button
          type="button"
          className="sf-menu-toggle"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav
          className={`sf-nav ${menuOpen ? "sf-nav--open" : ""}`}
          aria-label="Main navigation"
        >
          <div className="sf-nav-group">
            {appLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href ||
                    (link.href === "/dashboard/graficos" &&
                      pathname === "/dashboard");

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className={`sf-nav-link ${isActive ? "is-active" : ""}`}
                >
                  {link.name}
                </Link>
              );
            })}
          </div>

          <div className="sf-nav-auth">
            {authLinks.map((link) => {
              const isActive = pathname === link.href;
              const isPrimary = link.href === "/register";

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className={`sf-auth-link ${
                    isPrimary ? "sf-auth-link--primary" : ""
                  } ${isActive ? "is-active" : ""}`}
                >
                  {link.name}
                </Link>
              );
            })}

            {hasToken && (
              <button
                type="button"
                onClick={handleLogout}
                className="sf-logout-btn"
              >
                Sign out
              </button>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
