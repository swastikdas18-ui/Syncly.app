import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, FileText, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — Syncly',
  description: 'Syncly terms of service and acceptable use policy for corporate organizations and enterprise workspaces.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200">
      <header className="h-16 border-b border-slate-800/80 px-4 sm:px-8 flex items-center justify-between bg-slate-950/80 backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Syncly Home</span>
        </Link>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <FileText className="w-4 h-4 text-indigo-400" />
          <span>Terms &amp; Compliance</span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-8 py-12 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Service Agreement</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-100">
            Terms of Service
          </h1>
          <p className="text-sm text-slate-400">
            Last updated: November 29, 2026. Governing all organizational access and use of Syncly.
          </p>
        </div>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">1. Acceptance of Terms</h2>
          <p>
            By registering an account, creating or joining a workspace on Syncly, you and your organization agree to comply with and be bound by these Terms of Service and our Acceptable Use Policy.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">2. Organization and Workspace Administration</h2>
          <p>
            Each workspace is provisioned under administrative oversight. Workspace Owners and Administrators maintain authority to manage memberships, configure domain restrictions, approve join requests, and moderate organizational communications. Users must provide accurate account information and comply with the workspace access and domain rules configured by their organization.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">3. Acceptable Use and Security</h2>
          <p>
            Users agree not to:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li>Attempt to bypass or probe multi-tenant boundaries, Row-Level Security policies, or authentication barriers.</li>
            <li>Upload malicious code, harmful payloads, or unauthorized media.</li>
            <li>Misrepresent corporate identity, impersonate colleagues, or falsify email domain ownership.</li>
            <li>Interfere with real-time websocket delivery, messaging infrastructure, or service availability.</li>
          </ul>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">4. Availability &amp; Service Level</h2>
          <p>
            The service is provided on an as-available basis. Planned maintenance, failures of third-party infrastructure, network interruptions, or other events may affect availability. No uptime commitment or service-level guarantee applies unless Syncly and the customer agree to one in a separate written agreement.
          </p>
        </section>

        <section className="space-y-4 text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-6">
          <h2 className="text-lg font-bold text-slate-100">5. Termination</h2>
          <p>
            Administrators may deactivate workspace memberships at their discretion. Syncly reserves the right to suspend accounts or tenants found violating platform security or acceptable use terms.
          </p>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-4 sm:px-8 text-center text-xs text-slate-500">
        <p>&copy; {new Date().getFullYear()} Syncly.app. Enterprise Communication Platform.</p>
      </footer>
    </div>
  );
}
