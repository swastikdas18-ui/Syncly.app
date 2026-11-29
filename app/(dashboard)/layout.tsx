'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useUser } from '@/lib/context/AuthContext.tsx';
import { useWorkspace } from '@/lib/context/WorkspaceContext.tsx';
import { Header } from '@/components/navigation/Header.tsx';
import { Sidebar } from '@/components/navigation/Sidebar.tsx';
import { BottomNav } from '@/components/navigation/BottomNav.tsx';
import { CreateCommunityModal } from '@/src/components/CreateCommunityModal.tsx';
import { JoinRequestsModal } from '@/src/components/JoinRequestsModal.tsx';
import { api } from '@/src/lib/api.ts';
import { Tenant, UserSession } from '@/src/types.ts';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading } = useUser();
  const { activeCommunity, membershipStatus } = useWorkspace();
  // The switcher, review modal, and API request must all use the same verified workspace.
  // Never fall back to AuthContext's independently hydrated tenant when the switcher is unresolved.
  const activeWorkspace = membershipStatus === 'success' ? activeCommunity : null;
  const activeWorkspaceId = activeWorkspace?.id || null;

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinRequestsModalOpen, setIsJoinRequestsModalOpen] = useState(false);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);

  // Workspace-scoped permissions come only from the verified membership for the selected workspace.
  // Global profile.role is not a substitute for a membership role in a tenant.
  const resolvedRole = activeWorkspace?.userRole || 'employee';
  const hasVerifiedActiveWorkspace = membershipStatus === 'success' && Boolean(activeWorkspace?.id);

  const canCreateWorkspace = hasVerifiedActiveWorkspace && (resolvedRole === 'admin' || resolvedRole === 'owner');
  const canReviewJoinRequests = hasVerifiedActiveWorkspace && (resolvedRole === 'admin' || resolvedRole === 'owner');

  // Restore sidebar collapse state from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('syncly_sidebar_collapsed');
      if (saved !== null) {
        setSidebarCollapsed(saved === 'true');
      }
    } catch {}
  }, []);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('syncly_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  // Enforce session boundary - redirect to /login if unauthenticated
  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  // Load pending requests for the currently selected workspace, not a stale AuthContext tenant.
  useEffect(() => {
    if (!activeWorkspaceId || !canReviewJoinRequests) {
      setPendingRequestsCount(0);
      return;
    }

    let isSubscribed = true;
    api.getCommunityRequests(activeWorkspaceId).then((res) => {
      if (isSubscribed) {
        setPendingRequestsCount(res.success ? res.pendingCount : 0);
      }
    });

    return () => {
      isSubscribed = false;
    };
  }, [activeWorkspaceId, canReviewJoinRequests]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-slate-400">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const sessionObj: UserSession | null = profile
    ? {
        user: {
          id: profile.id,
          email: user.email || '',
          fullName: profile.full_name || 'Member',
          headline: 'Corporate Team Member',
          role: (resolvedRole as any) || 'employee',
          tenantId: activeWorkspace?.id || '',
          hasCompletedOnboarding: true,
        },
        token: 'auth-session',
      }
    : null;

  const tenantObj: Tenant | null = activeWorkspace
    ? {
        id: activeWorkspace.id,
        name: activeWorkspace.name,
        slug: activeWorkspace.slug || 'workspace',
        tagline: activeWorkspace.tagline || 'Corporate Workspace',
        memberCount: Number((activeWorkspace as any).memberCount ?? (activeWorkspace as any).members_count ?? 0),
        createdAt: (activeWorkspace as any).createdAt || (activeWorkspace as any).created_at || new Date().toISOString(),
        logoUrl: (activeWorkspace as any).logoUrl || (activeWorkspace as any).logo_url || undefined,
        allowedDomains: ((activeWorkspace as any).allowedDomains || (activeWorkspace as any).allowed_domains || []) as string[],
        isDiscoverable: (activeWorkspace as any).isDiscoverable ?? (activeWorkspace as any).is_discoverable ?? true,
        requiresApproval: (activeWorkspace as any).requiresApproval ?? (activeWorkspace as any).requires_approval ?? false,
        industry: activeWorkspace.industry || 'Technology',
      }
    : null;

  return (
    <div className="min-h-dvh w-full max-w-full bg-slate-950 text-slate-100 font-sans flex">
      {/* Persistent Desktop Sidebar */}
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        pendingRequestsCount={pendingRequestsCount}
        canReviewJoinRequests={canReviewJoinRequests}
        onOpenCreateCommunity={canCreateWorkspace ? () => setIsCreateModalOpen(true) : undefined}
        onOpenJoinRequests={() => setIsJoinRequestsModalOpen(true)}
      />

      {/* Main Container: dynamically padded based on sidebar width */}
      <div 
        className={`flex-1 flex flex-col min-h-dvh min-w-0 transition-all duration-300 w-full ${
          sidebarCollapsed ? 'md:pl-18' : 'md:pl-64'
        }`}
      >
        <Header
          currentSession={sessionObj}
          onNavigate={(path) => router.push(path.startsWith('/') ? path : `/${path}`)}
          onOpenCreateCommunity={canCreateWorkspace ? () => setIsCreateModalOpen(true) : undefined}
          onOpenJoinRequests={() => setIsJoinRequestsModalOpen(true)}
          pendingRequestsCount={pendingRequestsCount}
          canReviewJoinRequests={canReviewJoinRequests}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebarCollapse}
        />

        {/* Content Area with smooth responsive constraints and safe-areas */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-20 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:py-8 md:pt-22 md:pb-12 min-w-0">
          {children}
        </main>

        {/* Responsive Mobile Bottom Navigation */}
        <BottomNav />
      </div>

      {/* Workspace Creation Modal */}
      {isCreateModalOpen && (
        <CreateCommunityModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          currentSession={sessionObj}
          onCommunityCreated={(newCommunity) => {
            setIsCreateModalOpen(false);
            if (newCommunity?.id) {
              window.location.reload();
            }
          }}
        />
      )}

      {/* Join Requests Review Modal */}
      {isJoinRequestsModalOpen && tenantObj && (
        <JoinRequestsModal
          isOpen={isJoinRequestsModalOpen}
          onClose={() => {
            setIsJoinRequestsModalOpen(false);
            if (activeWorkspaceId && canReviewJoinRequests) {
              api.getCommunityRequests(activeWorkspaceId).then((res) => {
                setPendingRequestsCount(res.success ? res.pendingCount : 0);
              });
            }
          }}
          activeTenant={tenantObj}
          onRequestReviewed={() => {
            if (activeWorkspaceId && canReviewJoinRequests) {
              api.getCommunityRequests(activeWorkspaceId).then((res) => {
                setPendingRequestsCount(res.success ? res.pendingCount : 0);
              });
            }
          }}
        />
      )}
    </div>
  );
}
