"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  QrCode,
  FileSpreadsheet,
  ScanLine,
  Tv,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

interface AttendanceRecord {
  studentId: string;
  fullName: string;
  roomNo: string | null;
  grade: string | null;
  institutionName: string;
  status: "PRESENT" | "LATE" | "MISSING";
  checkIn: {
    id: string;
    checkedInAt: string;
    timeFormatted: string;
    isLate: boolean;
    method: string;
  } | null;
}

interface AttendanceResponse {
  dateKey: string;
  dateFormatted: string;
  summary: {
    total: number;
    checkedIn: number;
    missing: number;
    late: number;
  };
  records: AttendanceRecord[];
}

export default function AdminDashboardPage() {
  const { selectedInstitutionId } = useAdminContext();
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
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
  }, [selectedInstitutionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = data?.summary ?? { total: 0, checkedIn: 0, missing: 0, late: 0 };
  const ratio =
    summary.total > 0 ? Math.round((summary.checkedIn / summary.total) * 100) : 0;

  const recentCheckIns = (data?.records || [])
    .filter((r) => r.checkIn !== null)
    .sort((a, b) =>
      (b.checkIn?.checkedInAt || "").localeCompare(a.checkIn?.checkedInAt || "")
    )
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Günlük Özet Paneli
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {data?.dateFormatted || "Bugünkü yurda giriş durumu"}
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Yenile
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Toplam Aktif Öğrenci
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {summary.total}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Yurda Giriş Yapan
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-700">
              {summary.checkedIn}
            </span>
            <span className="text-sm font-semibold text-emerald-600">
              (%{ratio})
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Henüz Gelmeyen
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900">
            {summary.missing}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Geç Kalan
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-700">
            {summary.late}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-700">
            Bugünkü Yurt Doluluk / Giriş İlerlemesi
          </span>
          <span className="font-bold text-emerald-700">
            {summary.checkedIn} / {summary.total} öğrenci (%{ratio})
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${ratio}%` }}
          />
        </div>
      </div>

      {/* Quick Actions + Recent Feed */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Hızlı İşlemler</h2>

          <Link
            href="/admin/qr-listesi"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/30"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">
                  Yazdırılabilir A4 QR Listesi
                </div>
                <div className="text-xs text-slate-500">
                  İsim + QR kod yan yana listeyi yazdırın
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/ogrenciler"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/30"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">
                  Öğrenci Ekle / Excel Yükle
                </div>
                <div className="text-xs text-slate-500">
                  Tek tek veya Excel/CSV ile toplu öğrenci yükleyin
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/tv"
            target="_blank"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/30"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Tv className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">
                  Canlı TV Karşılama Ekranı
                </div>
                <div className="text-xs text-slate-500">
                  Giriş yapan öğrencileri TV&apos;de anlık karşılayın
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/kiosk"
            target="_blank"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/30"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
                <ScanLine className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">
                  Kiosk QR Okuyucu Ekranı
                </div>
                <div className="text-xs text-slate-500">
                  Yurt girişindeki tablet veya bilgisayarda açın
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Son Giriş Yapan Öğrenciler
              </h2>
              <Link
                href="/admin/raporlar"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Tüm Raporu Gör →
              </Link>
            </div>

            {recentCheckIns.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Bugün henüz yurda giriş yapan öğrenci bulunmuyor.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentCheckIns.map((r) => (
                  <div
                    key={r.studentId}
                    className="flex items-center justify-between px-5 py-3.5"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {r.fullName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.roomNo ? `Oda ${r.roomNo}` : ""}
                        {r.roomNo && r.grade ? " • " : ""}
                        {r.grade || ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {r.checkIn?.isLate && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Geç
                        </span>
                      )}
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-sm font-bold text-emerald-700">
                        {r.checkIn?.timeFormatted}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
