"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuthContext } from "@/contexts/AuthContext";
import { authApi } from "@/lib/api/auth";

// ── Schemas ──────────────────────────────────────────────────────────────────

const profileSchema = z.object({
  full_name: z.string().min(2, "At least 2 characters").optional().or(z.literal("")),
});

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Required"),
    new_password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[A-Z]/, "One uppercase letter")
      .regex(/[0-9]/, "One number")
      .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/, "One special character"),
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords don't match",
    path: ["confirm_password"],
  });

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

// ── Component ─────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuthContext();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Profile form
  const {
    register: regProfile,
    handleSubmit: handleProfile,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: user?.full_name ?? "" },
  });

  // Password form
  const {
    register: regPassword,
    handleSubmit: handlePassword,
    reset: resetPassword,
    formState: { errors: passwordErrors, isSubmitting: passwordSubmitting },
  } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  // Mutations
  const updateProfileMutation = useMutation({
    mutationFn: (data: ProfileForm) => authApi.updateProfile({ full_name: data.full_name || undefined }),
    onSuccess: async () => {
      await refreshUser();
      toast.success("Profile updated");
    },
    onError: () => toast.error("Failed to update profile"),
  });

  const changePasswordMutation = useMutation({
    mutationFn: (data: PasswordForm) =>
      authApi.changePassword({
        current_password: data.current_password,
        new_password: data.new_password,
      }),
    onSuccess: () => {
      resetPassword();
      toast.success("Password changed");
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to change password";
      toast.error(msg);
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => authApi.deleteAccount(""),
    onSuccess: () => {
      toast.success("Account deleted");
      logout();
    },
    onError: () => toast.error("Failed to delete account"),
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader title="Profile" />

      {/* ── Profile info ── */}
      <section className="card-base flex flex-col gap-5">
        <h2 className="text-2xl font-bold">Personal information</h2>

        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-tab-profile font-display text-3xl font-extrabold uppercase text-ink">
            {(user?.full_name?.[0] ?? user?.email?.[0] ?? "?").toUpperCase()}
          </div>
          <div>
            <p className="font-medium">{user?.full_name ?? "—"}</p>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>

        <form
          onSubmit={handleProfile((d) => updateProfileMutation.mutate(d))}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label className="font-semibold">Full name</label>
            <input
              {...regProfile("full_name")}
              type="text"
              placeholder="Jane Smith"
              className="field"
            />
            {profileErrors.full_name && (
              <p className="text-sm font-medium text-destructive">{profileErrors.full_name.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="font-semibold">Email</label>
            <input
              value={user?.email ?? ""}
              disabled
              className="field cursor-not-allowed !bg-muted text-muted-foreground"
            />
            <p className="text-xs text-muted-foreground">Email cannot be changed</p>
          </div>

          <button
            type="submit"
            disabled={profileSubmitting || updateProfileMutation.isPending}
            className="btn btn-primary self-start"
          >
            {(profileSubmitting || updateProfileMutation.isPending) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Save changes
          </button>
        </form>
      </section>

      {/* ── Change password ── */}
      <section className="card-base flex flex-col gap-5">
        <h2 className="text-2xl font-bold">Change password</h2>

        <form
          onSubmit={handlePassword((d) => changePasswordMutation.mutate(d))}
          className="flex flex-col gap-4"
        >
          {/* Current password */}
          <div className="flex flex-col gap-1.5">
            <label className="font-semibold">Current password</label>
            <div className="relative">
              <input
                {...regPassword("current_password")}
                type={showCurrent ? "text" : "password"}
                placeholder="••••••••"
                className="field pr-11"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {passwordErrors.current_password && (
              <p className="text-sm font-medium text-destructive">{passwordErrors.current_password.message}</p>
            )}
          </div>

          {/* New password */}
          <div className="flex flex-col gap-1.5">
            <label className="font-semibold">New password</label>
            <div className="relative">
              <input
                {...regPassword("new_password")}
                type={showNew ? "text" : "password"}
                placeholder="••••••••"
                className="field pr-11"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {passwordErrors.new_password && (
              <p className="text-sm font-medium text-destructive">{passwordErrors.new_password.message}</p>
            )}
          </div>

          {/* Confirm */}
          <div className="flex flex-col gap-1.5">
            <label className="font-semibold">Confirm new password</label>
            <input
              {...regPassword("confirm_password")}
              type="password"
              placeholder="••••••••"
              className="field"
            />
            {passwordErrors.confirm_password && (
              <p className="text-sm font-medium text-destructive">{passwordErrors.confirm_password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={passwordSubmitting || changePasswordMutation.isPending}
            className="btn btn-primary self-start"
          >
            {(passwordSubmitting || changePasswordMutation.isPending) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Update password
          </button>
        </form>
      </section>

      {/* ── Danger zone ── */}
      <section className="card-base flex flex-col gap-4">
        <h2 className="text-2xl font-bold">Delete account</h2>
        <p className="text-sm text-muted-foreground">
          Permanently delete your account and all associated data. This action
          cannot be undone.
        </p>

        {!deleteConfirm ? (
          <button
            onClick={() => setDeleteConfirm(true)}
            className="btn btn-danger self-start"
          >
            Delete my account
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              onClick={() => deleteAccountMutation.mutate()}
              disabled={deleteAccountMutation.isPending}
              className="btn btn-danger"
            >
              {deleteAccountMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Yes, delete everything
            </button>
            <button
              onClick={() => setDeleteConfirm(false)}
              className="btn btn-quiet"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
