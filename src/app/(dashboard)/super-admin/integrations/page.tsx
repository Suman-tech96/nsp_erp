import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { isCloudinaryConfigured } from "@/lib/storage/cloudinary";

export default function SuperAdminIntegrationsPage() {
  const items = [
    { name: "SMTP Email (Nodemailer)", configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER) },
    { name: "SMS DLT Gateway", configured: Boolean(process.env.SMS_API_KEY && process.env.SMS_DLT_ENTITY_ID) },
    { name: "Cloudinary Storage (PDF & Images)", configured: isCloudinaryConfigured() },
    { name: "Razorpay Payments (Optional)", configured: Boolean(process.env.RAZORPAY_KEY_ID) },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
      <Card>
        <CardHeader>
          <CardTitle>External Service Status</CardTitle>
          <CardDescription>Configured via environment variables (.env.local)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {items.map((item) => (
            <div key={item.name} className="flex items-center justify-between rounded border p-3">
              <span>{item.name}</span>
              <Badge variant={item.configured ? "success" : "outline"}>
                {item.configured ? "Configured" : "Dev Console / Fallback"}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
