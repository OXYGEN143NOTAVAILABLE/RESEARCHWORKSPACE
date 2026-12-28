import { Outlet } from 'react-router';
import { AuthProvider } from '../context/AuthContext';
import { AppearanceProvider } from './AppearanceSettings';

export function AuthLayout() {
  return (
    <AppearanceProvider>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </AppearanceProvider>
  );
}
