import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Car, Check, Loader2, ShieldCheck, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Header, TestModeBanner } from "@/components/Layout";
import { useSeo } from "@/lib/seo";
import { getRouteMeta } from "@/data/routeMeta";

interface AuthorizationDetails {
  client?: { name?: string; redirect_uri?: string; redirect_uris?: string[] } | null;
  redirect_url?: string;
  redirect_to?: string;
  scope?: string;
  scopes?: string[];
}

interface OAuthResult {
  data: AuthorizationDetails | null;
  error: { message: string } | null;
}

interface OAuthApi {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
}

const oauthApi = () => (supabase.auth as unknown as { oauth?: OAuthApi }).oauth;

function scopeLabel(scope: string): string {
  if (scope === "openid") return "Confirm your Valu8 account";
  if (scope === "email") return "Share your email address";
  if (scope === "profile") return "Share your basic profile";
  return `Additional permission requested: ${scope}`;
}

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);

  useSeo(getRouteMeta("/.lovable/oauth/consent"));

  useEffect(() => {
    let active = true;
    if (!authorizationId) {
      setError("This connection request is missing its authorization reference. Ask the app you are connecting to start again.");
      return;
    }
    if (authLoading) return;
    if (!user) {
      const next = window.location.pathname + window.location.search + window.location.hash;
      navigate(`/auth?next=${encodeURIComponent(next)}`, { replace: true });
      return;
    }
    const oauth = oauthApi();
    if (!oauth) {
      setError("This app cannot load connection requests yet. Please try again later.");
      return;
    }
    void oauth.getAuthorizationDetails(authorizationId).then(({ data, error: requestError }) => {
      if (!active) return;
      if (requestError) {
        setError(requestError.message);
        return;
      }
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) {
        window.location.replace(immediate);
        return;
      }
      if (!data) {
        setError("The connection request could not be loaded. Ask the app you are connecting to start again.");
        return;
      }
      setDetails(data);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : "The connection request could not be loaded.");
    });
    return () => { active = false; };
  }, [authorizationId, authLoading, user, navigate]);

  async function decide(approve: boolean) {
    if (!authorizationId || busy) return;
    const oauth = oauthApi();
    if (!oauth) {
      setError("This app cannot update connection requests yet. Please try again later.");
      return;
    }
    setBusy(approve ? "approve" : "deny");
    setError(null);
    try {
      const { data, error: decisionError } = approve
        ? await oauth.approveAuthorization(authorizationId)
        : await oauth.denyAuthorization(authorizationId);
      if (decisionError) {
        setError(decisionError.message);
        setBusy(null);
        return;
      }
      const target = data?.redirect_url ?? data?.redirect_to;
      if (!target) {
        setError("The connecting app did not provide a return address. Please start the connection again.");
        setBusy(null);
        return;
      }
      window.location.assign(target);
    } catch (decisionError: unknown) {
      setError(decisionError instanceof Error ? decisionError.message : "The connection could not be updated.");
      setBusy(null);
    }
  }

  const clientName = details?.client?.name ?? "the connecting app";
  const redirectUri = details?.client?.redirect_uri ?? details?.client?.redirect_uris?.[0] ?? null;
  const scopes = details?.scopes ?? details?.scope?.split(/\s+/).filter(Boolean) ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner />
      <Header />
      <main id="main" className="flex-1 grid place-items-center px-4 py-10 hero-glow">
        <Card className="w-full max-w-lg premium-card">
          <CardHeader className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center">
                <Car className="h-5 w-5" aria-hidden />
              </div>
              <div className="h-px flex-1 bg-border" />
              <ShieldCheck className="h-6 w-6 text-primary" aria-hidden />
            </div>
            <div>
              <CardTitle className="text-2xl leading-tight">Connect {clientName} to Valu8</CardTitle>
              <CardDescription className="mt-2">
                Review this request before allowing the app to use Valu8 as you.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {error ? (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
                <p className="font-medium">This connection request could not be completed.</p>
                <p className="mt-1 text-muted-foreground">{error}</p>
              </div>
            ) : !details || authLoading || !user ? (
              <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading connection request…
              </div>
            ) : (
              <div className="space-y-6">
                <div className="text-sm">
                  <p><span className="text-muted-foreground">Signed in as </span><strong>{user.email ?? "your Valu8 account"}</strong></p>
                  {redirectUri && <p className="mt-2 break-all"><span className="text-muted-foreground">Returns to </span><strong>{redirectUri}</strong></p>}
                </div>

                <div className="rounded-xl border bg-muted/30 p-4">
                  <p className="text-sm font-medium">This lets {clientName} use Valu8 as you.</p>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <li className="flex gap-2"><Check className="h-4 w-4 mt-0.5 shrink-0 text-primary" aria-hidden /> Read your saved valuations</li>
                    <li className="flex gap-2"><Check className="h-4 w-4 mt-0.5 shrink-0 text-primary" aria-hidden /> Read private-sale estimates and DVSA MOT summaries</li>
                    {scopes.map((scope) => <li key={scope} className="flex gap-2"><Check className="h-4 w-4 mt-0.5 shrink-0 text-primary" aria-hidden /> {scopeLabel(scope)}</li>)}
                  </ul>
                  <p className="mt-4 text-xs text-muted-foreground">This does not bypass Valu8's account permissions or backend policies.</p>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
                  <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void decide(false)}>
                    <X className="h-4 w-4" aria-hidden /> {busy === "deny" ? "Cancelling…" : "Cancel connection"}
                  </Button>
                  <Button type="button" variant="hero" disabled={busy !== null} onClick={() => void decide(true)}>
                    {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                    {busy === "approve" ? "Approving…" : "Approve connection"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
