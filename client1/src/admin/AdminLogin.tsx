import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  getAuthErrorMessage,
  loginAdmin,
  logoutAdmin,
} from "./authApi";
import {
  ADMIN_USER_QUERY_KEY,
  useAdminAuthQuery,
} from "./AdminRoutes";

function getRedirectPath(state: unknown): string {
  if (
    typeof state === "object" &&
    state !== null &&
    "from" in state &&
    typeof state.from === "string" &&
    state.from.startsWith("/admin/") &&
    state.from !== "/admin/login"
  ) {
    return state.from;
  }
  return "/admin/dashboard";
}

export function AdminLogin() {
  const authQuery = useAdminAuthQuery();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (authQuery.data?.role === "ADMIN") {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const user = await loginAdmin(email.trim(), password);
      if (user.role !== "ADMIN") {
        await logoutAdmin();
        queryClient.setQueryData(ADMIN_USER_QUERY_KEY, null);
        setErrorMessage("This account does not have administrator access.");
        return;
      }

      queryClient.setQueryData(ADMIN_USER_QUERY_KEY, user);
      setPassword("");
      navigate(getRedirectPath(location.state), { replace: true });
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="admin-page">
      <section className="admin-card admin-login-card">
        <Link className="admin-brand" to="/" aria-label="Back to TechFeed">
          <span className="admin-brand-mark" aria-hidden="true">
            T
          </span>
          <span>TechFeed</span>
        </Link>

        <div className="admin-heading">
          <span className="admin-eyebrow">ADMIN WORKSPACE</span>
          <h1>Sign in</h1>
          <p>Use your administrator account to continue.</p>
        </div>

        {authQuery.isError && (
          <div className="admin-alert" role="alert">
            Could not check your existing session. You can still try signing in.
            <button
              type="button"
              onClick={() => void authQuery.refetch()}
              disabled={authQuery.isFetching}
            >
              {authQuery.isFetching ? "Checking…" : "Retry check"}
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="admin-alert" role="alert">
            {errorMessage}
          </div>
        )}

        <form className="admin-form" onSubmit={(event) => void handleSubmit(event)}>
          <label htmlFor="admin-email">Email address</label>
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={isSubmitting}
          />

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={isSubmitting}
          />

          <button
            className="admin-button admin-button-primary"
            type="submit"
            disabled={isSubmitting || !email.trim() || !password}
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <Link className="admin-back-link" to="/">
          Back to TV dashboard
        </Link>
      </section>
    </main>
  );
}
