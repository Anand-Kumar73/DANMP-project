import { useEffect, useState } from "react";
import api from "../services/api";

interface Profile {
  id: string; user_id: string; name: string; email: string; role: string;
  bio: string; phone: string; verification_status: string;
  graduation_year: string; department: string;
}
interface NetworkMember {
  user_id: string; user_name: string; user_email: string;
  sponsor_name: string; verification_status: string;
  department: string; graduation_year: string;
}

const STATUS_BADGE: Record<string, string> = {
  UNVERIFIED: "bg-gray-100 text-gray-600",
  PENDING:    "bg-yellow-100 text-yellow-700",
  VERIFIED:   "bg-green-100 text-green-700",
  REJECTED:   "bg-red-100 text-red-700",
};

export default function UserVerificationPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [network, setNetwork] = useState<NetworkMember[]>([]);
  const [bio, setBio] = useState("");
  const [dept, setDept] = useState("");
  const [year, setYear] = useState("");
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"profile" | "network">("profile");

  useEffect(() => {
    api.get("/profiles/me").then((r) => {
      setProfile(r.data);
      setBio(r.data.bio || "");
      setDept(r.data.department || "");
      setYear(r.data.graduation_year || "");
    });
    api.get("/profiles/network/all").then((r) => setNetwork(r.data));
  }, []);

  const save = async () => {
    await api.patch("/profiles/me", { bio, department: dept, graduation_year: year });
    setMsg("Profile updated successfully!");
    setTimeout(() => setMsg(""), 3000);
  };

  const submitVerification = async () => {
    await api.post("/profiles/verify", {});
    setMsg("Verification request submitted!");
    setTimeout(() => setMsg(""), 3000);
  };

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Profile & Network</h2>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["profile", "network"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
              tab === t ? "bg-blue-600 text-white" : "bg-white text-gray-600 border hover:bg-gray-50"
            }`}>
            {t === "profile" ? "My Profile" : "Alumni Network"}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg">
          {msg}
        </div>
      )}

      {/* Profile Tab */}
      {tab === "profile" && profile && (
        <div className="bg-white rounded-xl shadow p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-800 text-lg">{profile.name}</h3>
              <p className="text-sm text-gray-500">{profile.email}</p>
              <p className="text-xs text-gray-400 mt-0.5">{profile.role}</p>
            </div>
            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${STATUS_BADGE[profile.verification_status]}`}>
              {profile.verification_status}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Department</label>
                <input value={dept} onChange={(e) => setDept(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Graduation Year</label>
                <input value={year} onChange={(e) => setYear(e.target.value)}
                  placeholder="e.g. 2022"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={save}
              className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors">
              Save Profile
            </button>
            {profile.verification_status === "UNVERIFIED" && (
              <button onClick={submitVerification}
                className="bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors">
                Submit for Verification
              </button>
            )}
          </div>
        </div>
      )}

      {/* Network Tab */}
      {tab === "network" && (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="p-5 border-b">
            <h3 className="font-semibold text-gray-700">Alumni Network ({network.length} members)</h3>
          </div>
          {network.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-sm">No network members yet</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {["Name", "Email", "Department", "Year", "Sponsor", "Status"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {network.map((m) => (
                    <tr key={m.user_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{m.user_name}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{m.user_email}</td>
                      <td className="px-4 py-3 text-gray-500">{m.department || "—"}</td>
                      <td className="px-4 py-3 text-gray-500">{m.graduation_year || "—"}</td>
                      <td className="px-4 py-3 text-gray-500">{m.sponsor_name || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[m.verification_status]}`}>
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
