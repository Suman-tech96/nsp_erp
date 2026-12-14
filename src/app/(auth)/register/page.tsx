"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [birthDate, setBirthDate] = useState("");

  // Parent / Guardian details + address
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [parentMobile, setParentMobile] = useState("");
  const [parentAddress, setParentAddress] = useState("");
  const [sameAddress, setSameAddress] = useState(true);
  const [parentRelation, setParentRelation] = useState<"father" | "mother" | "guardian">("father");
  const [parentOccupation, setParentOccupation] = useState("");

  const [preferredTypes, setPreferredTypes] = useState<Array<"normal" | "course">>(["normal"]);
  const [admissionDetails, setAdmissionDetails] = useState("");
  const [guardianConsented, setGuardianConsented] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0 && otpExpiresIn <= 0) return;
    const t = setTimeout(() => {
      if (resendCooldown > 0) setResendCooldown((c) => c - 1);
      if (otpExpiresIn > 0) setOtpExpiresIn((c) => c - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [resendCooldown, otpExpiresIn]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [doneStudentId, setDoneStudentId] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function formatMmSs(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function toggleType(t: "normal" | "course") {
    setPreferredTypes((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "register" }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to send verification OTP.");
        return;
      }
      setOtpSent(true);
      setResendCooldown(60);
      setOtpExpiresIn(300);
      setInfo("A 6-digit verification OTP (valid for 5 minutes) has been sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          mobile,
          address,
          birthDate,
          parentName,
          parentEmail,
          parentMobile,
          parentAddress: sameAddress ? address : parentAddress,
          parentRelation,
          parentOccupation,
          preferredTypes,
          admissionDetails,
          admissionStatus: "pending",
          otpCode,
          ...(guardianConsented
            ? {
                guardianConsent: {
                  consented: true,
                  version: "v1.0",
                  method: "web_checkbox",
                  guardianName: parentName || "Parent/Guardian",
                  guardianEmail: parentEmail || "",
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Registration failed.");
        return;
      }
      setDoneStudentId(data.data?.studentIdCode || null);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Registration Complete</CardTitle>
            <CardDescription>
              {doneStudentId ? `Student ID: ${doneStudentId}` : "Account Active"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p>
              Your admission is registered and your Student ID ({doneStudentId || "assigned"}) and account have been created. A welcome email has been sent to your inbox.
            </p>
            <Link href="/login" className="inline-block font-medium text-primary hover:underline">
              ← Sign In Now
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Student Admission Registration</CardTitle>
          <CardDescription>
            Verify your email via 5-minute OTP and complete student &amp; parent details. Your Student ID will be generated automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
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

          <form onSubmit={otpSent ? handleSubmit : handleSendOtp} className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold">Student Details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} required />
                <Input type="email" placeholder="Student Email *" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={otpSent} />
                <Input type="tel" placeholder="Student Mobile (optional)" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required title="Birth Date" />
              </div>
              <Input placeholder="Student Residential Address *" value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>

            <div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-semibold">Parent / Guardian Details</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Parent / Guardian Name *" value={parentName} onChange={(e) => setParentName(e.target.value)} required />
                <Input type="email" placeholder="Parent Email *" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} required />
                <Input type="tel" placeholder="Parent Mobile *" value={parentMobile} onChange={(e) => setParentMobile(e.target.value)} required />
                <select
                  value={parentRelation}
                  onChange={(e) => setParentRelation(e.target.value as "father" | "mother" | "guardian")}
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="father">Father</option>
                  <option value="mother">Mother</option>
                  <option value="guardian">Guardian</option>
                </select>
                <Input placeholder="Occupation (optional)" value={parentOccupation} onChange={(e) => setParentOccupation(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={sameAddress} onChange={(e) => setSameAddress(e.target.checked)} />
                Parent address is same as student address
              </label>
              {!sameAddress && (
                <Input
                  placeholder="Parent Residential Address *"
                  value={parentAddress}
                  onChange={(e) => setParentAddress(e.target.value)}
                  required
                />
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-medium">Preferred Programme Type</p>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={preferredTypes.includes("normal")} onChange={() => toggleType("normal")} />
                  Normal (Activities &amp; Skills)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={preferredTypes.includes("course")} onChange={() => toggleType("course")} />
                  Course (Academic)
                </label>
              </div>
            </div>

            <Input
              placeholder="Activity / Course Preferences (e.g., Yoga, Class 10 Science)"
              value={admissionDetails}
              onChange={(e) => setAdmissionDetails(e.target.value)}
            />

            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={guardianConsented}
                onChange={(e) => setGuardianConsented(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                (DPDP Consent for under-18 applicants) I confirm parental/guardian consent (v1.0) for storing and processing student educational records.
              </span>
            </label>

            {otpSent && (
              <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Email Verification OTP</span>
                  <span className={otpExpiresIn > 0 ? "text-primary" : "text-destructive"}>
                    {otpExpiresIn > 0 ? `Expires in ${formatMmSs(otpExpiresIn)}` : "OTP expired — please resend"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit Email OTP *"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                    className="flex-1 bg-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={loading || resendCooldown > 0}
                    onClick={(e) => handleSendOtp(e as unknown as React.FormEvent)}
                  >
                    {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <Link href="/login" className="text-xs text-primary hover:underline">
                ← Back to Sign In
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? "Please wait..." : otpSent ? "Submit Application" : "Send Email OTP"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
