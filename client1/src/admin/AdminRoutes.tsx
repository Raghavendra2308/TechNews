import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { fetchCurrentUser, type AuthUser } from "./authApi";

export const ADMIN_USER_QUERY_KEY = ["auth", "current-user"] as const;
export type AdminAuthQuery = UseQueryResult<AuthUser | null, Error>;

export function RequireAdminRoute() {
  const authQuery = useQuery<AuthUser | null, Error>({
    queryKey: ADMIN_USER_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 30_000,
  });
  const location = useLocation();

  if (authQuery.isPending) {
    return <AdminRouteMessage message="Checking your admin session…" />;
  }
  if (authQuery.isError) {
    return (
      <AdminRouteMessage
        message="Could not verify your admin session."
        onRetry={() => void authQuery.refetch()}
      />
    );
  }
  if (!authQuery.data) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }
  if (authQuery.data.role !== "ADMIN") {
    return (
      <AdminRouteMessage
        message="This account does not have administrator access."
      />
    );
  }

  return <Outlet context={{ user: authQuery.data }} />;
}

export function useAdminAuthQuery(): AdminAuthQuery {
  return useQuery<AuthUser | null, Error>({
    queryKey: ADMIN_USER_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 30_000,
  });
}

function AdminRouteMessage({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <main className="admin-page">
      <section className="admin-card admin-status-card" role="status">
        <span className="admin-eyebrow">TECHFEED ADMIN</span>
        <p>{message}</p>
        {onRetry && (
          <button className="admin-button admin-button-primary" onClick={onRetry}>
            Retry
          </button>
        )}
      </section>
    </main>
  );
}
