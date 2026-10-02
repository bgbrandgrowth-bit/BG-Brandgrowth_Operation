import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Extra className for the wrapping header element */
  className?: string;
};

/**
 * Compact page header — optimised for the admin area where the
 * AdminTopNav already takes vertical space.  Uses smaller text
 * and tighter padding than the legacy `px-6 py-4` design.
 */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <header className={`border-b bg-card px-4 md:px-6 py-2.5 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-base md:text-lg font-bold leading-tight truncate">{title}</h1>
          {description && (
            <p className="text-xs text-muted-foreground leading-snug mt-0.5 truncate">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>
        )}
      </div>
    </header>
  );
}
