"use client";

import { useEffect, useState, FormEvent } from "react";
import { Save, Clock, MapPin, Loader2, CheckCircle2 } from "lucide-react";
import { useAdminContext } from "@/components/AdminShell";

export default function InstitutionSettingsPage() {
  const { user, institutions, selectedInstitutionId, refreshAuth } =
    useAdminContext();

  const targetInstitution =
    user.role === "INSTITUTION_ADMIN"
      ? user.institution
      : institutions.find((i) => i.id === selectedInstitutionId) ||
        institutions[0] ||
        null;

  const [deadlineTime, setDeadlineTime] = useState("18:00");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (targetInstitution) {
      setDeadlineTime(targetInstitution.deadlineTime || "18:00");
      setAddress(targetInstitution.address || "");
    }
  }, [targetInstitution]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!targetInstitution) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch(`/api/institutions/${targetInstitution.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deadlineTime,
          address: address || null,
        }),
      });
      if (res.ok) {
        setSavedNotice(true);
        await refreshAuth();
      }
    } finally {
      setSaving(false);
    }
  }

  if (!targetInstitution) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Ayarlarını düzenlemek için üst menüden bir kurum seçin.
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kurum Ayarları</h1>
        <p className="mt-1 text-sm text-slate-500">
          {targetInstitution.name} için geç kalma saat eşiğini ve adres
          bilgilerini yönetin.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Clock className="h-4 w-4 text-indigo-600" />
            Son Normal Giriş Saati (Geç Kalma Eşiği)
          </label>
          <input
            type="time"
            required
            value={deadlineTime}
            onChange={(e) => setDeadlineTime(e.target.value)}
            className="w-44 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-indigo-500"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Bu saatten sonra QR okutan öğrenciler raporda &ldquo;Geç Giriş&rdquo;
            olarak işaretlenir.
          </p>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <MapPin className="h-4 w-4 text-indigo-600" />
            Kurum Adresi
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Yurt adresini yazın..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Ayarları Kaydet
          </button>

          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Kaydedildi!
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
