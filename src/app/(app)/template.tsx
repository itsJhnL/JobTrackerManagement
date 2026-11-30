/**
 * A template re-mounts on every navigation (a layout does not), which is what
 * lets each page play the short enter animation. The wrapper keeps the same
 * flex column and gap the layout gives its content.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter flex min-w-0 flex-1 flex-col gap-6">{children}</div>;
}
