interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}

/** Page title, written straight on the coloured background. */
export function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[clamp(2.4rem,5vw,3.75rem)] font-extrabold leading-[0.95]">{title}</h1>
        {subtitle && <p className="mt-3 max-w-xl text-lg">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
