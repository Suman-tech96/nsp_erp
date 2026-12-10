export interface UploadedCloudinaryFile {
  provider: "cloudinary";
  url: string;
  publicId: string;
  resourceType: "image" | "raw";
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
}

export async function uploadFileToCloudinary(
  file: File,
  folder: "documents" | "question-papers" | "student-photos" = "documents"
): Promise<UploadedCloudinaryFile> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await fetch("/api/v1/uploads", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!data.success || !data.data?.url) {
    throw new Error(data.error?.message || "File upload to Cloudinary failed.");
  }

  return data.data as UploadedCloudinaryFile;
}
