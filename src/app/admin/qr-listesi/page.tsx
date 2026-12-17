"use client";

import { useEffect, useState, useCallback } from "react";
import QRCode from "qrcode";
import {
  Printer,
  Search,
  LayoutList,
  LayoutGrid,
  Columns2,
  Columns3,
  Globe,
  ExternalLink,
  Loader2,
  Info,
  FileText,
} from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

interface StudentQrItem {
  id: string;
  fullName: string;
  studentNo: string | null;
  roomNo: string | null;
  grade: string | null;
  qrToken: string;
  institutionName: string;
  qrDataUrl: string;
}

type LayoutMode = "list" | "grid2" | "balanced" | "compact3";
type PaperSize = "A4" | "A3";

const LAYOUT_OPTIONS: {
  id: LayoutMode;
  label: string;
  perA4: number;
  qrLabel: string;
  desc: string;
  badge?: string;
}[] = [
  {
    id: "list",
    label: "Geniş Liste (1 Sütun)",
    perA4: 8,
    qrLabel: "~28 mm QR",
    desc: "Büyük QR ve geniş satırlar (~7–8 kişi/A4)",
  },
  {
    id: "grid2",
    label: "Kartlar (2 Sütun)",
    perA4: 16,
    qrLabel: "~24 mm QR",
    desc: "Detaylı 2 sütun kart (~16–18 kişi/A4)",
  },
  {
    id: "balanced",
    label: "Dengeli (2 Sütun)",
    perA4: 24,
    qrLabel: "~20 mm QR",
    desc: "50 kişi = 2 A4 / 1 A3 (~24–25 kişi/A4)",
    badge: "Önerilen",
  },
  {
    id: "compact3",
    label: "Kompakt Tek Sayfa (3 Sütun)",
    perA4: 48,
    qrLabel: "~15 mm QR",
    desc: "Tek A4'te maksimum kişi (~45–48 kişi/A4)",
  },
];

