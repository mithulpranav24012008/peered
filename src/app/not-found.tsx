import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-6 py-16">
      <Brand />
      <h1 className="title-xl mt-4">This page does not exist.</h1>
      <p className="text-muted">The link may be old, or the kit may have been deleted.</p>
      <p lang="hi" className="text-muted">यह पृष्ठ मौजूद नहीं है। लिंक पुराना हो सकता है, या किट हटा दी गई होगी।</p>
      <p lang="ta" className="text-muted">இந்தப் பக்கம் இல்லை. இணைப்பு பழையதாக இருக்கலாம், அல்லது தொகுப்பு நீக்கப்பட்டிருக்கலாம்.</p>
      <Link href="/" className="btn btn-primary">Open the workspace</Link>
    </main>
  );
}
