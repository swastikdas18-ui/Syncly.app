import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft, Lock } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — Syncly',
  description: 'Syncly privacy policy, tenant data isolation principles, and enterprise information handling standards.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200">
      <header className="h-16 border-b border-slate-800/80 px-4 sm:px-8 flex items-center justify-between bg-slate-950/80 backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Syncly Home</span>
        </Link>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>Security &amp; Privacy</span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-8 py-12 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs font-medium">
            <Lock className="w-3.5 h-3.5" />
            <span>Enterprise Data Handling Standard</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-100">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-400">
            Last updated: November 29, 2026. Effective for all registered Syncly organizations and users.
          </p>
        </div>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">1. Architectural Multi-Tenant Isolation</h2>
          <p>
            Syncly separates workspace data using PostgreSQL Row-Level Security (RLS), authenticated application routes, and workspace membership checks. These controls are designed to restrict users to the workspaces they are authorized to access. The effectiveness of these controls also depends on correct configuration and operation of the application and its hosting providers.
          </p>
          <p>
            We do not represent that any technical system can guarantee absolute prevention of unauthorized access. We maintain access controls intended to prevent cross-workspace data exposure and review issues reported to us.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">2. Information Collection and Use</h2>
          <p>
            When registering and using Syncly, we process:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li><strong className="text-slate-200">Account Information:</strong> Corporate email address, full name, profile information, and authentication/session information managed through Supabase Auth.</li>
            <li><strong className="text-slate-200">Workspace Content:</strong> Channel chat messages, feed posts, comments, reactions, and attachments uploaded by your organization&apos;s verified users.</li>
            <li><strong className="text-slate-200">Membership State:</strong> Roles, join requests, domain restrictions, and workspace preferences.</li>
            <li><strong className="text-slate-200">Contact Inquiries:</strong> Name, email address, subject, and message submitted through the public contact form.</li>
          </ul>
          <p>
            Syncly relies on service providers to operate the platform, including Supabase for authentication, database, and storage services, Vercel for application hosting, and Upstash for Redis-based services where configured. Those providers process information as needed to deliver their services under their respective terms and privacy materials.
          </p>
          <p>
            Contact form submissions are saved in a restricted database table. They are not available to anonymous or ordinary authenticated client sessions. Access is limited to trusted server-side operations.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">3. Media and Storage Security</h2>
          <p>
            Workspace media is stored in a private Supabase Storage bucket. Application download routes check the requesting user's access before returning a file. The bucket currently accepts JPEG, PNG, GIF, WebP, and PDF files up to 10 MB. Do not upload information you are not authorized to share.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">4. Data Ownership &amp; Retention</h2>
          <p>
            Workspace content is processed to provide the collaboration features requested by the organization. Workspace administrators can manage membership and content through the features made available to them. Account and workspace deletion, backups, and operational logs may be subject to technical, legal, and provider retention requirements. Specific retention periods should be confirmed with the service operator before relying on a deletion request.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">5. Contact &amp; Inquiries</h2>
          <p>
            For privacy inquiries, audit requirements, or data export requests, please contact your organization administrator or submit a message through the{' '}
            <Link href="/contact" className="text-indigo-400 hover:text-indigo-300 font-medium underline">
              Syncly Support
            </Link>.
          </p>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-4 sm:px-8 text-center text-xs text-slate-500">
        <p>&copy; {new Date().getFullYear()} Syncly.app. Enterprise Communication Platform.</p>
      </footer>
    </div>
  );
}
