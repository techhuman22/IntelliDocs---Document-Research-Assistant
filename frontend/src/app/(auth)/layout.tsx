import { Backdrop } from "@/components/layout/Backdrop";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-section="documents" className="shell min-h-dvh">
      <Backdrop section="documents" />
      {children}
    </div>
  );
}
