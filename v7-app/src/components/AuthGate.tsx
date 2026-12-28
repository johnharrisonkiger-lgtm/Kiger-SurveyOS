import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { toPlainText } from "../lib/safeText";

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErrorMsg(toPlainText(error.message));
    setSubmitting(false);
  }

  if (loading) return <div className="p-6 text-sm">Checking session...</div>;
  if (!session) {
    return (
      <form onSubmit={handleSignIn} className="max-w-sm mx-auto mt-16 space-y-3">
        <h1 className="text-lg font-semibold">Kiger-SurveyOS Sign In</h1>
        <input type="email" autoComplete="off" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full border px-3 py-2 rounded" />
        <input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required className="w-full border px-3 py-2 rounded" />
        {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}
        <button type="submit" disabled={submitting} className="w-full py-2 rounded font-medium border">{submitting ? "Signing in..." : "Sign In"}</button>
      </form>
    );
  }
  return <>{children}</>;
}
