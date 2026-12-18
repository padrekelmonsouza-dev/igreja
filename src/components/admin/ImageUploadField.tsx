import { Upload } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { apiUploadFile } from "@/lib/api";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  acceptVideo?: boolean;
  acceptPdf?: boolean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = "/media/... ou envie um arquivo",
  acceptVideo = false,
  acceptPdf = false,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  const acceptList = ["image/jpeg", "image/png", "image/webp"];
  if (acceptVideo) acceptList.push("video/mp4");
  if (acceptPdf) acceptList.push("application/pdf");

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await apiUploadFile("/api/admin/upload", file);
      if (res.url) {
        onChange(res.url);
        toast.success("Arquivo enviado com sucesso!");
      }
    } catch (err: any) {
      toast.error(err.message || "Falha no upload.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const isPreviewableImage = value && !/\.(mp4|pdf)(\?|$)/i.test(value);

  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-slate-700">{label}</label>
      <div className="flex items-center gap-2">
        {isPreviewableImage ? (
          <img
            src={value}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-slate-100 object-cover"
          />
        ) : null}
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-burgundy focus:outline-none"
        />
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-burgundy/25 bg-burgundy/5 px-3 py-2 text-xs font-bold text-burgundy transition hover:bg-burgundy/10">
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? "Enviando..." : "Upload"}</span>
          <input
            type="file"
            accept={acceptList.join(",")}
            onChange={handleFile}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
