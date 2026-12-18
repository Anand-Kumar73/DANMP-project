import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../services/api";
import { IconSearch, IconShieldCheck, IconUsers } from "../components/ui/Icons";

interface Profile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  bio: string;
  phone: string;
  verification_status: string;
  graduation_year: string;
  department: string;
}

interface NetworkMember {
  user_id: string;
  user_name: string;
  user_email: string;
  sponsor_name: string;
  verification_status: string;
  department: string;
  graduation_year: string;
}

const STATUS_BADGE: Record<string, string> = {
  UNVERIFIED: "bg-slate-100 text-slate-600 border-slate-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function UserVerificationPage() {
  const location = useLocation();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [network, setNetwork] = useState<NetworkMember[]>([]);
  const [bio, setBio] = useState("");
  const [dept, setDept] = useState("");
  const [year, setYear] = useState("");
  const [msg, setMsg] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"profile" | "network">(
    location.pathname === "/network" ? "network" : "profile"
  );

  useEffect(() => {
    setTab(location.pathname === "/network" ? "network" : "profile");
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    api.get("/profiles/me").then((r) => {
      if (!active) return;
      setProfile(r.data);
      setBio(r.data.bio || "");
      setDept(r.data.department || "");
      setYear(r.data.graduation_year || "");
    });
    api.get("/profiles/network/all").then((r) => {
      if (active) setNetwork(r.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    const res = await api.patch("/profiles/me", { bio, department: dept, graduation_year: year });
    setProfile(res.data);
    setMsg("Profile updated successfully!");
    setTimeout(() => setMsg(""), 3000);
  };

  const submitVerification = async () => {
    await api.post("/profiles/verify", {});
    setProfile((p) => (p ? { ...p, verification_status: "PENDING" } : p));
    setMsg("Verification request submitted for review!");
    setTimeout(() => setMsg(""), 3000);
  };

  const filteredNetwork = network.filter((m) => {
    const q = search.toLowerCase();
    return (
      !q ||
      m.user_name.toLowerCase().includes(q) ||
      m.user_email.toLowerCase().includes(q) ||
      (m.department || "").toLowerCase().includes(q) ||
      (m.sponsor_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === "profile" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconShieldCheck className="w-4 h-4" />
            My Profile &amp; Verification
          </button>
          <button
            type="button"
            onClick={() => setTab("network")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === "network" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <IconUsers className="w-4 h-4" />
            Alumni Network ({network.length})
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-xl">
          {msg}
        </div>
      )}

      {/* Profile Tab */}
      {tab === "profile" && profile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 surface-card rounded-2xl p-6 space-y-5 h-fit">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
                {profile.name?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-slate-950 text-lg truncate">{profile.name}</h3>
                <p className="text-xs text-slate-500 truncate">{profile.email}</p>
                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                  {profile.role}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-500">Verification Status</p>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
                  STATUS_BADGE[profile.verification_status] || STATUS_BADGE.UNVERIFIED
                }`}
              >
                <IconShieldCheck className="w-3.5 h-3.5" />
                {profile.verification_status}
              </span>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                Verified alumni gain trust badges and higher visibility across mentorship listings.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-950">Academic &amp; Mentorship Details</h3>
              <p className="text-xs text-slate-500 mt-0.5">Keep your department, batch, and bio updated.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Department</label>
                <input
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Graduation Year</label>
                <input
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="e.g. 2022"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Bio &amp; Focus Areas</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={4}
                  placeholder="Share your background, mentorship topics, or career goals..."
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={save}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
              >
                Save Changes
              </button>
              {profile.verification_status === "UNVERIFIED" && (
                <button
                  type="button"
                  onClick={submitVerification}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
                >
                  Submit for Verification
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Network Tab */}
      {tab === "network" && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-slate-900">Alumni &amp; Sponsor Directory</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Shows verified members and their referring alumni sponsor (SELF JOIN)
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter name, department, sponsor..."
                className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {filteredNetwork.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">No matching network members</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    {["Member", "Email", "Department", "Batch", "Referring Sponsor", "Status"].map((h) => (
                      <th key={h} className="text-left px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredNetwork.map((m) => (
                    <tr key={m.user_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{m.user_name}</td>
                      <td className="px-5 py-3.5 text-slate-500 text-xs">{m.user_email}</td>
                      <td className="px-5 py-3.5 text-slate-600 text-xs">{m.department || "—"}</td>
                      <td className="px-5 py-3.5 text-slate-600 text-xs font-mono-num">{m.graduation_year || "—"}</td>
                      <td className="px-5 py-3.5 text-slate-600 text-xs">{m.sponsor_name || "Direct Signup"}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                            STATUS_BADGE[m.verification_status] || STATUS_BADGE.UNVERIFIED
                          }`}
                        >
                          {m.verification_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
