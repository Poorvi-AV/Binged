import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import type { StatsLogEntry } from '../../lib/stats';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export async function fetchStatsLogs(userId: string): Promise<StatsLogEntry[]> {
  const { data, error } = await supabase
    .from('watch_logs')
    .select(
      'id, rating, watched_on, episodes_watched, title:titles!inner(id, tmdb_id, type, name, genres, original_language, runtime_minutes, episode_count)'
    )
    .eq('user_id', userId)
    .order('watched_on', { ascending: false })
    .limit(2000);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as StatsLogEntry[];
}

export function useStatsData() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['statsData', user?.id],
    queryFn: () => fetchStatsLogs(user!.id),
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });
}

export function useSavePersona() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (personaKey: string) => {
      if (!user) return;
      const { error } = await supabase
        .from('profiles')
        .update({ persona: personaKey })
        .eq('id', user.id);

      if (error) {
        throw error;
      }
    },
    onSuccess: async (_data, personaKey) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['profile', user?.id] }),
        profile?.username
          ? queryClient.invalidateQueries({
              queryKey: ['profileByUsername', profile.username],
            })
          : Promise.resolve(),
      ]);
      queryClient.setQueryData(['profile', user?.id], (prev: unknown) => {
        if (prev && typeof prev === 'object') {
          return { ...(prev as Record<string, unknown>), persona: personaKey };
        }
        return prev;
      });
    },
  });
}
