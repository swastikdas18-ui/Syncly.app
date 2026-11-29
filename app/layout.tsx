import type { Metadata, Viewport } from 'next';
import React from 'react';
import '@/src/index.css';
import { AuthProvider } from '@/lib/context/AuthContext';
import { WorkspaceProvider } from '@/lib/context/WorkspaceContext';

export const metadata: Metadata = {
  title: 'Syncly — Communication organized around your team',
  description: 'Bring company updates, team conversations, people and shared events into one organized workspace with Syncly.',
  openGraph: {
    title: 'Syncly — Communication organized around your team',
    description: 'Bring company updates, team conversations, people and shared events into one organized workspace with Syncly.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b1011',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-dvh bg-slate-950 text-slate-100 antialiased font-sans selection:bg-indigo-500/30 selection:text-indigo-200 overflow-x-hidden">
        <AuthProvider>
          <WorkspaceProvider>
            {children}
          </WorkspaceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
