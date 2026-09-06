import { useEffect, useState } from "react";
import {
  useCreateRole,
  useCreateUser,
  usePermissionDefs,
  useResetPassword,
  useRoles,
  useSetRolePermissions,
  useUpdateUser,
  useUsers,
} from "../../hooks/useUsers";
import { useAuthStore } from "../../stores/authStore";
import type { AdminUser } from "../../types/api";

type Tab = "users" | "roles";

export function UsersModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("users");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="printers-modal" onClick={(e) => e.stopPropagation()}>
        <div className="printers-modal-header">
          <div className="modal-title">Usuarios y roles</div>
          <button className="modal-btn-secondary" style={{ flex: "0 0 auto", padding: "8px 16px" }} onClick={onClose}>
            Cerrar
          </button>
        </div>

        <div className="admin-tabs">
          <button className={`admin-tab ${tab === "users" ? "active" : ""}`} onClick={() => setTab("users")}>
            Usuarios
          </button>
          <button className={`admin-tab ${tab === "roles" ? "active" : ""}`} onClick={() => setTab("roles")}>
            Roles y permisos
          </button>
        </div>

        <div className="printers-modal-body" style={{ gridTemplateColumns: "1fr" }}>
          {tab === "users" ? <UsersTab /> : <RolesTab />}
        </div>
      </div>
    </div>
  );
}

const EMPTY_USER_FORM = { username: "", fullName: "", password: "", roleId: "" };

