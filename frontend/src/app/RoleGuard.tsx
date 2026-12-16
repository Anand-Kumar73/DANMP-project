import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import type { User } from "../services/auth.service";

interface Props {
  children: React.ReactNode;
  allowedRoles?: User["role"][];
}

export function RoleGuard({ children, allowedRoles }: Props) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
