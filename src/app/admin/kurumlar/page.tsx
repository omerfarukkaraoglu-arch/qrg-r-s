"use client";

import { useEffect, useState, useCallback, FormEvent } from "react";
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Users,
  Clock,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

interface InstitutionRow {
  id: string;
  name: string;
  code: string;
  address: string | null;
  deadlineTime: string;
  active: boolean;
  todayCheckIns: number;
  _count: {
    students: number;
    users: number;
  };
}

export default function InstitutionsPage() {
  const { user, refreshAuth } = useAdminContext();
  const [institutions, setInstitutions] = useState<InstitutionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InstitutionRow | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [deadlineTime, setDeadlineTime] = useState("18:00");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadInstitutions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/institutions", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInstitutions(data.institutions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInstitutions();
  }, [loadInstitutions]);

  if (user.role !== "SUPER_ADMIN") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-medium text-red-700">
        Bu sayfaya yalnızca Sistem Admini erişebilir.
      </div>
    );
  }

  function openNew() {
    setEditing(null);
    setName("");
    setCode("");
    setAddress("");
    setDeadlineTime("18:00");
    setActive(true);
    setModalOpen(true);
  }

  function openEdit(inst: InstitutionRow) {
    setEditing(inst);
    setName(inst.name);
    setCode(inst.code);
    setAddress(inst.address || "");
    setDeadlineTime(inst.deadlineTime);
    setActive(inst.active);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const url = editing
        ? `/api/institutions/${editing.id}`
        : "/api/institutions";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          code: editing ? undefined : code || undefined,
          address: address || null,
          deadlineTime,
          active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "İşlem başarısız." });
      } else {
        setModalOpen(false);
        setMessage({
          type: "success",
          text: editing ? "Kurum güncellendi." : "Yeni kurum oluşturuldu.",
        });
        await loadInstitutions();
        await refreshAuth();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(inst: InstitutionRow) {
    if (
      !window.confirm(
        `"${inst.name}" kurumunu ve bağlı tüm öğrenci/yoklama kayıtlarını silmek istediğinize emin misiniz?`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/institutions/${inst.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessage({ type: "success", text: `${inst.name} silindi.` });
      await loadInstitutions();
      await refreshAuth();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kurum Yönetimi</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sisteme bağlı yurt ve kurumları oluşturun, son giriş saatlerini
            yapılandırın.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Yeni Kurum Ekle
        </button>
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
          <button type="button" onClick={() => setMessage(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {institutions.map((inst) => (
            <div
              key={inst.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">{inst.name}</h2>
                      <div className="font-mono text-xs text-slate-400">
                        {inst.code}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      inst.active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {inst.active ? "Aktif" : "Pasif"}
                  </span>
                </div>

                {inst.address && (
                  <p className="mt-3 text-xs text-slate-500">{inst.address}</p>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                      <Users className="h-3 w-3" />
                      Öğrenci
                    </div>
                    <div className="mt-0.5 text-base font-bold text-slate-900">
                      {inst._count.students}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" />
                      Bugün
                    </div>
                    <div className="mt-0.5 text-base font-bold text-emerald-700">
                      {inst.todayCheckIns}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" />
                      Son Saat
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-slate-900">
                      {inst.deadlineTime}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(inst)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Düzenle
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(inst)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? "Kurumu Düzenle" : "Yeni Kurum Ekle"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kurum / Yurt Adı *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: Cumhuriyet Öğrenci Yurdu"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {!editing && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kurum Kodu (Opsiyonel)
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="cumhuriyet-yurdu"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Son Normal Giriş Saati (Geç Kalma Eşiği)
                </label>
                <input
                  type="time"
                  required
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Adres
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Adres bilgisi..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {editing && (
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Kurum Aktif
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
