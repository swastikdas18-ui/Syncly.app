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
  // Use exact database counts rather than downloading membership rows. This avoids
  // Supabase REST row caps and keeps all user/member identities out of this helper.
  const results = await Promise.all(uniqueIds.map(async (communityId) => {
    const [memberResult, adminResult] = await Promise.all([
      (adminClient.from('memberships') as any)
        .select('id', { count: 'exact', head: true })
        .eq('community_id', communityId),
      (adminClient.from('memberships') as any)
        .select('id')
        .eq('community_id', communityId)
        .in('role', ['owner', 'admin'])
        .limit(1),
    ]);

    if (memberResult.error || adminResult.error) {
      console.error('[WorkspaceDirectoryStats] Membership aggregate failed:', {
        communityId,
        memberError: memberResult.error,
        adminError: adminResult.error,
      });
      throw new Error('Workspace member counts are temporarily unavailable.');
    }

    return {
      communityId,
      memberCount: memberResult.count ?? 0,
      hasActiveAdmin: Array.isArray(adminResult.data) && adminResult.data.length > 0,
    };
  }));

  for (const result of results) {
    stats.set(result.communityId, {
      memberCount: result.memberCount,
      hasActiveAdmin: result.hasActiveAdmin,
    });
  }

  return stats;
}
