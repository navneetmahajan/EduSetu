'use client';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4">
      <h2 className="text-lg font-semibold text-[#C04420]">Something went wrong</h2>
      <p className="text-sm text-[#6B6B66]">{error.message}</p>
      <button
        onClick={reset}
        className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm text-white hover:bg-[#2A5080]"
      >
        Try again
      </button>
    </div>
  );
}
