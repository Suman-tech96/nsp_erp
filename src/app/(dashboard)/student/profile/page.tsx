"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface StudentProfile {
  studentIdCode?: string;
  name: string;
  email: string;
  mobile?: string;
  address: string;
  birthDate: string;
  photoUrl?: string;
  studentTypes: string[];
  admissionStatus: string;
  emergencyContact?: { name: string; phone: string; relation: string };
}

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [ecRelation, setEcRelation] = useState("");
  const [photoUploading, setPhotoUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/students/me")
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setProfile(res.data);
          setPhotoUrl(res.data.photoUrl || "");
          setEcName(res.data.emergencyContact?.name || "");
          setEcPhone(res.data.emergencyContact?.phone || "");
          setEcRelation(res.data.emergencyContact?.relation || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handlePhotoUpload(file: File | null) {
    if (!file) return;
    setError(null);
    setMessage(null);
    setPhotoUploading(true);
    try {
      const uploaded = await uploadFileToCloudinary(file, "student-photos");
      setPhotoUrl(uploaded.url);
      setMessage("Photo uploaded to Cloudinary. Click Save Profile to apply.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload photo.");
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/v1/students/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        photoUrl,
        ...(ecName && ecPhone && ecRelation
          ? { emergencyContact: { name: ecName, phone: ecPhone, relation: ecRelation } }
          : {}),
      }),
    });
    const data = await res.json();
    if (data.success) {
      setProfile(data.data);
      setMessage("Profile updated.");
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading profile...</p>;
  if (!profile) return <p className="text-sm text-muted-foreground">Student profile not linked yet.</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Profile & ID Card</h1>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{profile.name}</CardTitle>
              <CardDescription>Student ID: {profile.studentIdCode || "Pending"}</CardDescription>
            </div>
            <div className="flex gap-2">
              {profile.studentTypes.map((t) => (
                <Badge key={t} className="capitalize">{t}</Badge>
              ))}
              <StatusBadge status={profile.admissionStatus} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p><span className="font-medium">Email:</span> {profile.email}</p>
          <p><span className="font-medium">Address:</span> {profile.address}</p>
          <p><span className="font-medium">Birth Date:</span> {new Date(profile.birthDate).toLocaleDateString("en-GB")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Photo & Emergency Contact (FR-007)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="max-w-lg space-y-3">
            {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            {message && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}
            {photoUrl && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl} alt={profile.name} className="h-16 w-16 rounded-full border object-cover" />
                <span className="text-xs text-muted-foreground">Stored on Cloudinary</span>
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Upload Profile Photo (JPG / PNG, max 10 MB)</label>
              <Input
                type="file"
                accept=".jpg,.jpeg,.png"
                disabled={photoUploading}
                onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Emergency Contact Name" value={ecName} onChange={(e) => setEcName(e.target.value)} />
              <Input placeholder="Emergency Phone" value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} />
              <Input placeholder="Relation" value={ecRelation} onChange={(e) => setEcRelation(e.target.value)} />
            </div>
            <Button type="submit">Save Profile</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
