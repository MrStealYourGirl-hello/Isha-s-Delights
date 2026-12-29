"use client";

import { useRef, useState } from "react";
import ItemImage from "./ItemImage";
import { useAuth } from "./AuthProvider";

async function shrink(file: File, maxSize = 800): Promise<Blob> {
    const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
    });

    try {
        const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));

        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("Could not initialize image canvas.");
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                (blob) =>
                    blob
                        ? resolve(blob)
                        : reject(new Error("Could not process the image.")),
                "image/jpeg",
                0.85
            );
        });
    } finally {
        bitmap.close();
    }
}

function formatUploadError(err: unknown): string {
    const raw =
        err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
              ? String((err as { message: unknown }).message)
              : "Upload failed.";

    const lower = raw.toLowerCase();
    if (lower.includes("row-level security") || lower.includes("violates row-level security")) {
        return "Upload not allowed. Log in with an account that has storage permission.";
    }
    if (lower.includes("bucket not found")) {
        return "Storage bucket 'item-images' was not found.";
    }
    return raw;
}

export default function ImageUpload({
    value,
    onChange,
}: {
    value?: string;
    onChange: (url: string) => void;
}) {
    const { supabase } = useAuth();

    const inputRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setError("");
        if (!file.type.startsWith("image/")) {
            setError("Choose an image file.");
            return;
        }
        if (file.size > 8 * 1024 * 1024) {
            setError("The image must be under 8 MB.");
            return;
        }
        if (!supabase?.storage) {
            setError("Storage client is unavailable. Check AuthProvider.");
            return;
        }

        setBusy(true);
        try {
            const blob = await shrink(file);
            const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

            const { error: upErr } = await supabase.storage
                .from("item-images")
                .upload(path, blob, {
                    contentType: "image/jpeg",
                    upsert: false,
                });

            if (upErr) throw upErr;

            const { data } = supabase.storage.from("item-images").getPublicUrl(path);
            if (!data?.publicUrl) {
                throw new Error("Uploaded, but could not resolve public URL.");
            }
            onChange(data.publicUrl);
        } catch (err) {
            setError(formatUploadError(err));
        } finally {
            setBusy(false);
            if (inputRef.current) inputRef.current.value = "";
        }
    };

    return (
        <div>
            <label className="mb-1 block text-sm font-medium">Photo (optional)</label>
            <div className="flex items-center gap-3">
                <ItemImage
                    image={value}
                    emoji="📷"
                    name="Preview"
                    className="h-16 w-16 rounded-md text-2xl"
                />
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFile}
                    disabled={busy}
                    className="hidden"
                />
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={busy}
                    className="rounded-md border px-3 py-1.5 text-sm hover:bg-orange-50 disabled:opacity-60"
                >
                    {busy ? "Uploading..." : value ? "Change photo" : "Choose photo"}
                </button>
                {value && !busy && (
                    <button
                        type="button"
                        onClick={() => onChange("")}
                        className="text-sm text-red-600 hover:underline"
                    >
                        Remove
                    </button>
                )}
            </div>
            {error && (
                <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}