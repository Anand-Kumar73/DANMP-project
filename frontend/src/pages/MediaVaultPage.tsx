import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { IconShieldCheck, IconUpload, IconVault } from "../components/ui/Icons";

interface FileRecord {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  category: string;
  created_at: string;
}

const fmtSize = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1048576
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;

export default function MediaVaultPage() {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [announcements, setAnnouncements] = useState<FileRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [tab, setTab] = useState<"vault" | "announcements">("vault");
  const fileRef = useRef<HTMLInputElement>(null);

  const reloadFiles = async () => {
    const [f, a] = await Promise.all([api.get("/files/my"), api.get("/files/announcements")]);
    setFiles(f.data);
    setAnnouncements(a.data);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/files/my"), api.get("/files/announcements")]).then(([f, a]) => {
      if (!active) return;
      setFiles(f.data);
      setAnnouncements(a.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      await api.post("/files", form, { headers: { "Content-Type": "multipart/form-data" } });
      setMsg({ type: "success", text: `${file.name} verified & uploaded cleanly!` });
      reloadFiles();
    } catch (err: any) {
      setMsg({ type: "error", text: err?.response?.data?.detail || "Upload failed" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
      setTimeout(() => setMsg(null), 4000);
    }
  };

  const download = async (id: string) => {
    const r = await api.get(`/files/${id}/download`);
    window.open(r.data.download_url, "_blank");
  };

  const list = tab === "vault" ? files : announcements;

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-6">
      {/* Upload Drop Card */}
      <div className="surface-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-dashed border-2 border-indigo-200 bg-indigo-50/30">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <IconUpload className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-slate-950">Upload to Private Media Vault</h3>
            <p className="text-xs text-slate-600 mt-1">
              Magic-byte &amp; MIME verified · Allowed: PDF, JPG, PNG, WebP, CSV, XLSX (max 10 MB)
            </p>
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 mt-1.5">
              <IconShieldCheck className="w-3.5 h-3.5" />
              Short-lived signed download URLs enforced per owner
            </p>
          </div>
        </div>

        <label
          className={`cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 shrink-0 self-start md:self-center ${
            uploading ? "opacity-50 cursor-wait" : ""
          }`}
        >
          <IconUpload className="w-4 h-4" />
          {uploading ? "Uploading..." : "Choose & Upload File"}
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            msg.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
        {(["vault", "announcements"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === t ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t === "vault" ? `My Files (${files.length})` : `Announcements (${announcements.length})`}
          </button>
        ))}
      </div>

      {/* File List */}
      <div className="surface-card rounded-2xl divide-y divide-slate-100 overflow-hidden">
        {list.length === 0 ? (
          <div className="text-center py-14 text-slate-400">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <IconVault className="w-5 h-5 text-slate-400" />
            </div>
            <p className="font-display font-bold text-slate-700 text-sm">No files stored yet</p>
            <p className="text-xs text-slate-400 mt-1">Upload a resume, deck, or verification document above.</p>
          </div>
        ) : (
          list.map((f) => (
            <div key={f.id} className="flex items-center gap-4 p-4 sm:px-6 hover:bg-slate-50/70 transition-colors">
              <div className="w-11 h-11 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center text-indigo-700 text-[11px] font-extrabold shrink-0">
                {f.mime_type.includes("pdf")
                  ? "PDF"
                  : f.mime_type.includes("image")
                  ? "IMG"
                  : f.mime_type.includes("csv")
                  ? "CSV"
                  : "FILE"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{f.original_filename}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {f.mime_type} &middot; {fmtSize(f.file_size_bytes)} &middot;{" "}
                  {new Date(f.created_at).toLocaleDateString()}
                </p>
              </div>
              <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full shrink-0">
                {f.category}
              </span>
              {tab === "vault" && (
                <button
                  type="button"
                  onClick={() => download(f.id)}
                  className="text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white px-3.5 py-1.5 rounded-lg transition-colors shrink-0"
                >
                  Download
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
