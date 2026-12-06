"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import { CcislsgCrest } from "@/components/ccislsg-crest";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { googleLoginRequest } from "@/lib/auth-api";
import { supabaseClient } from "@/lib/supabase";

function OAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const portalParam = searchParams.get("portal");
  const portal: "student" | "officer" =
    portalParam === "officer" ? "officer" : "student";
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      if (!supabaseClient) {
        if (mounted) setError("Supabase OAuth client is not configured.");
        return;
      }

      const { data, error: sessionErr } =
        await supabaseClient.auth.getSession();
      if (sessionErr || !data.session?.access_token) {
        if (mounted) {
          setError(
            sessionErr?.message ||
              "Could not retrieve Google OAuth session. Please sign in again."
          );
        }
        return;
      }

      try {
        await googleLoginRequest({
          portal,
          supabaseAccessToken: data.session.access_token,
        });
        if (mounted) router.replace("/dashboard");
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Google sign-in authorization failed."
          );
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [portal, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-ccis-cream/55 p-4">
      <Card className="w-full max-w-md border-ccis-ink/20 bg-ccis-paper text-center shadow-lg">
        <CardHeader className="items-center space-y-3 pb-3">
          <CcislsgCrest className="h-16 w-16" />
          <CardTitle className="font-display text-3xl text-ccis-ink">
            {error ? "Google Sign-In Notice" : "Completing Google Sign-In"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <>
              <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-left font-subtext text-xs text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              <Link
                href={portal === "officer" ? "/login/officer" : "/login"}
                className="inline-flex items-center gap-1.5 font-headline text-xs font-medium text-ccis-orange hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Return to {portal === "officer" ? "Officer" : "Student"} Sign In
              </Link>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 py-3">
              <Loader2 className="h-6 w-6 animate-spin text-ccis-orange" />
              <p className="font-subtext text-xs text-ccis-espresso">
                Verifying your Google account with CCISLSG Hub...
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-ccis-cream/55">
          <Loader2 className="h-6 w-6 animate-spin text-ccis-orange" />
        </div>
      }
    >
      <OAuthCallbackInner />
    </React.Suspense>
  );
}
