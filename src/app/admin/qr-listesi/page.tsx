"use client";

import { useEffect, useState, useCallback } from "react";
import QRCode from "qrcode";
import {
  Printer,
  Search,
  LayoutList,
  LayoutGrid,
  Globe,
  ExternalLink,
  Loader2,
  Info,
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

export default function QrListPage() {
  const { selectedInstitutionId, institutions, user } = useAdminContext();

  const [baseUrl, setBaseUrl] = useState("");
  const [search, setSearch] = useState("");
  const [layoutMode, setLayoutMode] = useState<"list" | "grid">("list");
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
              width: 220,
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

  return (
    <div className="space-y-6">
      {/* Screen Controls (Hidden when printing) */}
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Yazdırılabilir Öğrenci QR Listesi (A4)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Öğrencilerin isimleri ve karşılarında kişisel QR kodlarının yer
              aldığı yazdırılabilir liste.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            Yazdır / PDF Kaydet
          </button>
        </div>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-12">
          <div className="relative lg:col-span-4">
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

          <div className="flex items-center justify-end gap-2 lg:col-span-3">
            <button
              type="button"
              onClick={() => setLayoutMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                layoutMode === "list"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <LayoutList className="h-4 w-4" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                layoutMode === "grid"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              2 Sütun
            </button>
          </div>
        </div>

        {isLocalhost && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>İpucu:</strong> Şu an QR kodlar{" "}
              <code className="font-mono font-semibold">{baseUrl}</code> adresini
              içeriyor. Öğrencilerin kendi telefon kameralarından okutabilmesi
              için yazdırmadan önce yukarıdaki kutuya canlı alan adınızı (veya
              aynı Wi-Fi ağındaysanız bilgisayarınızın yerel IP adresini, örn.{" "}
              <code className="font-mono">http://192.168.1.50:3000</code>)
              yazabilirsiniz.
            </div>
          </div>
        )}
      </div>

      {/* Printable Sheet */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <div className="mb-6 border-b-2 border-slate-900 pb-4 text-center">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 uppercase">
            {headerInstitutionName}
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-600">
            Öğrenci Yurda Giriş QR Kod Listesi — Okuldan döndüğünüzde isminizin
            karşısındaki QR kodu okutup &ldquo;Yurda Giriş Yap&rdquo; butonuna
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
                      className="mx-auto h-28 w-28 rounded-lg border border-slate-200 p-1"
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
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="print-break-avoid flex items-center justify-between gap-4 rounded-xl border border-slate-300 p-3.5"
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
                  className="h-24 w-24 shrink-0 rounded-lg border border-slate-200 p-1"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
