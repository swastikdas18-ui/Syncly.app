const CHANNEL_MANAGER_ROLES = new Set(['owner', 'admin', 'moderator', 'manager']);

/**
 * Channel creation is a workspace-management action.
 * Keep this role list aligned with public.channels.channels_insert_policy
 * (private.is_community_manager).
 */
export function canManageWorkspaceChannels(role: string | null | undefined): boolean {
  return typeof role === 'string' && CHANNEL_MANAGER_ROLES.has(role.trim().toLowerCase());
}
