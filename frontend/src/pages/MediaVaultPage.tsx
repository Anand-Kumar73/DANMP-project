import { useEffect, useRef, useState } from "react";
import api from "../services/api";

interface FileRecord {
  id: string; original_filename: string; mime_type: string;
  file_size_bytes: number; category: string; created_at: string;
}

const fmtSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B`
  : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB`
  : `${(bytes / 1048576).toFixed(1)} MB`;

export default function MediaVaultPage() {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [announcements, setAnnouncements] = useState<FileRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [tab, setTab] = useState<"vault" | "announcements">("vault");
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchFiles = async () => {
    const [f, a] = await Promise.all([api.get("/files/my"), api.get("/files/announcements")]);
    setFiles(f.data);
    setAnnouncements(a.data);
  };

  useEffect(() => { fetchFiles(); }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    try {
      await api.post("/files", form, { headers: { "Content-Type": "multipart/form-data" } });
      setMsg({ type: "success", text: `${file.name} uploaded!` });
      fetchFiles();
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
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">Media Vault</h2>
        <label className={`cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${uploading ? "opacity-50 cursor-wait" : ""}`}>
          {uploading ? "Uploading..." : "Upload File"}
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
        <div className={`p-3 rounded-lg text-sm border ${
          msg.type === "success" ? "bg-green-50 text-green-700 border-green-200"
                                 : "bg-red-50 text-red-700 border-red-200"
        }`}>
          {msg.text}
        </div>
      )}

      <div className="bg-blue-50 border border-blue-200 text-blue-700 text-xs p-3 rounded-lg">
        Allowed: PDF, JPG, PNG, WebP, CSV, XLSX — Max size: 10 MB
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["vault", "announcements"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? "bg-blue-600 text-white" : "bg-white text-gray-600 border hover:bg-gray-50"
            }`}>
            {t === "vault" ? `My Files (${files.length})` : `Announcements (${announcements.length})`}
          </button>
        ))}
      </div>

      {/* File list */}
      <div className="bg-white rounded-xl shadow divide-y divide-gray-50">
        {list.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400 text-xl">
              F
            </div>
            <p className="text-sm">No files yet</p>
          </div>
        ) : (
          list.map((f) => (
            <div key={f.id} className="flex items-center gap-4 p-4 hover:bg-gray-50">
              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 text-xs font-bold shrink-0">
                {f.mime_type.includes("pdf") ? "PDF"
                  : f.mime_type.includes("image") ? "IMG"
                  : f.mime_type.includes("csv") ? "CSV"
                  : "FILE"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{f.original_filename}</p>
                <p className="text-xs text-gray-400">{f.mime_type} &middot; {fmtSize(f.file_size_bytes)} &middot; {new Date(f.created_at).toLocaleDateString()}</p>
              </div>
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full shrink-0">
                {f.category}
              </span>
              {tab === "vault" && (
                <button onClick={() => download(f.id)}
                  className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors shrink-0">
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
