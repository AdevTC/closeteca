import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect } from 'react';

import { refreshActivity } from './activity';
import { refreshSocial, useSocial } from './social';
import { supabase } from './supabase';
import { setLive, syncNow } from './sync';

// Live sync: the database pings the private channel `sync:<user id>` whenever the user's data
// changes (see the realtime_sync migration). The ping carries no data; it only says "sync now".
// While the channel is connected, polling drops to a rare safety net.

const SETTLE_MS = 800;

export function useLiveSync(userId: string | null): void {
  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    let channel: RealtimeChannel | null = null;
    let stopped = false;
    let first = true;
    let syncTimer: ReturnType<typeof setTimeout> | undefined;
    let activityTimer: ReturnType<typeof setTimeout> | undefined;

    void (async () => {
      // Private channels authorize with the session's token.
      await client.realtime.setAuth();
      if (stopped) return;
      channel = client
        .channel(`sync:${userId}`, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, () => {
          clearTimeout(syncTimer);
          syncTimer = setTimeout(() => void syncNow(), SETTLE_MS);
        })
        .on('broadcast', { event: 'activity' }, () => {
          clearTimeout(activityTimer);
          activityTimer = setTimeout(() => {
            void refreshActivity().catch(() => {});
            // Requests, comments and likes also change what Social shows, if it's loaded.
            const social = useSocial.getState();
            if (social.userId === userId && social.loadedAt) void refreshSocial();
          }, SETTLE_MS);
        })
        .subscribe((status) => {
          setLive(status === 'SUBSCRIBED');
          // After a reconnection, catch up on what changed meanwhile (the first time, the sync
          // engine already does).
          if (status === 'SUBSCRIBED' && !first) void syncNow();
          if (status === 'SUBSCRIBED') first = false;
        });
    })().catch((e) => console.warn('[live]', e));

    return () => {
      stopped = true;
      clearTimeout(syncTimer);
      clearTimeout(activityTimer);
      setLive(false);
      if (channel) void client.removeChannel(channel);
    };
  }, [userId]);
}
