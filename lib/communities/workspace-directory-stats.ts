import { createAdminClient } from '@/lib/supabase/admin.ts';

export interface WorkspaceDirectoryStats {
  memberCount: number;
  hasActiveAdmin: boolean;
}

/**
 * Returns aggregate directory metrics for workspace cards.
 * Uses the service client only on the server and returns no member identities.
 */
export async function getWorkspaceDirectoryStats(
  communityIds: string[]
): Promise<Map<string, WorkspaceDirectoryStats>> {
  const uniqueIds = Array.from(new Set(communityIds.filter(Boolean)));
  const stats = new Map<string, WorkspaceDirectoryStats>(
    uniqueIds.map((id) => [id, { memberCount: 0, hasActiveAdmin: false }])
  );

  if (uniqueIds.length === 0) return stats;

  const adminClient = createAdminClient();
  const { data, error } = await (adminClient.from('memberships') as any)
    .select('community_id, role')
    .in('community_id', uniqueIds);

  if (error) {
    console.error('[WorkspaceDirectoryStats] Membership aggregate failed:', error);
    throw new Error('Workspace member counts are temporarily unavailable.');
  }

  for (const membership of data || []) {
    const current = stats.get(membership.community_id);
    if (!current) continue;
    current.memberCount += 1;
    if (membership.role === 'owner' || membership.role === 'admin') {
      current.hasActiveAdmin = true;
    }
  }

  return stats;
}
