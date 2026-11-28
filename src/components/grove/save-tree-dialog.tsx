import { useEffect, useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

const GOOGLE_LOGO = (
  <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

// One small sheet for both "save my tree" and "restore on a new device". No passwords, ever.
export function SaveTreeDialog({ mode, onClose }: { mode: "save" | "restore" | null; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (mode) { setSent(false); setError(null); } }, [mode]);

  async function google() {
    setError(null); setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    setBusy(false);
    if (result.error) { setError("Google sign-in didn't finish. Please try again."); return; }
    if (!result.redirected) onClose();
  }
  async function magicLink(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError("Enter your email address."); return; }
    setError(null); setBusy(true);
    const { error: sendError } = await supabase.auth.signInWithOtp({ email: address, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (sendError) setError("Couldn't send the link just now. Please try again in a minute.");
    else setSent(true);
  }

  const restoring = mode === "restore";
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[calc(100vw-2rem)] border-border bg-card sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl font-medium">{restoring ? "Welcome back" : "Keep your tree safe"}</DialogTitle>
          <DialogDescription>{restoring ? "Sign in to bring your tree to this device." : "Save it to the cloud so it's never lost and grows on any device."}</DialogDescription>
        </DialogHeader>
        {sent ? (
          <div role="status" className="space-y-3 py-2">
            <Mail className="size-6 text-moss" aria-hidden="true" />
            <p className="text-sm leading-relaxed">Check your email. Open the link on this device to finish.</p>
            <Button variant="ghost" className="min-h-11 px-0 text-muted-foreground" onClick={() => setSent(false)}>Use a different email</Button>
          </div>
        ) : (
          <div className="space-y-5 pt-1">
            <button type="button" onClick={() => void google()} disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-md border border-[#8E918F] bg-[#131314] px-3 text-sm font-medium text-[#E3E3E3] disabled:opacity-60">
              {GOOGLE_LOGO}Continue with Google
            </button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <form onSubmit={magicLink} className="space-y-3">
              <label htmlFor="save-email" className="text-sm">Email</label>
              <Input id="save-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 bg-background text-base" placeholder="you@example.com" disabled={busy} />
              <Button type="submit" variant="secondary" className="min-h-11 w-full" disabled={busy}>{busy ? "Sending..." : "Email me a sign-in link"}</Button>
              <p className="text-xs text-muted-foreground">No password. We'll email you a one-tap link.</p>
            </form>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
