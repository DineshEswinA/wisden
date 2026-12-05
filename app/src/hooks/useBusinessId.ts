import { useEffect, useState } from 'react';
import { authService, wisdenDataService } from '@/src/services';

export function useBusinessId() {
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(authService.isConfigured);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (!authService.isConfigured) return;
    wisdenDataService.getCurrentBusinessId().then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) setError(queryError);
      else setBusinessId(data);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);
  return { businessId, loading, error };
}
