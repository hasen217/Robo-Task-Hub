import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { flushOfflineQueue } from '@/api/client';
import { offlineQueueStorage } from '@/lib/storage';

export function useOnlineSync(onSynced?: () => void) {
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [pendingCount, setPendingCount] = useState<number>(() => offlineQueueStorage.getAll().length);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) return;
    const count = await flushOfflineQueue();
    setPendingCount(offlineQueueStorage.getAll().length);
    if (count > 0) {
      toast.success(`Synced ${count} offline change${count > 1 ? 's' : ''}`);
      onSynced?.();
    }
  }, [onSynced]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning('You are offline — changes will queue locally');
    };
    const handleQueueUpdate = () => {
      setPendingCount(offlineQueueStorage.getAll().length);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('rth:offline-queue-updated', handleQueueUpdate);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('rth:offline-queue-updated', handleQueueUpdate);
    };
  }, [syncNow]);

  return { isOnline, pendingCount, syncNow };
}
