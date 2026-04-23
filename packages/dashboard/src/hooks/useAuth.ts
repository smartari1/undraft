import { useState, useEffect, useCallback } from 'react';
import { getMe, logout as logoutApi } from '../lib/api';

type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: string;
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setLoading(true);
    getMe()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await logoutApi();
    setUser(null);
    window.location.href = '/';
  }, []);

  return { user, loading, logout, refresh };
}
