import { AppShell } from '@/components/layout/AppShell';

export const metadata = {
  title: 'Design tokens — Wild Atlas',
  description: 'The locked palette, type scale and spacing for the Wild Atlas interface.',
};

const colors = [
  ['Background', '--color-background', '#faf8f4', 'Page ground'],
  ['Foreground', '--color-foreground', '#181917', 'Primary text'],
  ['Primary', '--color-primary', '#153e31', 'Deep Western Ghats green'],
  ['Accent', '--color-accent', '#1e4e3f', 'Hover and emphasis'],
  ['Terracotta', '--color-terracotta', '#c45a28', 'Warning and field notes'],
  ['Exploration', '--color-exploration', '#e87947', 'Discovery CTA'],
  ['Sage wash', '--color-sage-wash', '#e1ede7', 'Selected state'],
  ['Secondary', '--color-secondary', '#f2efe9', 'Paper panel'],
  ['Border', '--color-border', '#e6e1d8', 'Hairline'],
  ['Card', '--color-card', '#ffffff', 'Reading surface'],
  ['Muted text', '--color-muted-foreground', '#525650', 'Secondary copy'],
  ['Destructive', '--color-destructive', '#c53924', 'Errors and offline'],
];

const type = [
  ['Display', 'Fraunces', 'font-display', 'Headlines and dossier titles'],
  ['Sans', 'Inter', 'font-sans', 'Interface and body copy'],
  ['Mono', 'JetBrains Mono', 'font-mono', 'Labels, counts, references'],
  ['Tamil', 'Noto Sans Tamil', 'font-tamil', 'Tamil copy and toponyms'],
];

const spacing = [4, 8, 12, 16, 24, 32, 48, 64, 96];

export default function DesignTokensPage() {
  return (
    <AppShell>
      <div className="atlas-container py-12 md:py-16 space-y-12">
        <header className="space-y-3 max-w-[760px]">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#525650]">
            Gate 0 · token sheet · locked 27 November 2026
          </p>
          <h1 className="font-display text-[38px] md:text-[50px] font-semibold leading-[1.05] tracking-[-0.03em] text-[#181917]">
            One palette, one type scale, no second design system.
          </h1>
          <p className="text-[15px] leading-[1.7] text-[#41453f]">
            These values come from <code className="font-mono text-[13px]">app/globals.css</code> and
            are the source of truth for every screen. Tailwind is the utility layer, not a separate
            token set.
          </p>
        </header>

        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2">
            <h2 className="font-display text-[24px] font-semibold text-[#181917]">Colour</h2>
            <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">12 tokens</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {colors.map(([name, token, hex, use]) => (
              <div
                key={token}
                className="bg-white border border-[#e6e1d8] rounded-[12px] overflow-hidden atlas-shadow-sm"
              >
                <div className="h-16" style={{ backgroundColor: hex }} aria-hidden="true" />
                <div className="p-4 space-y-1">
                  <p className="text-[13.5px] font-semibold text-[#181917]">{name}</p>
                  <p className="font-mono text-[10.5px] text-[#525650]">{hex}</p>
                  <p className="font-mono text-[10px] text-[#7d8179]">{token}</p>
                  <p className="text-[12px] text-[#525650] pt-1">{use}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2">
            <h2 className="font-display text-[24px] font-semibold text-[#181917]">Type</h2>
            <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">4 families</span>
          </div>
          <div className="space-y-2">
            {type.map(([name, family, className, use]) => (
              <div
                key={family}
                className="bg-white border border-[#e6e1d8] rounded-[12px] p-5 flex flex-wrap items-baseline justify-between gap-3"
              >
                <div className={className}>
                  <p className="text-[26px] font-semibold text-[#181917]">{name} 26 / 600</p>
                  <p className="text-[13px] text-[#525650]">{use}</p>
                </div>
                <p className="font-mono text-[10.5px] text-[#7d8179]">
                  {className} · {family}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2">
            <h2 className="font-display text-[24px] font-semibold text-[#181917]">Spacing</h2>
            <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">4 px base</span>
          </div>
          <div className="bg-white border border-[#e6e1d8] rounded-[12px] p-5 flex flex-wrap items-end gap-4">
            {spacing.map((value) => (
              <div key={value} className="space-y-1">
                <div
                  className="bg-[#153e31] rounded-[3px]"
                  style={{ width: value, height: value }}
                  aria-hidden="true"
                />
                <p className="font-mono text-[10px] text-[#525650] text-center">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="bg-white border border-[#e6e1d8] rounded-[12px] p-5 space-y-2">
            <p className="font-mono text-[10px] uppercase text-[#7d8179]">Radius</p>
            <div className="flex items-end gap-3">
              {[
                ['sm', '6px'],
                ['md', '10px'],
                ['lg', '16px'],
                ['pill', '999px'],
              ].map(([name, radius]) => (
                <div key={name} className="space-y-1">
                  <div
                    className="size-14 bg-[#e1ede7] border border-[#b9d6c8]"
                    style={{ borderRadius: radius }}
                    aria-hidden="true"
                  />
                  <p className="font-mono text-[10px] text-[#525650]">{name}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-[#153e31] text-[#faf8f4] rounded-[12px] p-5 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#a7dfbe]">
              Non-negotiables
            </p>
            <ul className="space-y-1.5 text-[13px] leading-[1.55] text-[#d7e6de]">
              <li>No pure black. No pure white page ground.</li>
              <li>Terracotta is a signal, never decoration.</li>
              <li>Tamil gets its own line height and family.</li>
              <li>Every number is tabular.</li>
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
