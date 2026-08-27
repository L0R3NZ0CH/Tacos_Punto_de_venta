import { ChangePasswordScreen } from "./screens/ChangePasswordScreen";
import { LoginScreen } from "./screens/LoginScreen";
import { useAuthStore } from "./stores/authStore";
import { PosScreen } from "./surfaces/pos/PosScreen";

export function App() {
  const user = useAuthStore((s) => s.user);

  if (!user) return <LoginScreen />;
  if (user.mustChangePassword) return <ChangePasswordScreen />;
  return <PosScreen />;
}
