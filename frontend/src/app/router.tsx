import { createBrowserRouter, Navigate } from "react-router-dom";
import { RoleGuard } from "./RoleGuard";
import LoginPage from "../pages/LoginPage";
import DashboardPage from "../pages/DashboardPage";
import MarketplaceCatalogPage from "../pages/MarketplaceCatalogPage";
import BookingCheckoutPage from "../pages/BookingCheckoutPage";
import WalletBillingPage from "../pages/WalletBillingPage";
import UserVerificationPage from "../pages/UserVerificationPage";
import LiveChatPage from "../pages/LiveChatPage";
import NotificationsPage from "../pages/NotificationsPage";
import MediaVaultPage from "../pages/MediaVaultPage";
import ReportsPage from "../pages/ReportsPage";
import Layout from "../components/layout/Layout";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    path: "/",
    element: (
      <RoleGuard>
        <Layout />
      </RoleGuard>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "catalog", element: <MarketplaceCatalogPage /> },
      { path: "bookings", element: <BookingCheckoutPage /> },
      { path: "wallet", element: <WalletBillingPage /> },
      { path: "profile/verification", element: <UserVerificationPage /> },
      { path: "network", element: <UserVerificationPage /> },
      { path: "chat", element: <LiveChatPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "vault", element: <MediaVaultPage /> },
      { path: "reports", element: <ReportsPage /> },
    ],
  },
]);
