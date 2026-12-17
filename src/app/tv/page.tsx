"use client";

import { Suspense, useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Users,
  Sparkles,
  QrCode,
  ArrowLeft,
  Loader2,
} from "lucide-react";

interface TvCheckInItem {
  id: string;
  fullName: string;
  roomNo: string | null;
  grade: string | null;
  checkedInAt: string;
  timeFormatted: string;
  isLate: boolean;
  method: string;
}

interface TvFeedResponse {
  institution: {
    id: string;
    name: string;
    code: string;
    deadlineTime: string;
  };
  institutions: {
    id: string;
    name: string;
    code: string;
  }[];
  dateKey: string;
  dateFormatted: string;
  summary: {
    total: number;
    checkedIn: number;
    missing: number;
  };
  checkIns: TvCheckInItem[];
}

const SPOTLIGHT_DURATION_MS = 7500;

function playWelcomeChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = now + idx * 0.11;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore audio restrictions before user gesture
  }
}

function TvDisplayInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const codeParam = searchParams.get("code") || "";

  const [feed, setFeed] = useState<TvFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [clock, setClock] = useState("");
  const [activeWelcome, setActiveWelcome] = useState<TvCheckInItem | null>(null);
  const [welcomeProgress, setWelcomeProgress] = useState(100);

  const initializedRef = useRef(false);
  const lastDateKeyRef = useRef<string>("");
  const lastInstCodeRef = useRef<string>("");
  const seenIdsRef = useRef<Set<string>>(new Set());
  const queueRef = useRef<TvCheckInItem[]>([]);
  const activeRef = useRef<TvCheckInItem | null>(null);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Intl.DateTimeFormat("tr-TR", {
          timeZone: "Europe/Istanbul",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date())
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const showNextInQueue = useCallback(() => {
    const next = queueRef.current.shift() || null;
    activeRef.current = next;
    setActiveWelcome(next);
    if (next) {
      setWelcomeProgress(100);
      if (soundEnabledRef.current) {
        playWelcomeChime();
      }
    }
  }, []);

  // Progress bar & auto-advance for spotlight welcome card
  useEffect(() => {
    if (!activeWelcome) return;

    const startedAt = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(
        0,
        100 - (elapsed / SPOTLIGHT_DURATION_MS) * 100
      );
      setWelcomeProgress(remaining);
      if (elapsed >= SPOTLIGHT_DURATION_MS) {
        clearInterval(interval);
        showNextInQueue();
      }
    }, 80);

    return () => clearInterval(interval);
  }, [activeWelcome, showNextInQueue]);

  // Poll live check-ins every 1.5 seconds
  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const qs = new URLSearchParams();
        if (codeParam) qs.set("code", codeParam);
        const res = await fetch(`/api/tv/feed?${qs.toString()}`, {
          cache: "no-store",
        });
        if (cancelled) return;
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          setEmptyMessage(
            errJson.error || "Henüz aktif bir kurum tanımlanmamış."
          );
          setFeed(null);
          setLoading(false);
          return;
        }
        const data: TvFeedResponse = await res.json();
        if (cancelled) return;

        setEmptyMessage(null);
        setFeed(data);
        setLoading(false);

        // Reset seen IDs on first load, date rollover, or institution switch
        if (
          !initializedRef.current ||
          lastDateKeyRef.current !== data.dateKey ||
          lastInstCodeRef.current !== data.institution.code
        ) {
          initializedRef.current = true;
          lastDateKeyRef.current = data.dateKey;
          lastInstCodeRef.current = data.institution.code;
          seenIdsRef.current = new Set(data.checkIns.map((c) => c.id));
          queueRef.current = [];
          activeRef.current = null;
          setActiveWelcome(null);
          return;
        }

        // Detect newly arrived check-ins (oldest-first so queue plays in arrival order)
        const newlyArrived = data.checkIns
          .filter((c) => !seenIdsRef.current.has(c.id))
          .reverse();

        if (newlyArrived.length > 0) {
          for (const item of newlyArrived) {
            seenIdsRef.current.add(item.id);
            queueRef.current.push(item);
          }
          if (!activeRef.current) {
            showNextInQueue();
          }
        }
      } catch {
        // Keep retrying silently on transient network glitches
      }
    }

    poll();
    const id = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [codeParam, showNextInQueue]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen errors
    }
  }

  function triggerPreviewLast() {
    const latest = feed?.checkIns[0];
    if (!latest) return;
    queueRef.current = [];
    activeRef.current = latest;
    setActiveWelcome(latest);
    setWelcomeProgress(100);
    if (soundEnabled) playWelcomeChime();
  }

  const ratio =
    feed && feed.summary.total > 0
      ? Math.round((feed.summary.checkedIn / feed.summary.total) * 100)
      : 0;

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white select-none">
      {/* Subtle ambient background glow */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 -bottom-40 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

      {/* Top Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-slate-950/60 px-6 py-4 backdrop-blur-md lg:px-10">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold tracking-tight text-white lg:text-2xl">
                {feed?.institution.name || "Yurt QR Giriş Ekranı"}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                CANLI
              </span>
            </div>
            <p className="text-sm text-slate-400">
              {feed?.dateFormatted || "Canlı Yurda Giriş Karşılama Ekranı"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {feed && feed.institutions.length > 1 && (
            <select
              value={feed.institution.code}
              onChange={(e) =>
                router.replace(`/tv?code=${encodeURIComponent(e.target.value)}`)
              }
              aria-label="Kurum Seç"
              className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 outline-none focus:border-emerald-400"
            >
              {feed.institutions.map((inst) => (
                <option key={inst.id} value={inst.code}>
                  {inst.name}
                </option>
              ))}
            </select>
          )}

          {feed && feed.checkIns.length > 0 && (
            <button
              type="button"
              onClick={triggerPreviewLast}
              className="hidden items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 sm:inline-flex"
              title="Son giriş yapan öğrenciyle karşılama ekranını test et"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Önizle
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="rounded-xl border border-white/15 bg-white/5 p-2.5 text-slate-200 transition hover:bg-white/10"
            title={soundEnabled ? "Karşılama Sesini Kapat" : "Karşılama Sesini Aç"}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            title="Tam Ekran"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            <span className="hidden md:inline">
              {isFullscreen ? "Çık" : "Tam Ekran"}
            </span>
          </button>

          {!isFullscreen && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Panel
            </Link>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex flex-1 flex-col justify-center px-6 py-8 lg:px-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-12 w-12 animate-spin text-emerald-400" />
            <p className="mt-4 text-lg text-slate-400">
              Canlı TV ekranı hazırlanıyor...
            </p>
          </div>
        ) : emptyMessage ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-10 text-center">
            <Building2 className="mx-auto h-14 w-14 text-slate-500" />
            <h2 className="mt-4 text-2xl font-bold text-white">
              {emptyMessage}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Yönetim panelinden bir kurum eklediğinizde canlı karşılama ekranı
              burada otomatik olarak aktifleşecektir.
            </p>
            <Link
              href="/admin/kurumlar"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Kurum Ekle
            </Link>
          </div>
        ) : activeWelcome ? (
          /* SPOTLIGHT WELCOME SCREEN WHEN STUDENT CHECKS IN */
          <div className="mx-auto w-full max-w-4xl">
            <div className="relative overflow-hidden rounded-[2rem] border-2 border-emerald-400/40 bg-gradient-to-b from-emerald-950/90 via-slate-900/95 to-slate-950/95 p-10 text-center shadow-2xl shadow-emerald-500/20 lg:p-16">
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/40 lg:h-28 lg:w-28">
                <CheckCircle2 className="h-14 w-14 lg:h-16 lg:w-16" />
              </div>

              <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-5 py-1.5 text-sm font-bold tracking-widest text-emerald-300 uppercase lg:text-base">
                Hoş Geldiniz • Yurda Giriş Yaptı
              </div>

              <h2 className="mt-6 text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
                {activeWelcome.fullName}
              </h2>

              {(activeWelcome.roomNo || activeWelcome.grade) && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {activeWelcome.roomNo && (
                    <span className="rounded-full border border-white/15 bg-white/10 px-5 py-1.5 text-lg font-semibold text-slate-200">
                      Oda {activeWelcome.roomNo}
                    </span>
                  )}
                  {activeWelcome.grade && (
                    <span className="rounded-full border border-white/15 bg-white/10 px-5 py-1.5 text-lg font-semibold text-slate-200">
                      {activeWelcome.grade}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-9 inline-flex items-center gap-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-8 py-5">
                <Clock className="h-9 w-9 text-emerald-400" />
                <div className="text-left">
                  <div className="text-xs font-bold tracking-widest text-emerald-300/80 uppercase">
                    Giriş Saati
                  </div>
                  <div className="font-mono text-4xl font-black text-white lg:text-5xl">
                    {activeWelcome.timeFormatted}
                  </div>
                </div>
              </div>

              {activeWelcome.isLate && (
                <div className="mt-5">
                  <span className="inline-flex rounded-full bg-amber-500/20 px-4 py-1 text-sm font-bold text-amber-300">
                    Geç Giriş Kaydedildi
                  </span>
                </div>
              )}

              {/* Bottom countdown bar */}
              <div className="absolute right-0 bottom-0 left-0 h-2 bg-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${welcomeProgress}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          /* AMBIENT TV LOBBY DASHBOARD BETWEEN CHECK-INS */
          <div className="mx-auto grid w-full max-w-7xl gap-8 lg:grid-cols-12">
            {/* Left: Big Clock & Occupancy */}
            <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-white/[0.04] p-8 backdrop-blur-md lg:col-span-5 lg:p-10">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-4 py-1.5 text-xs font-bold tracking-wider text-indigo-300 uppercase">
                  <QrCode className="h-4 w-4" />
                  QR Giriş Sistemi Aktif
                </div>

                <div className="mt-6 font-mono text-6xl font-black tracking-tight text-white xl:text-7xl">
                  {clock}
                </div>
                <div className="mt-2 text-lg font-medium text-slate-300">
                  {feed?.dateFormatted}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6">
                <div className="flex items-center justify-between text-sm font-semibold text-slate-400">
                  <span className="inline-flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-400" />
                    Bugünkü Yurt Girişi
                  </span>
                  <span className="text-emerald-400">%{ratio}</span>
                </div>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-5xl font-black text-emerald-400">
                    {feed?.summary.checkedIn ?? 0}
                  </span>
                  <span className="text-2xl font-bold text-slate-500">
                    / {feed?.summary.total ?? 0} öğrenci
                  </span>
                </div>

                <div className="mt-4 h-3.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700"
                    style={{ width: `${ratio}%` }}
                  />
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-400">
                Okuldan döndüğünüzde panodaki QR kodunuzu telefon kameranızla
                okutup <strong className="text-white">Yurda Giriş Yap</strong>{" "}
                butonuna basınız. Girişiniz bu ekranda anlık olarak
                görünecektir.
              </p>
            </div>

            {/* Right: Recent Arrivals Board */}
            <div className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-8 backdrop-blur-md lg:col-span-7">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-white lg:text-2xl">
                  Son Yurda Giriş Yapanlar
                </h2>
                <span className="text-xs font-semibold text-slate-400">
                  Anlık Güncelleniyor
                </span>
              </div>

              {!feed || feed.checkIns.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                  <QrCode className="h-14 w-14 text-slate-600" />
                  <p className="mt-4 text-lg font-semibold text-slate-300">
                    Bugün henüz giriş yapan öğrenci yok
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    İlk öğrenci QR okuttuğunda karşılama ekranı otomatik olarak
                    burada belirecektir.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {feed.checkIns.slice(0, 7).map((ci, index) => (
                    <div
                      key={ci.id}
                      className={`flex items-center justify-between rounded-2xl border px-5 py-4 transition ${
                        index === 0
                          ? "border-emerald-400/35 bg-emerald-500/10"
                          : "border-white/10 bg-slate-950/50"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-full ${
                            index === 0
                              ? "bg-emerald-500 text-white"
                              : "bg-white/10 text-emerald-400"
                          }`}
                        >
                          <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <div>
                          <div className="text-xl font-extrabold text-white">
                            {ci.fullName}
                          </div>
                          {(ci.roomNo || ci.grade) && (
                            <div className="text-xs font-medium text-slate-400">
                              {ci.roomNo ? `Oda ${ci.roomNo}` : ""}
                              {ci.roomNo && ci.grade ? " • " : ""}
                              {ci.grade || ""}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {ci.isLate && (
                          <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
                            Geç
                          </span>
                        )}
                        <div className="rounded-xl bg-white/10 px-4 py-2 font-mono text-xl font-black text-emerald-300">
                          {ci.timeFormatted}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function TvDisplayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
        </div>
      }
    >
      <TvDisplayInner />
    </Suspense>
  );
}
