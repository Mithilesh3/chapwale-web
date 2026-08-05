"use client";

type AuthLoadingSpinnerProps = {
  label?: string;
};

export default function AuthLoadingSpinner({ label = "Checking admin session..." }: AuthLoadingSpinnerProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-16">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-[#121212] px-8 py-7 text-center shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
        <span
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-[#FF6B00]"
        />
        <p className="text-sm font-medium text-white/85">{label}</p>
      </div>
    </div>
  );
}
