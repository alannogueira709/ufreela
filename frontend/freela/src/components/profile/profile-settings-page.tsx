"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera, Check, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/contexts/AuthContext";
import { getApiErrorMessage } from "@/lib/api-errors";
import { getAvatarUrl, getIdenticonUrl } from "@/lib/avatar";
import { updateProfileImage } from "@/lib/auth-service";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Navbar from "@/components/shared/Navbar";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function ProfileSettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isLoading } = useAuth();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, router, user]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="size-6 animate-spin text-blue-600" />
      </div>
    );
  }

  const fullName = user.display_name || user.email;
  const profileHref =
    user.role === "publisher"
      ? `/profile/publisher/${user.id}`
      : `/profile/freelancer/${user.id}`;
  const avatarSource =
    previewUrl ?? getAvatarUrl(user.email, user.profile_img, 256);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem válido.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("A imagem deve ter no máximo 5MB.");
      return;
    }

    setError("");
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSave() {
    if (!selectedFile) {
      setError("Selecione uma nova imagem antes de salvar.");
      return;
    }

    try {
      setIsSaving(true);
      setError("");
      const updatedUser = await updateProfileImage(selectedFile, "PATCH");
      queryClient.setQueryData(["auth", "user"], updatedUser);
      setSelectedFile(null);
      setPreviewUrl(null);
      toast.success("Foto de perfil atualizada com sucesso.");
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Não foi possível atualizar sua foto de perfil.",
          ["profile_image", "detail", "error", "message"]
        )
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <Navbar role={user.role ?? "guest"} />

      <main className="mx-auto w-full max-w-5xl px-6 pb-20 pt-10 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={profileHref}
              className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition-colors hover:text-blue-600"
            >
              <ArrowLeft className="size-4" />
              Voltar ao perfil
            </Link>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-blue-600">
              Configurações
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Personalize seu perfil
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Atualize sua foto para que seu perfil fique sempre reconhecível.
            </p>
          </div>
        </div>

        <Card className="overflow-hidden rounded-3xl border-0 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.12)]">
          <CardHeader className="border-b border-slate-100 px-6 py-6 sm:px-8">
            <CardTitle className="text-lg font-bold">Foto de perfil</CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Use uma imagem JPG, PNG, GIF ou WEBP com até 5MB.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-8 px-6 py-8 sm:px-8 lg:flex-row lg:items-center">
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <Avatar className="size-28 rounded-3xl border-4 border-white bg-blue-100 shadow-[0_16px_36px_-14px_rgba(37,99,235,0.45)] sm:size-36">
                  <AvatarImage
                    src={avatarSource}
                    alt={`Foto de ${fullName}`}
                    className="rounded-3xl"
                  />
                  <AvatarFallback className="rounded-3xl bg-blue-100 text-2xl font-bold text-blue-700">
                    <Image
                      src={getIdenticonUrl(user.email, 144)}
                      alt=""
                      width={144}
                      height={144}
                      className="size-full rounded-3xl object-cover"
                      unoptimized
                    />
                  </AvatarFallback>
                </Avatar>
                <span className="absolute -bottom-2 -right-2 flex size-10 items-center justify-center rounded-2xl border-4 border-slate-50 bg-blue-600 text-white shadow-lg">
                  <Camera className="size-4" />
                </span>
              </div>

              <div className="min-w-0">
                <p className="truncate text-base font-bold text-slate-900">{fullName}</p>
                <p className="mt-1 truncate text-sm text-slate-500">{user.email}</p>
                <p className="mt-3 text-xs font-medium text-slate-400">
                  {selectedFile ? selectedFile.name : "Nenhuma imagem nova selecionada"}
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-4 lg:items-end">
              <label
                htmlFor="profile-image"
                className="flex min-h-28 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-5 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/50 lg:max-w-sm"
              >
                <ImagePlus className="size-7 text-blue-600" />
                <span className="text-sm font-semibold text-slate-700">
                  Escolher outra imagem
                </span>
                <span className="text-xs text-slate-400">Clique para selecionar um arquivo</span>
              </label>
              <input
                id="profile-image"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="sr-only"
                onChange={handleFileChange}
              />

              {error ? (
                <p className="w-full text-sm font-medium text-red-600 lg:max-w-sm">{error}</p>
              ) : null}

              <Button
                type="button"
                onClick={handleSave}
                disabled={isSaving || !selectedFile}
                className="w-full rounded-full bg-blue-600 px-6 hover:bg-blue-700 lg:w-auto"
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                {isSaving ? "Salvando..." : "Salvar foto"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
