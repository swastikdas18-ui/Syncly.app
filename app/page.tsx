import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  MessageSquareText,
  Newspaper,
  Search,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';

const workspaceAreas = [
  {
    number: '01',
    title: 'Company updates',
    detail: 'Share announcements, progress and decisions in a feed your whole workspace can follow.',
    icon: Newspaper,
  },
  {
    number: '02',
    title: 'Team channels',
    detail: 'Keep everyday conversations grouped by team and topic, with messages that stay available.',
    icon: MessageSquareText,
  },
  {
    number: '03',
    title: 'People and membership',
    detail: 'Find colleagues, understand workspace roles and manage who belongs in each organization.',
    icon: UsersRound,
  },
  {
    number: '04',
    title: 'Shared events',
    detail: 'Give the team one place to see the dates and events that matter to its workspace.',
    icon: CalendarDays,
  },
];

const productNavigation = [
  { label: 'Feed', description: 'Updates and announcements', icon: Newspaper },
  { label: 'Channels', description: 'Team conversations', icon: MessageSquareText },
  { label: 'People', description: 'Members and roles', icon: UsersRound },
  { label: 'Explore', description: 'Discover workspaces', icon: Search },
];

export default function RootLandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#0b1011] text-[#edf1ec] selection:bg-[#bfd1a7]/30 selection:text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
          <Link href="/" aria-label="Syncly home" className="group flex items-center gap-3">
            <span className="relative flex h-9 w-9 items-center justify-center">
              <span className="absolute left-[5px] top-[5px] h-5 w-5 rounded-[5px] border border-[#c3d5ad]" />
              <span className="absolute bottom-[5px] right-[5px] h-5 w-5 rounded-[5px] bg-[#c3d5ad]" />
            </span>
            <span className="text-[22px] font-semibold tracking-[-0.06em] text-white">syncly</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-[13px] text-[#a8b2ad] md:flex">
            <Link href="#product" className="transition-colors hover:text-white">Product</Link>
            <Link href="#workspaces" className="transition-colors hover:text-white">Workspaces</Link>
            <Link href="/privacy" className="transition-colors hover:text-white">Privacy</Link>
            <Link href="/contact" className="transition-colors hover:text-white">Contact</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden px-2 py-2 text-[13px] font-medium text-[#c1cac4] transition-colors hover:text-white sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-md bg-[#c7d8b2] px-4 py-2.5 text-[13px] font-semibold text-[#182018] transition-colors hover:bg-[#d8e6c8]"
            >
              Create workspace
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-16 lg:px-12 lg:pb-28 lg:pt-24">
        <div className="max-w-[640px]">
          <div className="mb-8 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#b9c9aa]">
            <span className="h-px w-8 bg-[#b9c9aa]" />
            Communication for the workday
          </div>

          <h1 className="max-w-[650px] font-serif text-[48px] font-normal leading-[1.08] tracking-[-0.045em] text-[#f0f2ec] sm:text-[60px] lg:text-[68px]">
            Keep the work moving.
            <span className="mt-1 block text-[#b8c6b8]">Keep everyone in the loop.</span>
          </h1>

          <p className="mt-8 max-w-[520px] text-[16px] leading-8 text-[#a9b4ae] sm:text-[17px]">
            Syncly brings company updates, team conversations and people into one organized workspace — so your team knows where to go and where things stand.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-md bg-[#c7d8b2] px-6 text-sm font-semibold text-[#182018] transition-colors hover:bg-[#d8e6c8]"
            >
              Start a workspace
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/20 px-6 text-sm font-medium text-[#e4e9e3] transition-colors hover:border-white/40 hover:bg-white/[0.04]"
            >
              Sign in to Syncly
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/10 pt-5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#79867e]">
            <span>Organization workspaces</span>
            <span className="h-1 w-1 rounded-full bg-[#82917f]" />
            <span>Team communication</span>
            <span className="h-1 w-1 rounded-full bg-[#82917f]" />
            <span>Member-based access</span>
          </div>
        </div>

        <div id="product" className="relative mx-auto w-full max-w-[590px] lg:ml-auto">
          <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full border border-[#b7c7aa]/10" aria-hidden="true" />
          <div className="absolute -bottom-8 -left-8 h-28 w-28 rounded-full border border-[#b7c7aa]/10" aria-hidden="true" />

          <div className="relative border border-white/15 bg-[#111819] shadow-[0_32px_90px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-[#c7d8b2]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d5ddd5]">Inside a workspace</span>
              </div>
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#718078]">Product structure</span>
            </div>

            <div className="grid min-h-[360px] grid-cols-[124px_1fr] sm:grid-cols-[160px_1fr]">
              <aside className="border-r border-white/10 px-3 py-5 sm:px-4">
                <p className="mb-4 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#718078]">Workspace</p>
                <div className="space-y-1">
                  {productNavigation.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className={`flex items-center gap-2 rounded px-2 py-2.5 ${index === 0 ? 'bg-[#c7d8b2]/10 text-[#d8e5cc]' : 'text-[#839088]'}`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                        <span className="text-[11px] font-medium">{item.label}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-8 border-t border-white/10 pt-4">
                  <p className="px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#718078]">Your space</p>
                  <div className="mt-3 flex items-center gap-2 px-2 text-[10px] text-[#9aa79f]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#b8c9aa]" />
                    Membership-based
                  </div>
                </div>
              </aside>

              <div className="px-5 py-6 sm:px-7">
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#9eaf9b]">A place for each part of the work</p>
                <h2 className="mt-3 max-w-[280px] font-serif text-[28px] leading-[1.15] tracking-[-0.03em] text-[#eff2eb] sm:text-[32px]">
                  Clear spaces. Fewer lost conversations.
                </h2>
                <div className="mt-7 space-y-0">
                  {productNavigation.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label} className="flex items-center gap-3 border-t border-white/10 py-3.5">
                        <span className="flex h-8 w-8 items-center justify-center border border-white/10 text-[#b9c9aa]">
                          <Icon className="h-4 w-4" strokeWidth={1.6} />
                        </span>
                        <div>
                          <p className="text-[12px] font-medium text-[#e2e8e1]">{item.label}</p>
                          <p className="mt-0.5 text-[10px] text-[#7f8c84]">{item.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5 sm:px-6">
              <span className="text-[9px] uppercase tracking-[0.15em] text-[#7d8a82]">Designed around your organization</span>
              <span className="text-[10px] font-medium text-[#bfceb4]">One connected workspace</span>
            </div>
          </div>
          <p className="relative mt-4 text-right text-[10px] tracking-[0.08em] text-[#66756b]">A simple view of how Syncly is organized</p>
        </div>
      </section>

      <section id="workspaces" className="border-y border-white/10 bg-[#0e1516]">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#b9c9aa]">Built for everyday collaboration</p>
              <h2 className="mt-5 max-w-[390px] font-serif text-[36px] leading-[1.12] tracking-[-0.035em] text-[#eff2eb] sm:text-[42px]">
                The work has different parts. Your team shouldn't need different places for all of them.
              </h2>
            </div>
            <div className="grid gap-x-10 sm:grid-cols-2">
              {workspaceAreas.map((area) => {
                const Icon = area.icon;
                return (
                  <article key={area.number} className="border-t border-white/15 py-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium tracking-[0.18em] text-[#7f8c84]">{area.number}</span>
                      <Icon className="h-4 w-4 text-[#b9c9aa]" strokeWidth={1.6} />
                    </div>
                    <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.02em] text-[#e7ece5]">{area.title}</h3>
                    <p className="mt-2 max-w-[310px] text-[13px] leading-6 text-[#9aa79f]">{area.detail}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col gap-7 px-5 py-16 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:py-20">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#b9c9aa]">Start with your organization</p>
          <h2 className="mt-4 max-w-[620px] font-serif text-[38px] leading-[1.1] tracking-[-0.04em] text-[#eff2eb] sm:text-[48px]">
            Give your team a shared place to stay in sync.
          </h2>
          <p className="mt-4 max-w-[520px] text-sm leading-7 text-[#9aa79f]">
            Create a workspace, set its membership rules and bring your team's communication together.
          </p>
        </div>
        <Link
          href="/register"
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 self-start rounded-md bg-[#c7d8b2] px-6 text-sm font-semibold text-[#182018] transition-colors hover:bg-[#d8e6c8] lg:self-auto"
        >
          Create your workspace
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.8} />
        </Link>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-7 text-[11px] text-[#7f8c84] sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
          <div className="flex items-center gap-3">
            <span className="text-base font-semibold tracking-[-0.06em] text-[#dfe6dc]">syncly</span>
            <span className="hidden h-3 w-px bg-white/15 sm:block" />
            <span>Communication, organized around your team.</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3">
            <Link href="/privacy" className="transition-colors hover:text-white">Privacy</Link>
            <Link href="/terms" className="transition-colors hover:text-white">Terms</Link>
            <Link href="/contact" className="transition-colors hover:text-white">Contact</Link>
            <Link href="/login" className="transition-colors hover:text-white">Sign in</Link>
            <span>© {new Date().getFullYear()} Syncly</span>
          </nav>
        </div>
      </footer>
    </main>
  );
}
