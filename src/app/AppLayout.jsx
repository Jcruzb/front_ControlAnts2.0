
// Marco de las pantallas públicas (acceso y registro). El resto usa AppShell.
const AppLayout = ({ children }) => {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[radial-gradient(circle_at_top,_rgba(29,78,216,0.16),_transparent_22%),radial-gradient(circle_at_80%_10%,_rgba(16,185,129,0.12),_transparent_18%),linear-gradient(180deg,#0a0d12_0%,#06070a_100%)]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[linear-gradient(to_bottom,rgba(255,255,255,0.02),transparent_18%,transparent_82%,rgba(255,255,255,0.02))]" />

      <main className="relative mx-auto w-full min-w-0 max-w-[1600px] overflow-x-clip px-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))] pb-[calc(var(--safe-bottom)+2.5rem)] pt-6 sm:px-[max(1.5rem,var(--safe-left))] sm:pr-[max(1.5rem,var(--safe-right))] lg:px-[max(2rem,var(--safe-left))] lg:pr-[max(2rem,var(--safe-right))] xl:px-[max(2.5rem,var(--safe-left))] xl:pr-[max(2.5rem,var(--safe-right))]">
        {children}
      </main>
    </div>
  );
};

export default AppLayout;