export default function QrListPage() {
  const { selectedInstitutionId, institutions, user } = useAdminContext();

  const [baseUrl, setBaseUrl] = useState("");
  const [search, setSearch] = useState("");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("balanced");
  const [paperSize, setPaperSize] = useState<PaperSize>("A4");
  const [items, setItems] = useState<StudentQrItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initial =
      process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
    setBaseUrl(initial.replace(/\/$/, ""));
  }, []);

  const loadAndRender = useCallback(async () => {
    if (!baseUrl) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("activeOnly", "true");
      if (selectedInstitutionId) qs.set("institutionId", selectedInstitutionId);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/students?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const rawStudents = data.students || [];

      const cleanBase = baseUrl.replace(/\/$/, "");
      const rendered: StudentQrItem[] = await Promise.all(
        rawStudents.map(
          async (s: {
            id: string;
            fullName: string;
            studentNo: string | null;
            roomNo: string | null;
            grade: string | null;
            qrToken: string;
            institutionName: string;
          }) => {
            const url = `${cleanBase}/giris/${s.qrToken}`;
            const qrDataUrl = await QRCode.toDataURL(url, {
              width: 240,
              margin: 1,
              errorCorrectionLevel: "M",
            });
            return { ...s, qrDataUrl };
          }
        )
      );

      setItems(rendered);
    } finally {
      setLoading(false);
    }
  }, [baseUrl, selectedInstitutionId, search]);

  useEffect(() => {
    const t = setTimeout(loadAndRender, 200);
    return () => clearTimeout(t);
  }, [loadAndRender]);

  const headerInstitutionName =
    user.role === "INSTITUTION_ADMIN"
      ? user.institution?.name || "Yurt QR Giriş Listesi"
      : selectedInstitutionId === "all"
        ? "Tüm Kurumlar — Öğrenci QR Giriş Listesi"
        : institutions.find((i) => i.id === selectedInstitutionId)?.name ||
          "Öğrenci QR Giriş Listesi";

  const isLocalhost =
    baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1");

  const activeOption =
    LAYOUT_OPTIONS.find((o) => o.id === layoutMode) ?? LAYOUT_OPTIONS[2];

  const perPageCapacity =
    paperSize === "A3" ? activeOption.perA4 * 2 : activeOption.perA4;
  const estimatedPages = Math.max(1, Math.ceil(items.length / perPageCapacity));

  const pageMargin =
    layoutMode === "compact3"
      ? "7mm"
      : layoutMode === "balanced"
        ? "8mm"
        : "12mm";

  function renderLayoutIcon(id: LayoutMode) {
    if (id === "list") return <LayoutList className="h-4 w-4" />;
    if (id === "grid2") return <LayoutGrid className="h-4 w-4" />;
    if (id === "balanced") return <Columns2 className="h-4 w-4" />;
    return <Columns3 className="h-4 w-4" />;
  }

  return (
    <div className="space-y-5">
      {/* Dynamic @page print sizing based on chosen layout & paper */}
      <style>{`
        @media print {
          @page {
            size: ${paperSize} portrait;
            margin: ${pageMargin};
          }
        }
      `}</style>

      {/* Screen Controls (Hidden when printing) */}
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Yazdırılabilir Öğrenci QR Listesi
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Sayfa düzenini ve kağıt boyutunu seçip tek tıkla yazdırın veya PDF
              olarak kaydedin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setPaperSize("A4")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  paperSize === "A4"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                A4
              </button>
              <button
                type="button"
                onClick={() => setPaperSize("A3")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  paperSize === "A3"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                A3
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Printer className="h-4 w-4" />
              Yazdır / PDF (~{estimatedPages} {paperSize})
            </button>
          </div>
        </div>

        {/* 4 Selectable Layout Presets */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {LAYOUT_OPTIONS.map((opt) => {
            const active = layoutMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLayoutMode(opt.id)}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                      active ? "text-indigo-800" : "text-slate-800"
                    }`}
                  >
                    <span className={active ? "text-indigo-600" : "text-slate-400"}>
                      {renderLayoutIcon(opt.id)}
                    </span>
                    {opt.label}
                  </div>
                  {opt.badge && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {opt.badge}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{opt.desc}</p>
                <span className="mt-2 rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 border border-slate-200/80">
                  {opt.qrLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter & Base URL Controls */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Öğrenci, oda veya sınıf filtrele..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-10 text-sm outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="relative lg:col-span-5">
            <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://yurtqr.kurumunuz.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-10 font-mono text-xs outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end text-xs font-semibold text-slate-500 lg:col-span-2">
            {items.length} öğrenci · ~{estimatedPages} {paperSize}
          </div>
        </div>

        {layoutMode === "compact3" && (
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <strong>Kompakt Tek Sayfa Modu (~45–48 öğrenci / A4):</strong>{" "}
              QR kodlar 15×15 mm boyutunda basılır. Yazıcı ayarlarında{" "}
              <strong>Ölçek: %100 (Varsayılan)</strong> seçmeniz önerilir.
              Komşu QR karışmaması için telefon kamerasını koda biraz daha yakın
              tutmak yeterlidir.
            </div>
          </div>
        )}

        {isLocalhost && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>İpucu:</strong> QR kodlar şu an{" "}
              <code className="font-mono font-semibold">{baseUrl}</code> adresini
              içeriyor. Telefon kameralarından okutmak için yukarıdaki adres
              kutusuna canlı alan adınızı veya aynı Wi-Fi ağındaki bilgisayar IP
              adresinizi yazabilirsiniz.
            </div>
          </div>
        )}
      </div>

      {/* Printable Sheet */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <div
          className={`border-b-2 border-slate-900 text-center ${
            layoutMode === "compact3"
              ? "mb-3 pb-2 print:mb-2 print:pb-1.5"
              : layoutMode === "balanced"
                ? "mb-4 pb-2.5 print:mb-2.5 print:pb-2"
                : "mb-6 pb-4"
          }`}
        >
          <h2
            className={`font-extrabold tracking-tight text-slate-900 uppercase ${
              layoutMode === "compact3"
                ? "text-base print:text-sm"
                : layoutMode === "balanced"
                  ? "text-lg print:text-base"
                  : "text-xl"
            }`}
          >
            {headerInstitutionName}
          </h2>
          <p
            className={`font-medium text-slate-600 ${
              layoutMode === "compact3"
                ? "mt-0.5 text-[11px] print:text-[9px]"
                : "mt-1 text-xs sm:text-sm print:text-[11px]"
            }`}
          >
            Öğrenci Yurda Giriş QR Listesi — İsminizin karşısındaki QR kodu
            telefon kamerasıyla okutup &ldquo;Yurda Giriş Yap&rdquo; butonuna
            basınız.
          </p>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-600" />
            <p className="mt-2 text-sm text-slate-500">
              QR kodlar hazırlanıyor...
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            Listelenecek aktif öğrenci bulunamadı.
          </div>
        ) : layoutMode === "list" ? (
          /* 1. Geniş Liste (1 Sütun · ~8 kişi/A4) */
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-50 text-left text-xs font-bold text-slate-700 uppercase">
                <th className="w-12 px-3 py-3 text-center">#</th>
                <th className="px-4 py-3">Öğrenci Adı Soyadı</th>
                <th className="px-4 py-3">Oda / Sınıf</th>
                <th className="w-40 px-4 py-3 text-center">QR Kod</th>
                <th className="no-print w-28 px-4 py-3 text-right">Test</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr
                  key={item.id}
                  className="print-break-avoid border-b border-slate-200"
                >
                  <td className="px-3 py-3 text-center text-sm font-bold text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-lg font-bold text-slate-900">
                      {item.fullName}
                    </div>
                    {item.studentNo && (
                      <div className="font-mono text-xs text-slate-500">
                        Öğrenci No: {item.studentNo}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-slate-700">
                    {item.roomNo ? `Oda ${item.roomNo}` : "-"}
                    {item.grade ? ` • ${item.grade}` : ""}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.qrDataUrl}
                      alt={`${item.fullName} QR`}
                      className="qr-crisp mx-auto h-28 w-28 rounded-lg border border-slate-200 p-1 print:h-[28mm] print:w-[28mm]"
                    />
                  </td>
                  <td className="no-print px-4 py-3 text-right">
                    <a
                      href={`/giris/${item.qrToken}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Dene
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : layoutMode === "grid2" ? (
          /* 2. Kartlar (2 Sütun · ~16-18 kişi/A4) */
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 print:grid-cols-2 print:gap-2.5">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="print-break-avoid flex items-center justify-between gap-3 rounded-xl border border-slate-300 p-3.5 print:p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-400">
                    #{idx + 1}
                  </div>
                  <div className="mt-0.5 truncate text-base font-extrabold text-slate-900">
                    {item.fullName}
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-600">
                    {item.roomNo ? `Oda ${item.roomNo}` : ""}
                    {item.roomNo && item.grade ? " • " : ""}
                    {item.grade || ""}
                  </div>
                  {item.studentNo && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                      No: {item.studentNo}
                    </div>
                  )}
                  <a
                    href={`/giris/${item.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="no-print mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Giriş Ekranını Test Et
                  </a>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.qrDataUrl}
                  alt={`${item.fullName} QR`}
                  className="qr-crisp h-24 w-24 shrink-0 rounded-lg border border-slate-200 p-1 print:h-[24mm] print:w-[24mm]"
                />
              </div>
            ))}
          </div>
        ) : layoutMode === "balanced" ? (
          /* 3. Dengeli (2 Sütun · ~24-25 kişi/A4 · Önerilen) */
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 print:grid-cols-2 print:gap-x-3 print:gap-y-1.5">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="print-break-avoid flex items-center justify-between gap-2.5 rounded-lg border border-slate-300 px-3 py-1.5 print:rounded print:px-2 print:py-1"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="shrink-0 text-[11px] font-bold text-slate-400">
                      {idx + 1}.
                    </span>
                    <span className="truncate text-sm font-bold text-slate-900 print:text-[11px]">
                      {item.fullName}
                    </span>
                  </div>
                  {(item.roomNo || item.grade) && (
                    <div className="mt-0.5 pl-4 text-[11px] text-slate-500 print:text-[9px]">
                      {item.roomNo ? `Oda ${item.roomNo}` : ""}
                      {item.roomNo && item.grade ? " • " : ""}
                      {item.grade || ""}
                    </div>
                  )}
                  <a
                    href={`/giris/${item.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="no-print mt-1 inline-flex items-center gap-1 pl-4 text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Test Et
                  </a>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.qrDataUrl}
                  alt={`${item.fullName} QR`}
                  className="qr-crisp h-20 w-20 shrink-0 rounded border border-slate-200 p-0.5 print:h-[19mm] print:w-[19mm]"
                />
              </div>
            ))}
          </div>
        ) : (
          /* 4. Kompakt Tek Sayfa (3 Sütun · ~45-48 kişi/A4) */
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-1">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="print-break-avoid flex items-center justify-between gap-1.5 rounded border border-slate-300 px-2 py-1 print:px-1.5 print:py-0.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1">
                    <span className="shrink-0 text-[10px] font-bold text-slate-400 print:text-[8px]">
                      {idx + 1}.
                    </span>
                    <span className="truncate text-xs font-bold text-slate-900 print:text-[9px] print:leading-tight">
                      {item.fullName}
                    </span>
                  </div>
                  {(item.roomNo || item.grade) && (
                    <div className="truncate pl-3.5 text-[10px] text-slate-500 print:text-[7.5px]">
                      {item.roomNo ? `O.${item.roomNo}` : ""}
                      {item.roomNo && item.grade ? " · " : ""}
                      {item.grade || ""}
                    </div>
                  )}
                  <a
                    href={`/giris/${item.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="no-print mt-0.5 inline-flex items-center gap-0.5 pl-3.5 text-[10px] font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink className="h-2.5 w-2.5" />
                    Test
                  </a>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.qrDataUrl}
                  alt={`${item.fullName} QR`}
                  className="qr-crisp h-14 w-14 shrink-0 rounded-sm border border-slate-200 p-0.5 print:h-[14.5mm] print:w-[14.5mm]"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
