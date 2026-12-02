import { SlayApp } from "@/components/slay-app";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Keep the 3D scene, task drafts, and check-in state mounted between pages.
  return (
    <>
      <SlayApp />
      {children}
    </>
  );
}
