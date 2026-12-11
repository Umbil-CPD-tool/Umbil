// src/app/auth/page.tsx
"use client";

import { useEffect, useState, Suspense } from "react";
import { supabase } from "@/lib/supabase";
import { acquisitionAuthMetadata, readAcquisition } from "@/lib/acquisition";
import { isActivationDeviceId } from "@/lib/analytics/activationEvents";
import { trackActivationEvent } from "@/lib/analytics/trackActivationClient";
import { peekPendingQuestion } from "@/lib/pendingQuestion";
import { safeInternalPath } from "@/lib/security";
import { getDeviceId } from "@/lib/store/usage";
import { STUDENT_PRO_OFFER } from "@umbil/shared";
import {
  signupMetadataFromClinicalProfile,
  validateSignupClinicalProfile,
} from "@/lib/clinicalProfile";
import ClinicalProfileFields from "@/components/ClinicalProfileFields";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { AuthError, EmailOtpType } from "@supabase/supabase-js";

// Separate component for SearchParams to play nice with Next.js Suspense boundaries
function AuthContent() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [grade, setGrade] = useState("");
  const [nation, setNation] = useState("");
  const [workplaceSetting, setWorkplaceSetting] = useState("");
  
  // --- Sign Up State ---
  const [fullName, setFullName] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  
  // --- OTP & Verification State ---
  const [otp, setOtp] = useState("");
  const [showVerify, setShowVerify] = useState(false);
  const [verifyType, setVerifyType] = useState<EmailOtpType | null>(null);

  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signIn" | "signUp" | "forgotPassword">(
    searchParams.get("mode") === "signup" ? "signUp" : "signIn"
  );
  
  // --- Cooldown State ---
  const [cooldown, setCooldown] = useState(0);
  const savedQuestion = showVerify ? peekPendingQuestion() : null;

  useEffect(() => {
    if (mode !== "signUp" || showVerify) return;
    trackActivationEvent("signup_form_opened");
  }, [mode, showVerify]);

  // Only same-origin relative paths (next or redirect, e.g. /settings, /pro)
  const redirectTarget = safeInternalPath(
    searchParams.get("next") || searchParams.get("redirect"),
    "/dashboard"
  );

  // Redirect user if already signed in
  useEffect(() => {
    const go = (hasSession: boolean) => {
      if (!hasSession) return;
      sessionStorage.setItem("justLoggedIn", "true");
      router.refresh();
      router.replace(redirectTarget);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      go(!!session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || (event === "INITIAL_SESSION" && session)) {
        go(true);
      }
    });
    return () => sub?.subscription.unsubscribe();
  }, [router, redirectTarget]);

  // --- Cooldown Timer Effect ---
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // --- Sign In / Sign Up Handler
  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      setMsg("Please enter both email and password.");
      return;
    }

    if (mode === "signUp") {
        if (!fullName.trim()) {
            setMsg("Please enter your full name.");
            return;
        }
        if (!agreedToTerms) {
            setMsg("You must agree to the Terms and Conditions to create an account.");
            return;
        }
        const clinicalError = validateSignupClinicalProfile({ grade });
        if (clinicalError) {
            setMsg(clinicalError);
            return;
        }
    }

    if (mode === "signUp" && cooldown > 0) {
      setMsg(`Please wait ${cooldown}s before trying again.`);
      return;
    }

    setSending(true);
    setMsg(null);

    let error: AuthError | null = null;

    if (mode === "signIn") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      error = signInError;

      if (!signInError) {
        sessionStorage.setItem("justLoggedIn", "true");
        router.refresh();
        router.push(redirectTarget);
        return;
      }

    } else if (mode === "signUp") {
      const acquisition = readAcquisition();
      const clinical = signupMetadataFromClinicalProfile({
        grade,
        nation,
        workplace_setting: workplaceSetting,
      });
      const deviceId = getDeviceId();
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(), 
            ...clinical,
            ...(isActivationDeviceId(deviceId) ? { activation_device_id: deviceId } : {}),
            ...(acquisition ? acquisitionAuthMetadata(acquisition) : {}),
          },
        },
      });
      error = signUpError;

      if (!signUpError) {
        trackActivationEvent("signup_submitted");
        setVerifyType("signup");
        setShowVerify(true);
        setMsg("✅ Account created! Please check your email for the 6-digit code.");
        setSending(false);
        setCooldown(60); 
        return;
      }
    }

    setSending(false);

    if (error) {
      if (error.status === 429) {
        setMsg("⚠️ Too many requests. Please wait a minute before trying again.");
        setCooldown(60);
      } else if (error.message.includes("already registered")) {
        setMsg("⚠️ This email is already registered. Please Sign In.");
        setMode("signIn");
      } else {
        setMsg(`⚠️ ${error.message}`);
      }
    }
  };

  // --- FORGOT PASSWORD HANDLER
  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setMsg("Please enter your email address above.");
      return;
    }

    if (cooldown > 0) {
      setMsg(`Please wait ${cooldown}s before sending another code.`);
      return;
    }

    setSending(true);
    setMsg(null);

    const { error } = await supabase.auth.signInWithOtp({
      email,
    });

    setSending(false);

    if (error) {
      if (error.status === 429) {
        setMsg("⚠️ Rate limit reached. Please wait 60s.");
        setCooldown(60);
      } else {
        setMsg(`⚠️ ${error.message}`);
      }
    } else {
      setVerifyType("recovery");
      setShowVerify(true);
      setMsg("✅ Code sent! Check your email and enter the code below.");
      setCooldown(60); 
    }
  };

  // --- RESEND CODE HANDLER ---
  const handleResend = async () => {
    if (cooldown > 0) return;

    setSending(true);
    setMsg(null);
    let error: AuthError | null = null;

    if (verifyType === "signup") {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email,
      });
      error = resendError;
    } else {
      const { error: resendError } = await supabase.auth.signInWithOtp({
        email,
      });
      error = resendError;
    }

    setSending(false);

    if (error) {
      if (error.status === 429) {
        setMsg("⚠️ Please wait a moment before resending.");
        setCooldown(60);
      } else {
        setMsg(`⚠️ ${error.message}`);
      }
    } else {
      setMsg("✅ Code resent! Please check your email.");
      setCooldown(60);
    }
  };

  // --- VERIFY CODE HANDLER
  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setMsg("Please enter the 6-digit code.");
      return;
    }
    setSending(true);
    setMsg(null);

    const typeToUse = verifyType === "signup" ? "signup" : "email"; 

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: typeToUse,
    });

    if (error) {
      setSending(false);
      setMsg(`⚠️ ${error.message}`);
    } else {
      if (verifyType === "signup") trackActivationEvent("signup_verified");
      setMsg("✅ Verified! Signing you in...");
      // onAuthStateChange will handle the redirect
    }
  };

  const isForgot = mode === "forgotPassword";
  
  let title = "Sign in to Umbil";
  if (showVerify) title = "Verify Email";
  else if (mode === "signUp") title = "Create Account";
  else if (mode === "forgotPassword") title = "Reset Password";

  return (
    <div className="container">
      <h2>{title}</h2>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card__body">
          
          {showVerify ? (
            <>
              <div style={{ margin: "12px 0", textAlign: "center", opacity: 0.8 }}>
                We sent a code to <strong>{email}</strong>.<br/>
                <span style={{ fontSize: '0.85rem', color: 'var(--umbil-brand-teal)' }}>
                  (Please check your Junk folder if it doesn't appear)
                </span>
                {savedQuestion ? (
                  <p style={{ margin: "12px 0 0", fontSize: "0.9rem", lineHeight: 1.45 }}>
                    Your question is saved on this browser. Enter the code and it will be waiting in the ask box.
                  </p>
                ) : null}
              </div>

              <div className="form-group">
                <label className="form-label">Verification Code</label>
                <input
                  className="form-control"
                  type="text"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.trim())}
                  disabled={sending}
                  style={{ letterSpacing: '2px', fontSize: '1.2rem', textAlign: 'center' }}
                />
              </div>

              <div className="flex justify-end mt-4" style={{ alignItems: 'center' }}>
                <button
                  className="btn btn--secondary"
                  onClick={handleResend}
                  disabled={sending || cooldown > 0}
                  style={{ marginRight: 'auto', fontSize: '0.9rem', padding: '8px 12px' }}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
                </button>

                <button
                  className="btn btn--secondary"
                  onClick={() => { setShowVerify(false); setMsg(null); }}
                  style={{ marginRight: 8 }}
                  disabled={sending}
                >
                  Back
                </button>
                <button
                  className="btn btn--primary"
                  onClick={handleVerifyOtp}
                  disabled={sending || otp.length < 6}
                >
                  {sending ? "Verifying..." : savedQuestion ? "Continue to my question" : "Verify Code"}
                </button>
              </div>
            </>
          ) : (
            <>
              {!isForgot && (
                <div style={{ margin: "12px 0", opacity: 0.8, textAlign: "center" }}>
                  {mode === "signUp"
                    ? STUDENT_PRO_OFFER
                    : "Continue with your email and password"}
                </div>
              )}

              {mode === "signUp" && (
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="form-control"
                    type="text"
                    placeholder="e.g., John Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={sending}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="form-control"
                  type="email"
                  placeholder={mode === "signUp" ? "e.g. name@university.ac.uk" : "e.g., your.email@nhs.net"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sending}
                />
              </div>

              {mode === "signUp" && (
                <ClinicalProfileFields
                  idPrefix="signup"
                  requireCore
                  disabled={sending}
                  values={{
                    grade,
                    nation,
                    workplace_setting: workplaceSetting,
                  }}
                  onChange={(field, value) => {
                    if (field === "grade") setGrade(value);
                    else if (field === "nation") setNation(value);
                    else setWorkplaceSetting(value);
                  }}
                />
              )}

              {!isForgot && (
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input
                    className="form-control"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAuth()}
                    disabled={sending}
                  />
                </div>
              )}

              {mode === "signUp" && (
                <div className="form-group" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: 16 }}>
                  <input
                    type="checkbox"
                    id="terms"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    disabled={sending}
                    style={{ marginTop: '4px', cursor: 'pointer' }}
                  />
                  <label htmlFor="terms" style={{ fontSize: '0.9rem', opacity: 0.9, lineHeight: 1.4, cursor: 'pointer' }}>
                    I agree to the <Link href="/terms" className="link" target="_blank">Terms & Conditions</Link> and <Link href="/privacy" className="link" target="_blank">Privacy Policy</Link>.
                  </label>
                </div>
              )}

              <div className="flex justify-end mt-4">
                {isForgot ? (
                  <button
                    className="btn btn--primary"
                    onClick={handleForgotPassword}
                    disabled={sending || !email.trim() || cooldown > 0}
                  >
                    {cooldown > 0 
                      ? `Wait ${cooldown}s` 
                      : sending ? "Sending..." : "Send Reset Code"}
                  </button>
                ) : (
                  <button
                    className="btn btn--primary"
                    onClick={handleAuth}
                    disabled={
                      sending || 
                      !email.trim() || 
                      !password.trim() || 
                      (mode === "signUp" && (!fullName.trim() || !grade.trim() || !agreedToTerms || cooldown > 0))
                    }
                  >
                    {mode === "signUp" && cooldown > 0
                       ? `Wait ${cooldown}s`
                       : sending
                          ? mode === "signIn" ? "Signing In..." : "Signing Up..."
                          : mode === "signIn" ? "Sign In" : "Sign Up"}
                  </button>
                )}
              </div>

              <p style={{ marginTop: 16, textAlign: "center", fontSize: "0.9rem" }}>
                {mode === "signIn" && (
                  <>
                    New to Umbil?
                    <a href="#" onClick={(e) => { e.preventDefault(); setMode("signUp"); setMsg(null); }} className="link" style={{ marginLeft: 8 }}>
                      Create an account
                    </a>
                    <span style={{ margin: "0 8px", color: "var(--umbil-muted)" }}>|</span>
                    <a href="#" onClick={(e) => { e.preventDefault(); setMode("forgotPassword"); setMsg(null); }} className="link">
                      Forgot Password?
                    </a>
                  </>
                )}
                {mode === "signUp" && (
                  <>
                    Already have an account?
                    <a href="#" onClick={(e) => { e.preventDefault(); setMode("signIn"); setMsg(null); }} className="link" style={{ marginLeft: 8 }}>
                      Sign in here
                    </a>
                  </>
                )}
                {mode === "forgotPassword" && (
                  <a href="#" onClick={(e) => { e.preventDefault(); setMode("signIn"); setMsg(null); }} className="link">
                    ← Back to Sign In
                  </a>
                )}
              </p>
            </>
          )}

          {msg && (
            <p style={{ marginTop: 12, color: msg.startsWith("⚠️") ? "red" : "var(--umbil-brand-teal)", whiteSpace: "pre-wrap" }}>
              {msg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <section className="main-content">
      <Suspense fallback={<div>Loading...</div>}>
        <AuthContent />
      </Suspense>
    </section>
  );
}