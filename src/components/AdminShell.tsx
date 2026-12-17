"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  QrCode,
  ClipboardCheck,
  Building2,
  UserCog,
  Settings,
  ScanLine,
  Tv,
  LogOut,
  Menu,
  X,
  Loader2,
  Shield,
} from "lucide-react";

export interface InstitutionOption {
  id: string;
  name: string;
  code: string;
  deadlineTime: string;
  address?: string | null;
  active: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "INSTITUTION_ADMIN";
  institutionId: string | null;
  institution: InstitutionOption | null;
}

interface AdminContextValue {
  user: AuthUser;
  institutions: InstitutionOption[];
  selectedInstitutionId: string;
  setSelectedInstitutionId: (id: string) => void;
  refreshAuth: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminContext() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdminContext must be used inside AdminShell");
  }
  return ctx;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        router.replace("/login");
        return;
      }
      const data = await res.json();
      setUser(data.user);
      const list: InstitutionOption[] = data.institutions || [];
      setInstitutions(list);

      if (data.user.role === "INSTITUTION_ADMIN") {
        setSelectedInstitutionId(data.user.institutionId || "");
      } else {
        setSelectedInstitutionId((prev) => {
          if (prev && (prev === "all" || list.some((i) => i.id === prev))) {
            return prev;
          }
          return list[0]?.id || "all";
        });
      }
    } catch {
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAuth();
  }, [loadAuth]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium text-slate-500">
            Yönetim paneli yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/admin", label: "Özet Panel", icon: LayoutDashboard },
    { href: "/admin/ogrenciler", label: "Öğrenciler", icon: Users },
    { href: "/admin/qr-listesi", label: "QR Kod Listesi (A4)", icon: QrCode },
    { href: "/admin/raporlar", label: "Günlük Yoklama", icon: ClipboardCheck },
    ...(user.role === "SUPER_ADMIN"
      ? [
          { href: "/admin/kurumlar", label: "Kurumlar", icon: Building2 },
          { href: "/admin/yoneticiler", label: "Yöneticiler", icon: UserCog },
        ]
      : []),
    { href: "/admin/ayarlar", label: "Kurum Ayarları", icon: Settings },
  ];

  const activeInstName =
    user.role === "INSTITUTION_ADMIN"
      ? user.institution?.name || "Kurum"
      : selectedInstitutionId === "all"
        ? "Tüm Kurumlar"
        : institutions.find((i) => i.id === selectedInstitutionId)?.name ||
          "Kurum Seçin";

  const activeInstCode =
    user.role === "INSTITUTION_ADMIN"
      ? user.institution?.code || ""
      : selectedInstitutionId !== "all"
        ? institutions.find((i) => i.id === selectedInstitutionId)?.code || ""
        : institutions[0]?.code || "";

  const tvHref = activeInstCode
    ? `/tv?code=${encodeURIComponent(activeInstCode)}`
    : "/tv";

  return (
    <AdminContext.Provider
      value={{
        user,
        institutions,
        selectedInstitutionId,
        setSelectedInstitutionId,
        refreshAuth: loadAuth,
      }}
    >
      <div className="min-h-screen bg-slate-50 lg:flex">
        {/* Mobile Overlay */}
        {mobileOpen && (
          <div
            className="no-print fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Yurt QR Giriş
                </div>
                <div className="text-[11px] text-slate-500">
                  {user.role === "SUPER_ADMIN" ? "Sistem Admini" : "Kurum Admini"}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-indigo-50 font-semibold text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}

            <div className="my-3 space-y-1.5 border-t border-slate-100 pt-3">
              <Link
                href={tvHref}
                target="_blank"
                className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <Tv className="h-4 w-4 text-indigo-600" />
                Canlı TV Ekranını Aç
              </Link>
              <Link
                href="/kiosk"
                target="_blank"
                className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <ScanLine className="h-4 w-4 text-emerald-600" />
                Kiosk QR Ekranını Aç
              </Link>
            </div>
          </nav>

          <div className="border-t border-slate-200 p-4">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-indigo-600">
                {user.role === "SUPER_ADMIN" ? (
                  <Shield className="h-4 w-4" />
                ) : (
                  <Building2 className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {user.name}
                </div>
                <div className="truncate text-xs text-slate-500">
                  {user.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:border-red-200 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Çıkış Yap
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {user.role === "SUPER_ADMIN" ? (
                <div className="flex items-center gap-2">
                  <Building2 className="hidden h-4 w-4 text-slate-400 sm:block" />
                  <select
                    value={selectedInstitutionId}
                    onChange={(e) => setSelectedInstitutionId(e.target.value)}
                    aria-label="Kurum Seçimi"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800 outline-none focus:border-indigo-500"
                  >
                    <option value="all">Tüm Kurumlar</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Building2 className="h-4 w-4 text-indigo-600" />
                  <span>{activeInstName}</span>
                </div>
              )}
            </div>

            <div className="text-xs font-medium text-slate-500">
              {new Intl.DateTimeFormat("tr-TR", {
                timeZone: "Europe/Istanbul",
                day: "numeric",
                month: "long",
                year: "numeric",
              }).format(new Date())}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}
