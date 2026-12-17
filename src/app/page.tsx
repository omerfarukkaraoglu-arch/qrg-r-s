import Link from "next/link";
import {
  QrCode,
  ShieldCheck,
  Clock,
  FileSpreadsheet,
  Printer,
  ScanLine,
  Tv,
  ArrowRight,
  Building2,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50/40">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                Yurt QR Giriş
              </div>
              <div className="text-xs text-slate-500">
                Öğrenci Yoklama & Takip Sistemi
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/tv"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Tv className="h-4 w-4 text-emerald-600" />
              <span className="hidden sm:inline">Canlı TV Ekranı</span>
            </Link>
            <Link
              href="/kiosk"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ScanLine className="h-4 w-4 text-indigo-600" />
              <span className="hidden sm:inline">Kiosk Okuyucu</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Yönetim Paneli
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
            <Building2 className="h-3.5 w-3.5" />
            Çoklu Kurum Destekli QR Yoklama Sistemi
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Öğrencilerin Yurda Giriş Saatlerini{" "}
            <span className="text-indigo-600">QR Kod</span> ile Anında Kaydedin
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            Her öğrenciye özel QR kod oluşturun, isim-QR listesini A4 olarak
            yazdırıp yurt girişine asın veya tablet kiosk üzerinden okutun.
            Öğrenci QR kodunu okutup tek dokunuşla giriş yaptığında tarih ve saat
            anında sisteme kaydedilir.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 sm:w-auto"
            >
              Yönetim Paneline Giriş Yap
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/kiosk"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 transition hover:bg-slate-50 sm:w-auto"
            >
              <ScanLine className="h-5 w-5 text-emerald-600" />
              Kiosk QR Okuyucuyu Aç
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              1. Öğrencileri Yükleyin
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Sistem veya kurum yöneticisi olarak öğrencileri tek tek ya da
              Excel/CSV dosyasıyla toplu şekilde sisteme ekleyin. Her öğrenci
              için benzersiz QR kod otomatik üretilir.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Printer className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              2. QR Listesini Yazdırın veya Okutun
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Öğrenci adları ve karşılarında QR kodlarının bulunduğu A4 listeyi
              tek tıkla yazdırın. Öğrenciler kendi telefonlarıyla veya girişteki
              kiosk kamerasıyla QR kodlarını okutabilir.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              3. Anlık Giriş Kaydı ve Rapor
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Öğrenci ekranda adını görür, &ldquo;Yurda Giriş Yap&rdquo;
              butonuna basar ve saat kaydedilir. Aynı gün mükerrer giriş
              engellenir; gelen, gelmeyen ve geç kalanlar Excel&apos;e aktarılır.
            </p>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-slate-200 bg-slate-900 p-6 text-slate-100 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
              <div>
                <h2 className="text-base font-bold text-white">
                  Sistem Admini ve Kurum Admini Yetkilendirmesi
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Sistem Admini birden fazla yurdu/kurumu tanımlayıp yöneticiler
                  atayabilir. Her Kurum Admini yalnızca kendi yurdunun
                  öğrencilerini ve günlük yoklama kayıtlarını görür.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              Giriş Sayfasına Git
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