function UsersTab() {
  const currentUser = useAuthStore((s) => s.user);
  const { data: users, isLoading } = useUsers();
  const { data: roles } = useRoles();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const resetPassword = useResetPassword();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_USER_FORM);
  const [error, setError] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);

  function roleName(roleId: string): string {
    return (roles ?? []).find((r) => r.id === roleId)?.name ?? "—";
  }

  function startCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_USER_FORM, roleId: roles?.[0]?.id ?? "" });
    setError(null);
  }

  function startEdit(user: AdminUser) {
    setEditingId(user.id);
    setForm({ username: user.username, fullName: user.fullName, password: "", roleId: user.roleId });
    setError(null);
  }

  async function handleSave() {
    setError(null);
    try {
      if (editingId) {
        await updateUser.mutateAsync({ id: editingId, input: { fullName: form.fullName, roleId: form.roleId } });
      } else {
        await createUser.mutateAsync({ username: form.username, fullName: form.fullName, password: form.password, roleId: form.roleId });
      }
      startCreate();
    } catch {
      setError("No se pudo guardar el usuario. Revisa los datos.");
    }
  }

  async function toggleActive(user: AdminUser) {
    if (user.id === currentUser?.id) return;
    await updateUser.mutateAsync({ id: user.id, input: { active: !user.active } });
  }

  const saving = createUser.isPending || updateUser.isPending;
  const canSubmit = form.fullName.trim() && form.roleId && (editingId || (form.username.trim() && form.password.length >= 8));

  return (
    <div className="admin-column">
      <div className="admin-list">
        {isLoading && <div className="pos-cart-empty">Cargando…</div>}
        {(users ?? []).map((user) => (
          <div key={user.id} className="admin-row">
            <div>
              <div className="printer-row-name">
                {user.fullName} {!user.active && <span className="admin-badge-inactive">inactivo</span>}
                {user.mustChangePassword && <span className="admin-badge-inactive">debe cambiar contraseña</span>}
              </div>
              <div className="printer-row-meta">
                @{user.username} · {roleName(user.roleId)}
              </div>
            </div>
            <div className="printer-row-actions">
              <button className="modal-btn-secondary" onClick={() => startEdit(user)}>
                Editar
              </button>
              <button className="modal-btn-secondary" onClick={() => setResetTarget(user)}>
                Restablecer contraseña
              </button>
              <button className="modal-btn-secondary" onClick={() => toggleActive(user)} disabled={user.id === currentUser?.id}>
                {user.active ? "Desactivar" : "Activar"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="printer-form">
        <div className="printer-form-title">{editingId ? "Editar usuario" : "Nuevo usuario"}</div>
        <label className="printer-field">
          Usuario
          <input
            className="modal-input printer-input"
            value={form.username}
            disabled={!!editingId}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
        </label>
        <label className="printer-field">
          Nombre completo
          <input className="modal-input printer-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        </label>
        {!editingId && (
          <label className="printer-field">
            Contraseña temporal (mínimo 8 caracteres)
            <input
              className="modal-input printer-input"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
        )}
        <label className="printer-field">
          Rol
          <select className="modal-input printer-input" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
            <option value="" disabled>
              Selecciona un rol
            </option>
            {(roles ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          {editingId && (
            <button className="modal-btn-secondary" onClick={startCreate}>
              Cancelar edición
            </button>
          )}
          <button className="modal-btn-primary" disabled={!canSubmit || saving} onClick={handleSave}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Crear usuario"}
          </button>
        </div>
      </div>

      {resetTarget && (
        <ResetPasswordDialog
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onSubmit={async (newPassword) => {
            await resetPassword.mutateAsync({ id: resetTarget.id, newPassword });
            setResetTarget(null);
          }}
        />
      )}
    </div>
  );
}

function ResetPasswordDialog({ user, onClose, onSubmit }: { user: AdminUser; onClose: () => void; onSubmit: (newPassword: string) => Promise<void> }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(value);
    } catch {
      setError("No se pudo restablecer la contraseña.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Restablecer contraseña de {user.fullName}</div>
        <input
          className="modal-input printer-input"
          type="password"
          placeholder="Nueva contraseña temporal (mínimo 8 caracteres)"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <div style={{ fontSize: 13, color: "var(--ink-2)" }}>Se cerrarán las sesiones activas de este usuario y deberá cambiarla al entrar de nuevo.</div>
        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}
        <div className="modal-actions">
          <button className="modal-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="modal-btn-primary" disabled={value.length < 8 || submitting} onClick={handleSubmit}>
            {submitting ? "Guardando…" : "Restablecer"}
          </button>
        </div>
      </div>
    </div>
  );
}

function RolesTab() {
  const { data: roles } = useRoles();
  const { data: permissions } = usePermissionDefs();
  const createRole = useCreateRole();
  const setRolePermissions = useSetRolePermissions();

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [checkedKeys, setCheckedKeys] = useState<Set<string>>(new Set());
  const [newRole, setNewRole] = useState({ key: "", name: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedRoleId && roles && roles.length > 0) setSelectedRoleId(roles[0]!.id);
  }, [roles, selectedRoleId]);

  useEffect(() => {
    const role = (roles ?? []).find((r) => r.id === selectedRoleId);
    setCheckedKeys(new Set(role?.permissionKeys ?? []));
  }, [selectedRoleId, roles]);

  const modules = Array.from(new Set((permissions ?? []).map((p) => p.module)));

  function toggleKey(key: string) {
    setCheckedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSavePermissions() {
    if (!selectedRoleId) return;
    await setRolePermissions.mutateAsync({ id: selectedRoleId, permissionKeys: [...checkedKeys] });
  }

  async function handleCreateRole() {
    setError(null);
    try {
      const { role } = await createRole.mutateAsync(newRole);
      setNewRole({ key: "", name: "" });
      setSelectedRoleId(role.id);
    } catch {
      setError("No se pudo crear el rol. Revisa la clave (minúsculas, sin espacios).");
    }
  }

  return (
    <div className="admin-column">
      <div className="admin-tabs">
        {(roles ?? []).map((role) => (
          <button key={role.id} className={`admin-tab ${selectedRoleId === role.id ? "active" : ""}`} onClick={() => setSelectedRoleId(role.id)}>
            {role.name}
          </button>
        ))}
      </div>

      <div className="printer-form">
        <div className="printer-form-title">Permisos</div>
        {modules.map((mod) => (
          <div key={mod} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-2)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>
              {mod}
            </div>
            <div className="printer-checkboxes">
              {(permissions ?? [])
                .filter((p) => p.module === mod)
                .map((p) => (
                  <label key={p.key} title={p.description}>
                    <input type="checkbox" checked={checkedKeys.has(p.key)} onChange={() => toggleKey(p.key)} /> {p.description}
                  </label>
                ))}
            </div>
          </div>
        ))}
        <div className="modal-actions">
          <button className="modal-btn-primary" disabled={!selectedRoleId || setRolePermissions.isPending} onClick={handleSavePermissions}>
            {setRolePermissions.isPending ? "Guardando…" : "Guardar permisos"}
          </button>
        </div>
      </div>

      <div className="printer-form">
        <div className="printer-form-title">Nuevo rol</div>
        <div className="printer-field-row">
          <label className="printer-field">
            Clave (ej. supervisor)
            <input
              className="modal-input printer-input"
              value={newRole.key}
              onChange={(e) => setNewRole({ ...newRole, key: e.target.value.toLowerCase() })}
            />
          </label>
          <label className="printer-field">
            Nombre
            <input className="modal-input printer-input" value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} />
          </label>
        </div>
        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}
        <div className="modal-actions">
          <button className="modal-btn-primary" disabled={!newRole.key || !newRole.name || createRole.isPending} onClick={handleCreateRole}>
            {createRole.isPending ? "Creando…" : "Crear rol"}
          </button>
        </div>
      </div>
    </div>
  );
}
