'use client';

import { useAuth } from '@/lib/auth-context';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button, HireFlowLogo } from '../ui/primitives';

export function Navbar() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === 'RECRUITER'
      ? '/recruiter/dashboard'
      : user?.role === 'ADMIN'
        ? '/admin/dashboard'
        : '/candidate/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/">
          <HireFlowLogo />
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <Link href="/" className="hover:text-indigo-600">
            Home
          </Link>
          <Link href="/jobs" className="hover:text-indigo-600">
            Find Jobs
          </Link>
          <Link href="/#recruiters" className="hover:text-indigo-600">
            For Recruiters
          </Link>
          <Link href="/#features" className="hover:text-indigo-600">
            Features
          </Link>
          <Link href="/#pricing" className="hover:text-indigo-600">
            Pricing
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link href={dashboardHref}>
                <Button variant="outline" size="sm">
                  Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Login
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
            <Link href="/" onClick={() => setMobileOpen(false)}>
              Home
            </Link>
            <Link href="/jobs" onClick={() => setMobileOpen(false)}>
              Find Jobs
            </Link>
            <Link href="/#recruiters" onClick={() => setMobileOpen(false)}>
              For Recruiters
            </Link>
            <Link href="/#features" onClick={() => setMobileOpen(false)}>
              Features
            </Link>
            <Link href="/#pricing" onClick={() => setMobileOpen(false)}>
              Pricing
            </Link>
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
              {user ? (
                <Link href={dashboardHref} className="w-full">
                  <Button className="w-full" size="sm">
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login" className="w-1/2">
                    <Button variant="outline" className="w-full" size="sm">
                      Login
                    </Button>
                  </Link>
                  <Link href="/register" className="w-1/2">
                    <Button className="w-full" size="sm">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
