"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabaseClient } from "@/lib/supabase";

function GoogleLogo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface GoogleSignInButtonProps {
  portal: "student" | "officer";
  onError: (msg: string | null) => void;
  disabled?: boolean;
}

export function GoogleSignInButton({
  portal,
  onError,
  disabled,
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = React.useState(false);

  async function handleGoogleClick() {
    onError(null);
    if (!supabaseClient) {
      onError(
        "Supabase Google Auth is not configured in frontend/.env.local."
      );
      return;
    }

    setLoading(true);
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?portal=${portal}`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) {
      setLoading(false);
      onError(error.message);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={disabled || loading}
      onClick={handleGoogleClick}
      className="w-full gap-2.5 border-ccis-ink/20 bg-white font-headline text-sm font-medium text-ccis-ink shadow-sm transition-all hover:border-ccis-orange/60 hover:bg-ccis-cream/35"
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-ccis-orange" />
          <span>Redirecting to Google...</span>
        </>
      ) : (
        <>
          <GoogleLogo className="h-4 w-4 shrink-0" />
          <span>
            {portal === "officer"
              ? "Sign in with Google (Admin / Officer)"
              : "Continue with Google"}
          </span>
        </>
      )}
    </Button>
  );
}
