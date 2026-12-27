import { useAuth } from './AuthContext';

export interface CurrentUser {
  name: string;
  initials: string;
  email: string;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map(w => w[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2) || '??';
}

export function useCurrentUser(): CurrentUser {
  const { user } = useAuth();

  if (!user) return { name: 'Guest', initials: 'GU', email: '' };

  const name: string =
    user.user_metadata?.full_name ||
    user.email?.split('@')[0] ||
    'User';

  return {
    name,
    initials: getInitials(name),
    email: user.email ?? '',
  };
}
