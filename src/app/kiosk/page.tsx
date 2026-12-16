"use client";

import { useEffect, useRef, useState, FormEvent, useCallback } from "react";
import Link from "next/link";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  DoorOpen,
  QrCode,
  AlertCircle,
  Loader2,
  ArrowLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  Keyboard,
  Building2,
} from "lucide-react";
import { extractTokenFromScannedValue } from "@/lib/qr";

interface KioskStudentData {
  token: string;
  student: {
    id: string;
    fullName: string;
    studentNo: string | null;
    roomNo: string | null;
    grade: string | null;
    institutionName: string;
  };
  dateFormatted: string;
  checkedIn: boolean;
  alreadyCheckedIn?: boolean;
  checkIn: {
    id: string;
    timeFormatted: string;
    isLate: boolean;
  } | null;
}

function playBeep(success: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = success ? "sine" : "sawtooth";
    osc.frequency.value = success ? 880 : 280;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  } catch {
    // Ignore audio errors
  }
}

export default function KioskPage() {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoCheckIn, setAutoCheckIn] = useState(false);

  const [manualInput, setManualInput] = useState("");
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scannedData, setScannedData] = useState<KioskStudentData | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [clock, setClock] = useState("");
  const [todayLabel, setTodayLabel] = useState("");

  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const lockRef = useRef(false);
  const lastTokenRef = useRef<{ token: string; at: number }>({
    token: "",
    at: 0,
  });
  const manualInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(
        new Intl.DateTimeFormat("tr-TR", {
          timeZone: "Europe/Istanbul",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(now)
      );
      setTodayLabel(
        new Intl.DateTimeFormat("tr-TR", {
          timeZone: "Europe/Istanbul",
          day: "numeric",
          month: "long",
          year: "numeric",
          weekday: "long",
        }).format(now)
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const resetForNext = useCallback(() => {
    setScannedData(null);
    setLookupError(null);
    setCountdown(null);
    lockRef.current = false;
    setTimeout(() => manualInputRef.current?.focus(), 100);
  }, []);

  // Countdown auto-reset after check-in completes
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      resetForNext();
      return;
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown, resetForNext]);

  const performCheckIn = useCallback(
    async (token: string) => {
      setSubmitting(true);
      setLookupError(null);
      try {
        const res = await fetch(`/api/checkin/${encodeURIComponent(token)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method: "QR_KIOSK" }),
        });
        const json = await res.json();
        if (!res.ok) {
          setLookupError(json.error || "Giriş kaydedilemedi.");
          if (soundEnabled) playBeep(false);
          lockRef.current = false;
          return;
        }
        setScannedData({
          token,
          student: json.student,
          dateFormatted: json.dateFormatted,
          checkedIn: true,
          alreadyCheckedIn: json.alreadyCheckedIn,
          checkIn: json.checkIn,
        });
        if (soundEnabled) playBeep(true);
        setCountdown(4);
      } catch {
        setLookupError("Sunucuya bağlanılamadı.");
        if (soundEnabled) playBeep(false);
        lockRef.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [soundEnabled]
  );

  const handleScannedRaw = useCallback(
    async (rawText: string) => {
      const token = extractTokenFromScannedValue(rawText);
      if (!token) return;

      const now = Date.now();
      if (
        lockRef.current ||
        (lastTokenRef.current.token === token &&
          now - lastTokenRef.current.at < 2500)
      ) {
        return;
      }

      lockRef.current = true;
      lastTokenRef.current = { token, at: now };
      setLookupError(null);
      setLoadingLookup(true);

      try {
        if (autoCheckIn) {
          setLoadingLookup(false);
          await performCheckIn(token);
          return;
        }

        const res = await fetch(`/api/checkin/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          setLookupError(json.error || "Geçersiz QR kod okutuldu.");
          if (soundEnabled) playBeep(false);
          setTimeout(() => {
            lockRef.current = false;
          }, 1500);
          return;
        }

        setScannedData({
          token,
          student: json.student,
          dateFormatted: json.dateFormatted,
          checkedIn: Boolean(json.checkedIn),
          alreadyCheckedIn: Boolean(json.checkedIn),
          checkIn: json.checkIn,
        });

        if (json.checkedIn) {
          if (soundEnabled) playBeep(true);
          setCountdown(4);
        }
      } catch {
        setLookupError("QR doğrulaması sırasında bağlantı hatası oluştu.");
        lockRef.current = false;
      } finally {
        setLoadingLookup(false);
      }
    },
    [autoCheckIn, performCheckIn, soundEnabled]
  );

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user" = facingMode) => {
      setCameraError(null);
      await stopCamera();

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const qr = new Html5Qrcode("kiosk-qr-reader");
        scannerRef.current = qr;
        await qr.start(
          { facingMode: mode },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            handleScannedRaw(decodedText);
          },
          () => {
            // Per-frame decode misses are normal
          }
        );
        setCameraActive(true);
      } catch (err) {
        console.error("Camera error:", err);
        setCameraError(
          "Kamera başlatılamadı. Tarayıcı kamera iznini onayladığınızdan ve cihazda kamera bulunduğundan emin olun."
        );
        setCameraActive(false);
      }
    },
    [facingMode, handleScannedRaw, stopCamera]
  );

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
      }
    };
  }, []);

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const val = manualInput;
    setManualInput("");
    handleScannedRaw(val);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Panel
            </Link>
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-400" />
              <span className="text-base font-bold">Yurt Giriş Kiosk</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="font-mono text-lg font-bold text-emerald-400">
                {clock}
              </div>
              <div className="text-xs text-slate-400">{todayLabel}</div>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700"
              title={soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" />
              )}
            </button>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={autoCheckIn}
                onChange={(e) => setAutoCheckIn(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-emerald-500"
              />
              Otomatik Giriş
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left: Scanner Controls & Camera */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-200">
                Kamera QR Okuyucu
              </h2>
              <div className="flex items-center gap-2">
                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        facingMode === "environment" ? "user" : "environment";
                      setFacingMode(next);
                      startCamera(next);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                  >
                    Kamera Değiştir
                  </button>
                )}
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Kamerayı Başlat
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-600"
                  >
                    <CameraOff className="h-3.5 w-3.5" />
                    Durdur
                  </button>
                )}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              <div id="kiosk-qr-reader" className="min-h-[280px] w-full" />
              {!cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                  <Camera className="h-10 w-10 text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-400">
                    QR kod okutmak için &ldquo;Kamerayı Başlat&rdquo; butonuna
                    tıklayın veya aşağıdan USB barkod/QR okuyucu kullanın.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {cameraError}
              </div>
            )}
          </div>

          {/* USB QR Scanner / Manual Code Input */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-300">
              <Keyboard className="h-4 w-4 text-indigo-400" />
              USB QR Okuyucu / Manuel Kod Girişi
            </div>
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                ref={manualInputRef}
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="QR bağlantısını veya kodunu okutun / yapıştırın..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                Sorgula
              </button>
            </form>
          </div>
        </div>

        {/* Right: Student Confirmation / Result Display */}
        <div className="lg:col-span-7">
          <div className="flex min-h-[460px] flex-col items-center justify-center rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
            {loadingLookup ? (
              <div>
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-indigo-400" />
                <p className="mt-4 text-lg font-semibold text-slate-300">
                  Öğrenci doğrulanıyor...
                </p>
              </div>
            ) : lookupError ? (
              <div className="max-w-md">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                  <AlertCircle className="h-11 w-11" />
                </div>
                <h2 className="mt-5 text-2xl font-bold text-red-300">
                  Okuma Başarısız
                </h2>
                <p className="mt-2 text-base text-slate-400">{lookupError}</p>
                <button
                  type="button"
                  onClick={resetForNext}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Tekrar Dene
                </button>
              </div>
            ) : !scannedData ? (
              <div className="max-w-md">
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-slate-700 bg-slate-800/70 text-emerald-400">
                  <QrCode className="h-12 w-12" />
                </div>
                <h1 className="mt-6 text-2xl font-extrabold text-white sm:text-3xl">
                  QR Kodunuzu Okutun
                </h1>
                <p className="mt-3 text-base text-slate-400">
                  QR kodunuzu okuttuğunuzda ekranda adınız belirecek ve{" "}
                  <strong className="text-emerald-400">Yurda Giriş Yap</strong>{" "}
                  butonu aktif olacaktır.
                </p>
                <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-5 py-3 font-mono text-2xl font-bold text-emerald-400">
                  <Clock className="h-6 w-6" />
                  {clock}
                </div>
              </div>
            ) : !scannedData.checkedIn ? (
              <div className="w-full max-w-lg">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3.5 py-1 text-xs font-semibold text-indigo-300">
                  <Building2 className="h-3.5 w-3.5" />
                  {scannedData.student.institutionName}
                </div>

                <p className="mt-6 text-xs font-semibold tracking-widest text-slate-400 uppercase">
                  Öğrenci
                </p>
                <h1 className="mt-1 text-4xl font-extrabold text-white sm:text-5xl">
                  {scannedData.student.fullName}
                </h1>

                {(scannedData.student.roomNo ||
                  scannedData.student.grade ||
                  scannedData.student.studentNo) && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {scannedData.student.roomNo && (
                      <span className="rounded-full bg-slate-800 px-3.5 py-1 text-sm font-medium text-slate-300">
                        Oda: {scannedData.student.roomNo}
                      </span>
                    )}
                    {scannedData.student.grade && (
                      <span className="rounded-full bg-slate-800 px-3.5 py-1 text-sm font-medium text-slate-300">
                        Sınıf: {scannedData.student.grade}
                      </span>
                    )}
                    {scannedData.student.studentNo && (
                      <span className="rounded-full bg-slate-800 px-3.5 py-1 text-sm font-medium text-slate-300">
                        No: {scannedData.student.studentNo}
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => performCheckIn(scannedData.token)}
                  disabled={submitting}
                  className="mt-8 flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-8 py-6 text-2xl font-extrabold text-white shadow-xl shadow-emerald-600/30 transition hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-7 w-7 animate-spin" />
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <DoorOpen className="h-8 w-8" />
                      Yurda Giriş Yap
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={resetForNext}
                  className="mt-4 text-sm font-medium text-slate-400 hover:text-slate-200"
                >
                  İptal Et / Farklı Öğrenci
                </button>
              </div>
            ) : (
              <div className="w-full max-w-lg">
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
                  <CheckCircle2 className="h-14 w-14" />
                </div>

                <div className="mt-6 text-3xl font-extrabold text-emerald-400 sm:text-4xl">
                  Yurda Giriş Yaptı
                </div>

                <h2 className="mt-3 text-2xl font-bold text-white">
                  {scannedData.student.fullName}
                </h2>

                {scannedData.alreadyCheckedIn && (
                  <p className="mt-1.5 text-sm text-amber-300">
                    Bugün için giriş kaydı daha önce alınmış.
                  </p>
                )}

                <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-4">
                  <Clock className="h-6 w-6 text-emerald-400" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-emerald-300/80 uppercase">
                      Giriş Saati
                    </div>
                    <div className="font-mono text-3xl font-extrabold text-white">
                      {scannedData.checkIn?.timeFormatted}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetForNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Sonraki Öğrenci
                    {countdown !== null ? ` (${countdown} sn)` : ""}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
