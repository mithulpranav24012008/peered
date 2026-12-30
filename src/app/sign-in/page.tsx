import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentTeacher } from "@/lib/auth/current";
import { teacherExists } from "@/lib/profile";
import { Brand } from "@/components/brand";
import { SignIn } from "@/components/sign-in";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Sign in · PeerED",
};

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function SignInPage() {
  const teacher = await currentTeacher();
  if (teacher && (await teacherExists(teacher.id))) redirect("/");
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 sm:px-8">
      <header className="flex h-16 items-center justify-between gap-3">
        <Brand />
        <ThemeToggle />
      </header>
      <SignIn />
      <footer className="py-6 text-sm text-muted">
        PeerED, a Render Nest product ·{" "}
        <Link href="/about" className="link">
          About
        </Link>
      </footer>
    </div>
  );
}
