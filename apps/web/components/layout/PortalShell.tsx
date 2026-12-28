'use client';

import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@hireflow/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { HireFlowLogo } from '../ui/primitives';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const CANDIDATE_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/candidate/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Find Jobs', href: '/jobs', icon: <Search className="h-4 w-4" /> },
  { label: 'My Profile', href: '/candidate/profile', icon: <UserCheck className="h-4 w-4" /> },
  { label: 'Resumes', href: '/candidate/resumes', icon: <FileText className="h-4 w-4" /> },
  { label: 'Applications', href: '/candidate/applications', icon: <Briefcase className="h-4 w-4" /> },
  { label: 'Saved Jobs', href: '/candidate/saved', icon: <Bookmark className="h-4 w-4" /> },
];

const RECRUITER_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/recruiter/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Job Postings', href: '/recruiter/jobs', icon: <Briefcase className="h-4 w-4" /> },
  { label: 'Applicants', href: '/recruiter/applicants', icon: <Users className="h-4 w-4" /> },
  { label: 'Interviews', href: '/recruiter/interviews', icon: <Calendar className="h-4 w-4" /> },
  { label: 'Analytics', href: '/recruiter/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { label: 'Company', href: '/recruiter/company', icon: <Building2 className="h-4 w-4" /> },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Admin Overview', href: '/admin/dashboard', icon: <Shield className="h-4 w-4" /> },
  { label: 'Public Jobs', href: '/jobs', icon: <Search className="h-4 w-4" /> },
];

export function PortalShell({
  allowedRoles,
  children,
}: {
  allowedRoles: Array<'CANDIDATE' | 'RECRUITER' | 'ADMIN'>;
  children: React.ReactNode;
}) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    } else if (!isLoading && user && !allowedRoles.includes(user.role)) {
      const target =
        user.role === 'RECRUITER'
          ? '/recruiter/dashboard'
          : user.role === 'ADMIN'
            ? '/admin/dashboard'
            : '/candidate/dashboard';
      router.replace(target);
    }
  }, [isLoading, user, allowedRoles, router]);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{
        items: Array<{ id: string; title: string; message: string; isRead: boolean; link?: string }>;
        unreadCount: number;
      }>('/notifications'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!user) return;
    const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const source = new EventSource(`${apiBase}/notifications/stream`, { withCredentials: true });

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { title?: string; message?: string };
        if (payload.title) {
          setLiveToast({ title: payload.title, message: payload.message ?? '' });
          setTimeout(() => setLiveToast(null), 5000);
        }
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    };

    return () => {
      source.close();
    };
  }, [user, queryClient]);

  if (isLoading || !user || !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const navItems =
    user.role === 'RECRUITER'
      ? RECRUITER_NAV
      : user.role === 'ADMIN'
        ? ADMIN_NAV
        : CANDIDATE_NAV;

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PATCH' });
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <Link href="/">
            <HireFlowLogo />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 rounded-lg bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <span className="mt-1 inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
              {user.role}
            </span>
          </div>
          <button
            onClick={() => void logout().then(() => router.push('/login'))}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm font-medium text-slate-500 lg:block">
            HireFlow AI Workspace
          </div>

          <div className="relative flex items-center gap-3">
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {(notifData?.unreadCount ?? 0) > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                  {notifData?.unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-semibold text-slate-900">Notifications</span>
                  <button
                    onClick={() => void markAllRead()}
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {notifData?.items?.length ? (
                    notifData.items.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          'rounded-lg p-2.5 text-xs',
                          n.isRead ? 'bg-white text-slate-600' : 'bg-indigo-50/70 text-slate-900',
                        )}
                      >
                        <p className="font-semibold">{n.title}</p>
                        <p className="mt-0.5 text-slate-600">{n.message}</p>
                      </div>
                    ))
                  ) : (
                    <p className="py-4 text-center text-xs text-slate-400">No notifications yet</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">{children}</main>

        {liveToast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-indigo-200 bg-white p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Live Notification
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{liveToast.title}</p>
                {liveToast.message && (
                  <p className="mt-0.5 text-xs text-slate-600">{liveToast.message}</p>
                )}
              </div>
              <button
                onClick={() => setLiveToast(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
