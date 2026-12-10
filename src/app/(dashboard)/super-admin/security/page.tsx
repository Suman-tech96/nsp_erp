import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SuperAdminSecurityPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Security &amp; DPDP Controls</h1>
      <Card>
        <CardHeader>
          <CardTitle>Active Security Posture</CardTitle>
          <CardDescription>NFR-004, NFR-005 &amp; India DPDP Rules 2025</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>• Access Tokens: 15-minute JWT + 7-day httpOnly refresh cookie with `sessionVersion` revocation.</p>
          <p>• OTP Policy: 6-digit HMAC-hashed OTP, 5-minute expiry, 5-attempt lock, 60s resend cooldown.</p>
          <p>• Privacy: Masked mobile numbers in audit logs; mandatory under-18 guardian consent on admission.</p>
          <Link href="/super-admin/audit" className="inline-block font-medium text-primary hover:underline">
            Inspect Audit Logs →
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
