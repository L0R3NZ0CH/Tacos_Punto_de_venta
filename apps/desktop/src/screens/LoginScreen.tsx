import { useState } from "react";
import { ApiError } from "../lib/api";
import { useAuthStore } from "../stores/authStore";

export function LoginScreen() {
  const login = useAuthStore((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <form style={styles.card} onSubmit={handleSubmit}>
        <div style={styles.brand}>
          Taco<span style={{ color: "var(--accent)" }}>OS</span>
        </div>

        <label style={styles.label} htmlFor="username">
          Usuario
        </label>
        <input
          id="username"
          style={styles.input}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
          autoComplete="username"
        />

        <label style={styles.label} htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          style={styles.input}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        {error && <div style={styles.error}>{error}</div>}

        <button type="submit" style={styles.button} disabled={loading || !username || !password}>
          {loading ? "Iniciando sesión…" : "Iniciar sesión"}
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
    width: 360,
    display: "flex",
    flexDirection: "column",
    gap: 14,
    padding: "40px 36px",
    background: "var(--surface)",
    border: "1px solid var(--rule)",
    borderRadius: 10,
  },
  brand: {
    fontFamily: "var(--f-display)",
    fontWeight: 700,
    fontSize: 34,
    letterSpacing: "-0.02em",
    color: "var(--ink)",
    textAlign: "center",
    marginBottom: 12,
  },
  label: {
    fontFamily: "var(--f-mono)",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "var(--ink-2)",
    marginBottom: -8,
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
