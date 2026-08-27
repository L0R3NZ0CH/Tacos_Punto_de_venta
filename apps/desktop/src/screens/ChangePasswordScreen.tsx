import { useState } from "react";
import { ApiError } from "../lib/api";
import { useAuthStore } from "../stores/authStore";

export function ChangePasswordScreen() {
  const changePassword = useAuthStore((s) => s.changePassword);
  const user = useAuthStore((s) => s.user);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword, confirmPassword);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo cambiar la contraseña.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <form style={styles.card} onSubmit={handleSubmit}>
        <div style={styles.title}>Cambia tu contraseña</div>
        <p style={styles.hint}>
          Hola {user?.fullName}. Por seguridad, debes establecer una nueva contraseña antes de continuar.
        </p>

        <label style={styles.label} htmlFor="current">
          Contraseña temporal
        </label>
        <input
          id="current"
          type="password"
          style={styles.input}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          autoFocus
        />

        <label style={styles.label} htmlFor="new">
          Nueva contraseña
        </label>
        <input
          id="new"
          type="password"
          style={styles.input}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />

        <label style={styles.label} htmlFor="confirm">
          Confirmar nueva contraseña
        </label>
        <input
          id="confirm"
          type="password"
          style={styles.input}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {error && <div style={styles.error}>{error}</div>}

        <button type="submit" style={styles.button} disabled={loading || !currentPassword || !newPassword}>
          {loading ? "Guardando…" : "Guardar y continuar"}
        </button>
      </form>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--ground)",
  },
  card: {
    width: 380,
    display: "flex",
    flexDirection: "column",
    gap: 14,
    padding: "36px 36px",
    background: "var(--surface)",
    border: "1px solid var(--rule)",
    borderRadius: 10,
  },
  title: {
    fontFamily: "var(--f-display)",
    fontWeight: 700,
    fontSize: 22,
    color: "var(--ink)",
  },
  hint: {
    margin: 0,
    fontSize: 13.5,
    color: "var(--ink-2)",
    lineHeight: 1.5,
  },
  label: {
    fontFamily: "var(--f-mono)",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "var(--ink-2)",
    marginBottom: -8,
    marginTop: 4,
  },
  input: {
    padding: "12px 14px",
    background: "var(--surface-2)",
    border: "1px solid var(--rule-strong)",
    borderRadius: 6,
    color: "var(--ink)",
  },
  error: {
    padding: "10px 12px",
    background: "var(--crit-soft)",
    color: "var(--crit)",
    borderRadius: 6,
    fontSize: 13.5,
  },
  button: {
    marginTop: 10,
    padding: "13px 16px",
    background: "var(--accent)",
    color: "var(--accent-ink)",
    border: "none",
    borderRadius: 6,
    fontWeight: 600,
    fontSize: 15,
    cursor: "pointer",
  },
};
