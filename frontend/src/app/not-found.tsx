import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-bold text-[#2C2C2A]">404</h1>
      <p className="text-[#6B6B66]">This page could not be found.</p>
      <Link href="/" className="text-[#2A5080] underline hover:text-[#1E3A5F]">
        Go back home
      </Link>
    </div>
  );
}
