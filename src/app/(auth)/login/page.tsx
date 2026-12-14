"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import type { UserRole } from "@/types/auth";

const ROLE_HOME: Record<UserRole, string> = {
  super_admin: "/super-admin",
  admin: "/admin",
  teacher: "/teacher",
  normal_student: "/student",
  course_student: "/student",
  parent: "/student",
  management: "/management",
};

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"password" | "email_otp">("password");

  // Email + Password state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [needs2FA, setNeeds2FA] = useState(false);
  const [twoFaOtp, setTwoFaOtp] = useState("");

  // Email OTP state
  const [otpEmail, setOtpEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          ...(needs2FA ? { otpCode: twoFaOtp } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Login failed.");
        return;
      }
      if (data.data.requires2FA) {
        setNeeds2FA(true);
        setInfo(`2FA OTP sent to ${data.data.email}. Please check your email inbox.`);
        return;
      }
      const role = data.data.user.role as UserRole;
      router.push(ROLE_HOME[role] || "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, purpose: "login" }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to send email OTP.");
        return;
      }
      setOtpSent(true);
      setResendCooldown(60);
      setInfo("Verification OTP sent to your email. Please check your inbox (valid for 5 minutes).");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, code: otpCode, purpose: "login" }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Invalid OTP.");
        return;
      }
      const role = data.data.user.role as UserRole;
      router.push(ROLE_HOME[role] || "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Nitya Sundaram ERP</CardTitle>
          <CardDescription>
            Sign in with your registered Email & Password or Email OTP.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => {
                setTab("password");
                setError(null);
              }}
              className={`rounded-md py-1.5 text-sm font-medium ${
                tab === "password" ? "bg-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              Email & Password
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("email_otp");
                setError(null);
              }}
              className={`rounded-md py-1.5 text-sm font-medium ${
                tab === "email_otp" ? "bg-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              Email OTP
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
              {info}
            </div>
          )}

          {tab === "password" ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Email or Student ID</label>
                <Input
                  type="text"
                  placeholder="superadmin@erp.local"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  disabled={needs2FA}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Password</label>
                <PasswordInput
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={needs2FA}
                />
              </div>
              {needs2FA && (
                <div>
                  <label className="mb-1 block text-sm font-medium">Email 2FA OTP</label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={twoFaOtp}
                    onChange={(e) => setTwoFaOtp(e.target.value)}
                    required
                  />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : needs2FA ? "Verify 2FA & Sign In" : "Sign In"}
              </Button>
              <div className="text-center text-xs text-muted-foreground">
                <Link href="/reset-password" className="text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={otpSent ? handleVerifyEmailOtp : handleRequestEmailOtp} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Email Address</label>
                <Input
                  type="email"
                  placeholder="user@erp.local"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  required
                  disabled={otpSent}
                />
              </div>
              {otpSent && (
                <div>
                  <label className="mb-1 block text-sm font-medium">6-Digit Email OTP</label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                  />
                </div>
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Please wait..." : otpSent ? "Verify & Sign In" : "Send Email OTP"}
              </Button>
              {otpSent && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    disabled={loading || resendCooldown > 0}
                    onClick={(e) => handleRequestEmailOtp(e as unknown as React.FormEvent)}
                  >
                    {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="flex-1"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setResendCooldown(0);
                    }}
                  >
                    Change Email
                  </Button>
                </div>
              )}
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
