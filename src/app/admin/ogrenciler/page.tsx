"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import QRCode from "qrcode";
import {
  Plus,
  Upload,
  Search,
  QrCode,
  Pencil,
  Trash2,
  Download,
  ExternalLink,
  RefreshCw,
  X,
  FileSpreadsheet,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

interface StudentRow {
  id: string;
  fullName: string;
  schoolName: string | null;
  studentNo: string | null;
  roomNo: string | null;
  grade: string | null;
  phone: string | null;
  qrToken: string;
  active: boolean;
  institutionId: string;
  institutionName: string;
  todayCheckIn: {
    id: string;
    timeFormatted: string;
    isLate: boolean;
  } | null;
}

export default function StudentsPage() {
  const { user, institutions, selectedInstitutionId } = useAdminContext();

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [formFullName, setFormFullName] = useState("");
  const [formSchoolName, setFormSchoolName] = useState("");
  const [formStudentNo, setFormStudentNo] = useState("");
  const [formRoomNo, setFormRoomNo] = useState("");
  const [formGrade, setFormGrade] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formInstitutionId, setFormInstitutionId] = useState("");
  const [savingForm, setSavingForm] = useState(false);

  // Bulk Upload Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importInstitutionId, setImportInstitutionId] = useState("");
  const [importing, setImporting] = useState(false);

  // QR Preview Modal
  const [qrStudent, setQrStudent] = useState<StudentRow | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrLink, setQrLink] = useState<string>("");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (selectedInstitutionId) qs.set("institutionId", selectedInstitutionId);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/students?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setStudents(data.students || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedInstitutionId, search]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 150);
    return () => clearTimeout(t);
  }, [loadStudents]);

  function openAddModal() {
    setEditingStudent(null);
    setFormFullName("");
    setFormSchoolName("");
    setFormStudentNo("");
    setFormRoomNo("");
    setFormGrade("");
    setFormPhone("");
    setFormInstitutionId(
      selectedInstitutionId && selectedInstitutionId !== "all"
        ? selectedInstitutionId
        : institutions[0]?.id || ""
    );
    setFormOpen(true);
  }

  function openEditModal(s: StudentRow) {
    setEditingStudent(s);
    setFormFullName(s.fullName);
    setFormSchoolName(s.schoolName || "");
    setFormStudentNo(s.studentNo || "");
    setFormRoomNo(s.roomNo || "");
    setFormGrade(s.grade || "");
    setFormPhone(s.phone || "");
    setFormInstitutionId(s.institutionId);
    setFormOpen(true);
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault();
    setSavingForm(true);
    setMessage(null);

    try {
      const url = editingStudent
        ? `/api/students/${editingStudent.id}`
        : "/api/students";
      const method = editingStudent ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formFullName,
          schoolName: formSchoolName || null,
          studentNo: formStudentNo || null,
          roomNo: formRoomNo || null,
          grade: formGrade || null,
          phone: formPhone || null,
          institutionId: formInstitutionId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "İşlem başarısız." });
      } else {
        setFormOpen(false);
        setMessage({
          type: "success",
          text: editingStudent
            ? "Öğrenci bilgileri güncellendi."
            : "Yeni öğrenci eklendi ve QR kodu oluşturuldu.",
        });
        await loadStudents();
      }
    } catch {
      setMessage({ type: "error", text: "Sunucu hatası oluştu." });
    } finally {
      setSavingForm(false);
    }
  }

  async function handleDeleteStudent(s: StudentRow) {
    if (
      !window.confirm(
        `"${s.fullName}" adlı öğrenciyi ve geçmiş giriş kayıtlarını silmek istediğinize emin misiniz?`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/students/${s.id}`, { method: "DELETE" });
    if (res.ok) {
      setMessage({ type: "success", text: `${s.fullName} silindi.` });
      await loadStudents();
    } else {
      const data = await res.json();
      setMessage({ type: "error", text: data.error || "Silinemedi." });
    }
  }

  async function handleToggleActive(s: StudentRow) {
    const res = await fetch(`/api/students/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !s.active }),
    });
    if (res.ok) {
      await loadStudents();
    }
  }

  async function openQrModal(s: StudentRow) {
    const origin =
      process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
    const link = `${origin.replace(/\/$/, "")}/giris/${s.qrToken}`;
    const dataUrl = await QRCode.toDataURL(link, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: "M",
    });
    setQrStudent(s);
    setQrLink(link);
    setQrDataUrl(dataUrl);
  }

  async function handleRegenerateQr() {
    if (!qrStudent) return;
    if (
      !window.confirm(
        "Yeni QR kod üretildiğinde eski basılı QR kod geçersiz olacaktır. Devam edilsin mi?"
      )
    ) {
      return;
    }

    const res = await fetch(`/api/students/${qrStudent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerateQr: true }),
    });
    if (res.ok) {
      const data = await res.json();
      const updated: StudentRow = {
        ...qrStudent,
        qrToken: data.student.qrToken,
      };
      await openQrModal(updated);
      await loadStudents();
    }
  }

  function openImportModal() {
    setImportFile(null);
    setImportInstitutionId(
      selectedInstitutionId && selectedInstitutionId !== "all"
        ? selectedInstitutionId
        : institutions[0]?.id || ""
    );
    setImportOpen(true);
  }

  async function handleBulkImport(e: FormEvent) {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setMessage(null);

    try {
      const fd = new FormData();
      fd.append("file", importFile);
      if (importInstitutionId) {
        fd.append("institutionId", importInstitutionId);
      }
      const res = await fetch("/api/students/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error || "Toplu yükleme başarısız oldu.",
        });
      } else {
        setImportOpen(false);
        setMessage({ type: "success", text: data.message });
        await loadStudents();
      }
    } catch {
      setMessage({ type: "error", text: "Dosya yüklenirken hata oluştu." });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Öğrenci Yönetimi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Öğrencileri tek tek veya Excel/CSV dosyasıyla toplu olarak sisteme
            ekleyin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            <Upload className="h-4 w-4" />
            Excel / CSV Toplu Yükle
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Yeni Öğrenci Ekle
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ad soyad, okul, öğrenci no, oda veya sınıf ara..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
        <div className="text-sm font-medium text-slate-500">
          Toplam <strong className="text-slate-900">{students.length}</strong>{" "}
          öğrenci
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5">Ad Soyad</th>
                <th className="px-4 py-3.5">Gittiği Okul</th>
                <th className="px-4 py-3.5">Öğrenci No</th>
                <th className="px-4 py-3.5">Oda / Sınıf</th>
                {user.role === "SUPER_ADMIN" && (
                  <th className="px-4 py-3.5">Kurum</th>
                )}
                <th className="px-4 py-3.5">Bugünkü Durum</th>
                <th className="px-4 py-3.5">Durum</th>
                <th className="px-5 py-3.5 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={user.role === "SUPER_ADMIN" ? 8 : 7}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-600" />
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td
                    colSpan={user.role === "SUPER_ADMIN" ? 8 : 7}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    Kayıtlı öğrenci bulunamadı. Yeni öğrenci ekleyebilir veya
                    Excel dosyasıyla toplu yükleme yapabilirsiniz.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr
                    key={s.id}
                    className={`transition hover:bg-slate-50/80 ${
                      !s.active ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {s.fullName}
                      </div>
                      {s.phone && (
                        <div className="text-xs text-slate-400">{s.phone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-700">
                      {s.schoolName || "-"}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {s.studentNo || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {s.roomNo ? `Oda ${s.roomNo}` : "-"}
                      {s.grade ? ` / ${s.grade}` : ""}
                    </td>
                    {user.role === "SUPER_ADMIN" && (
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {s.institutionName}
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      {s.todayCheckIn ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {s.todayCheckIn.timeFormatted}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
                          Henüz gelmedi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(s)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          s.active
                            ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                            : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                        }`}
                      >
                        {s.active ? "Aktif" : "Pasif"}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openQrModal(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          title="QR Kodu Görüntüle"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Düzenle"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(s)}
                          className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingStudent ? "Öğrenci Düzenle" : "Yeni Öğrenci Ekle"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              {user.role === "SUPER_ADMIN" && !editingStudent && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kurum *
                  </label>
                  <select
                    required
                    value={formInstitutionId}
                    onChange={(e) => setFormInstitutionId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Kurum seçin...</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ad Soyad *
                </label>
                <input
                  type="text"
                  required
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="Örn: Ahmet Yılmaz"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Gittiği Okul
                </label>
                <input
                  type="text"
                  value={formSchoolName}
                  onChange={(e) => setFormSchoolName(e.target.value)}
                  placeholder="Örn: Atatürk Anadolu Lisesi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Öğrenci No
                  </label>
                  <input
                    type="text"
                    value={formStudentNo}
                    onChange={(e) => setFormStudentNo(e.target.value)}
                    placeholder="2026001"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Oda No
                  </label>
                  <input
                    type="text"
                    value={formRoomNo}
                    onChange={(e) => setFormRoomNo(e.target.value)}
                    placeholder="101"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sınıf / Bölüm
                  </label>
                  <input
                    type="text"
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    placeholder="10-A"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Telefon
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="0532 000 00 00"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingForm && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingStudent ? "Güncelle" : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Excel/CSV Upload Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  Excel / CSV ile Toplu Öğrenci Yükle
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs leading-relaxed text-indigo-900">
              <p className="font-semibold">Beklenen sütunlar:</p>
              <p className="mt-1">
                <strong>Ad Soyad</strong> (zorunlu), Gittiği Okul, Öğrenci No, Oda No, Sınıf /
                Bölüm, Telefon. Yüklenen her öğrenci için otomatik benzersiz QR
                kod üretilir.
              </p>
              <a
                href="/api/students/template"
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
              >
                <Download className="h-3.5 w-3.5" />
                Örnek Excel Şablonunu İndir (.xlsx)
              </a>
            </div>

            <form onSubmit={handleBulkImport} className="space-y-4">
              {user.role === "SUPER_ADMIN" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kurum *
                  </label>
                  <select
                    required
                    value={importInstitutionId}
                    onChange={(e) => setImportInstitutionId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Kurum seçin...</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Excel (.xlsx, .xls) veya CSV Dosyası Seçin *
                </label>
                <input
                  type="file"
                  required
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={importing || !importFile}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Öğrencileri Yükle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single QR Preview Modal */}
      {qrStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase">
                Öğrenci QR Kodu
              </span>
              <button
                type="button"
                onClick={() => setQrStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h3 className="text-xl font-bold text-slate-900">
              {qrStudent.fullName}
            </h3>
            <p className="text-xs text-slate-500">
              {qrStudent.institutionName}
              {qrStudent.roomNo ? ` • Oda ${qrStudent.roomNo}` : ""}
            </p>

            {qrDataUrl && (
              <div className="my-5 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`${qrStudent.fullName} QR`}
                  className="h-56 w-56 rounded-2xl border border-slate-200 p-2"
                />
              </div>
            )}

            <div className="mb-4 rounded-xl bg-slate-50 px-3 py-2 font-mono text-[11px] break-all text-slate-600">
              {qrLink}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={qrDataUrl}
                download={`QR-${qrStudent.fullName.replace(/\s+/g, "_")}.png`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                PNG İndir
              </a>
              <a
                href={`/giris/${qrStudent.qrToken}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <ExternalLink className="h-4 w-4" />
                Giriş Ekranını Aç
              </a>
            </div>

            <button
              type="button"
              onClick={handleRegenerateQr}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              QR Kodu Yenile (Eskisi Geçersiz Olur)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
