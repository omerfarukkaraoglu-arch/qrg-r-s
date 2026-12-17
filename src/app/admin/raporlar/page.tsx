"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Trash2,
  UserCheck,
  Loader2,
  Smartphone,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

interface ReportRecord {
  studentId: string;
  fullName: string;
  schoolName: string | null;
  studentNo: string | null;
  roomNo: string | null;
  grade: string | null;
  phone: string | null;
  institutionName: string;
  status: "PRESENT" | "LATE" | "MISSING";
  checkIn: {
    id: string;
    checkedInAt: string;
    timeFormatted: string;
    isLate: boolean;
    method: string;
    note: string | null;
  } | null;
}

interface ReportResponse {
  dateKey: string;
  dateFormatted: string;
  summary: {
    total: number;
    checkedIn: number;
    missing: number;
    late: number;
  };
  records: ReportRecord[];
}

function getTodayDateKey(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export default function AttendanceReportsPage() {
  const { user, selectedInstitutionId } = useAdminContext();

  const [dateKey, setDateKey] = useState(getTodayDateKey);
  const [filter, setFilter] = useState<"ALL" | "PRESENT" | "MISSING" | "LATE">(
    "ALL"
  );
  const [search, setSearch] = useState("");
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("date", dateKey);
      if (selectedInstitutionId) qs.set("institutionId", selectedInstitutionId);
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [dateKey, selectedInstitutionId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleManualCheckIn(studentId: string) {
    setBusyId(studentId);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, dateKey }),
      });
      if (res.ok) {
        await loadReport();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCheckIn(checkInId: string, fullName: string) {
    if (
      !window.confirm(
        `${fullName} öğrencisinin ${dateKey} tarihli giriş kaydını silmek istediğinize emin misiniz?`
      )
    ) {
      return;
    }
    setBusyId(checkInId);
    try {
      const res = await fetch(`/api/attendance/${checkInId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadReport();
      }
    } finally {
      setBusyId(null);
    }
  }

  const exportUrl = (() => {
    const qs = new URLSearchParams();
    qs.set("date", dateKey);
    if (selectedInstitutionId) qs.set("institutionId", selectedInstitutionId);
    return `/api/attendance/export?${qs.toString()}`;
  })();

  const summary = data?.summary ?? { total: 0, checkedIn: 0, missing: 0, late: 0 };

  const filteredRecords = (data?.records || []).filter((r) => {
    if (filter === "PRESENT" && !r.checkIn) return false;
    if (filter === "MISSING" && r.checkIn) return false;
    if (filter === "LATE" && !r.checkIn?.isLate) return false;

    if (search.trim()) {
      const q = search.trim().toLocaleLowerCase("tr-TR");
      return (
        r.fullName.toLocaleLowerCase("tr-TR").includes(q) ||
        (r.schoolName || "").toLocaleLowerCase("tr-TR").includes(q) ||
        (r.studentNo || "").toLocaleLowerCase("tr-TR").includes(q) ||
        (r.roomNo || "").toLocaleLowerCase("tr-TR").includes(q) ||
        (r.grade || "").toLocaleLowerCase("tr-TR").includes(q)
      );
    }
    return true;
  });

  function renderMethodBadge(method: string) {
    if (method === "QR_PHONE") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
          <Smartphone className="h-3 w-3" />
          Telefon QR
        </span>
      );
    }
    if (method === "QR_KIOSK") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
          <ScanLine className="h-3 w-3" />
          Kiosk QR
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        <ShieldCheck className="h-3 w-3" />
        Manuel
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Günlük Yoklama Raporu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data?.dateFormatted || dateKey}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setDateKey((d) => shiftDateKey(d, -1))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="Önceki Gün"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="relative flex items-center px-2">
              <Calendar className="mr-1.5 h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={dateKey}
                onChange={(e) => e.target.value && setDateKey(e.target.value)}
                className="text-sm font-semibold text-slate-800 outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setDateKey((d) => shiftDateKey(d, 1))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="Sonraki Gün"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDateKey(getTodayDateKey())}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Bugün
          </button>

          <a
            href={exportUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Excel İndir (.xlsx)
          </a>
        </div>
      </div>

      {/* Filter Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={`rounded-2xl border p-4 text-left transition ${
            filter === "ALL"
              ? "border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/20"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">Tümü</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {summary.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("PRESENT")}
          className={`rounded-2xl border p-4 text-left transition ${
            filter === "PRESENT"
              ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="text-xs font-semibold text-emerald-700">
            Giriş Yapanlar
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {summary.checkedIn}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("MISSING")}
          className={`rounded-2xl border p-4 text-left transition ${
            filter === "MISSING"
              ? "border-red-400 bg-red-50/60 ring-2 ring-red-400/20"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="text-xs font-semibold text-red-700">
            Henüz Gelmeyenler
          </div>
          <div className="mt-1 text-2xl font-extrabold text-red-700">
            {summary.missing}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("LATE")}
          className={`rounded-2xl border p-4 text-left transition ${
            filter === "LATE"
              ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="text-xs font-semibold text-amber-700">
            Geç Kalanlar
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">
            {summary.late}
          </div>
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Öğrenci adı, okul, no, oda veya sınıf ara..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
        <div className="text-xs font-semibold text-slate-500">
          Gösterilen: {filteredRecords.length} kayıt
        </div>
      </div>

      {/* Attendance Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">Ad Soyad</th>
                <th className="px-4 py-3.5">Oda / Sınıf</th>
                {user.role === "SUPER_ADMIN" && (
                  <th className="px-4 py-3.5">Kurum</th>
                )}
                <th className="px-4 py-3.5">Durum</th>
                <th className="px-4 py-3.5">Giriş Saati</th>
                <th className="px-4 py-3.5">Yöntem</th>
                <th className="px-5 py-3.5 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={user.role === "SUPER_ADMIN" ? 7 : 6}
                    className="py-12 text-center"
                  >
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-600" />
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={user.role === "SUPER_ADMIN" ? 7 : 6}
                    className="py-12 text-center text-slate-500"
                  >
                    Seçili filtreye uygun kayıt bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.studentId} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {r.fullName}
                      </div>
                      {(r.schoolName || r.studentNo) && (
                        <div className="text-xs text-slate-500">
                          {r.schoolName || ""}
                          {r.schoolName && r.studentNo ? " • " : ""}
                          {r.studentNo ? (
                            <span className="font-mono text-slate-400">
                              {r.studentNo}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {r.roomNo ? `Oda ${r.roomNo}` : "-"}
                      {r.grade ? ` / ${r.grade}` : ""}
                    </td>
                    {user.role === "SUPER_ADMIN" && (
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {r.institutionName}
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      {r.status === "PRESENT" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Giriş Yaptı
                        </span>
                      ) : r.status === "LATE" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Geç Giriş
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                          <Clock className="h-3.5 w-3.5" />
                          Gelmedi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-sm font-bold text-slate-800">
                      {r.checkIn ? r.checkIn.timeFormatted : "-"}
                    </td>
                    <td className="px-4 py-3.5">
                      {r.checkIn ? renderMethodBadge(r.checkIn.method) : "-"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {r.checkIn ? (
                        <button
                          type="button"
                          disabled={busyId === r.checkIn.id}
                          onClick={() =>
                            handleDeleteCheckIn(r.checkIn!.id, r.fullName)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          title="Giriş kaydını sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Sil
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === r.studentId}
                          onClick={() => handleManualCheckIn(r.studentId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Manuel Giriş
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
