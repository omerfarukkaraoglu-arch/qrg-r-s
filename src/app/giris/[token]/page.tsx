"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Building2,
  UserCheck,
  AlertCircle,
  Loader2,
  CalendarDays,
  DoorOpen,
} from "lucide-react";

interface CheckInResponse {
  student: {
    id: string;
    fullName: string;
    studentNo: string | null;
    roomNo: string | null;
    grade: string | null;
    institutionName: string;
    deadlineTime?: string;
  };
  dateKey: string;
  dateFormatted: string;
  checkedIn?: boolean;
  alreadyCheckedIn?: boolean;
  checkIn: {
    id: string;
    checkedInAt: string;
    timeFormatted: string;
    isLate: boolean;
    method: string;
  } | null;
}

export default function StudentCheckInPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [data, setData] = useState<CheckInResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCheckedIn, setJustCheckedIn] = useState(false);
  const [nowTime, setNowTime] = useState("");

  useEffect(() => {
    const updateClock = () => {
      setNowTime(
        new Intl.DateTimeFormat("tr-TR", {
          timeZone: "Europe/Istanbul",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date())
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/checkin/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || "QR kod doğrulanamadı.");
        } else {
          setData(json);
        }
      } catch {
        if (!cancelled) {
          setError("Bağlantı hatası oluştu. Lütfen internetinizi kontrol edin.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleCheckIn() {
    if (!token || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/checkin/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: "QR_PHONE" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Giriş kaydedilemedi.");
      } else {
        setData({
          ...json,
          checkedIn: true,
        });
        setJustCheckedIn(!json.alreadyCheckedIn);
      }
    } catch {
      setError("Giriş isteği gönderilemedi. Lütfen tekrar deneyin.");
    } finally {
      setSubmitting(false);
    }
  }

  const isCheckedIn = Boolean(data?.checkedIn || data?.checkIn);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-100 to-slate-50 px-4 py-8">
      <div className="w-full max-w-md">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-lg">
            <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
            <p className="mt-4 text-base font-medium text-slate-600">
              Öğrenci bilgileri yükleniyor...
            </p>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertCircle className="h-9 w-9" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              QR Kod Geçersiz
            </h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
          </div>
        ) : data ? (
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70">
            {/* Top Institution Header */}
            <div
              className={`px-6 py-5 text-center text-white ${
                isCheckedIn
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600"
                  : "bg-gradient-to-r from-indigo-600 to-blue-600"
              }`}
            >
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                <Building2 className="h-3.5 w-3.5" />
                {data.student.institutionName}
              </div>
              <div className="mt-2.5 flex items-center justify-center gap-2 text-xs text-white/90">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>{data.dateFormatted}</span>
              </div>
            </div>

            {/* Student Card Body */}
            <div className="px-6 py-8 text-center">
              <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Öğrenci Adı Soyadı
              </p>
              <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
                {data.student.fullName}
              </h1>

              {(data.student.roomNo ||
                data.student.grade ||
                data.student.studentNo) && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {data.student.roomNo && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Oda: {data.student.roomNo}
                    </span>
                  )}
                  {data.student.grade && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Sınıf: {data.student.grade}
                    </span>
                  )}
                  {data.student.studentNo && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      No: {data.student.studentNo}
                    </span>
                  )}
                </div>
              )}

              {!isCheckedIn ? (
                <div className="mt-8">
                  <div className="mb-5 flex items-center justify-center gap-2 text-sm font-medium text-slate-500">
                    <Clock className="h-4 w-4 text-indigo-500" />
                    <span>Güncel Saat:</span>
                    <span className="font-mono text-base font-bold text-slate-800">
                      {nowTime}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCheckIn}
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-6 py-5 text-xl font-bold text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-6 w-6 animate-spin" />
                        Kaydediliyor...
                      </>
                    ) : (
                      <>
                        <DoorOpen className="h-7 w-7" />
                        Yurda Giriş Yap
                      </>
                    )}
                  </button>

                  <p className="mt-4 text-xs text-slate-500">
                    Butona bastığınızda bugünkü yurda giriş saatiniz sisteme
                    kaydedilecektir.
                  </p>
                </div>
              ) : (
                <div className="mt-7">
                  <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-6">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
                      <CheckCircle2 className="h-10 w-10" />
                    </div>

                    <div className="mt-4 text-2xl font-extrabold text-emerald-800">
                      Yurda Giriş Yaptı
                    </div>

                    <p className="mt-1 text-sm font-medium text-emerald-700">
                      {justCheckedIn
                        ? "Giriş saatiniz başarıyla sisteme kaydedildi."
                        : "Bugün için yurda giriş kaydınız daha önce alınmış."}
                    </p>

                    <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 shadow-sm">
                      <Clock className="h-5 w-5 text-emerald-600" />
                      <div className="text-left">
                        <div className="text-[11px] font-semibold text-slate-400 uppercase">
                          Kayıtlı Giriş Saati
                        </div>
                        <div className="font-mono text-2xl font-extrabold text-slate-900">
                          {data.checkIn?.timeFormatted}
                        </div>
                      </div>
                    </div>

                    {data.checkIn?.isLate && (
                      <div className="mt-4 rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800">
                        Not: Giriş saati kurumun belirlediği son giriş saatinden
                        sonra gerçekleşti (Geç Giriş).
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                    <UserCheck className="h-3.5 w-3.5" />
                    Aynı gün içinde yalnızca bir kez giriş kaydı alınabilir.
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
