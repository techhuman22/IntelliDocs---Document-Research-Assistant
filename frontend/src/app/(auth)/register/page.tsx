"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Logo } from "@/components/layout/Logo";
import { useAuthContext } from "@/contexts/AuthContext";

const registerSchema = z
  .object({
    full_name: z.string().trim().refine((v) => v.length !== 1, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[A-Z]/, "One uppercase letter")
      .regex(/[a-z]/, "One lowercase letter")
      .regex(/[0-9]/, "One number")
      .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/, "One special character"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

const passwordRules = [
  { label: "At least 8 characters", test: (v: string) => v.length >= 8 },
  { label: "One uppercase letter", test: (v: string) => /[A-Z]/.test(v) },
  { label: "One lowercase letter", test: (v: string) => /[a-z]/.test(v) },
  { label: "One number", test: (v: string) => /[0-9]/.test(v) },
  { label: "One special character (!@#$...)", test: (v: string) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(v) },
];

export default function RegisterPage() {
  const { register: authRegister } = useAuthContext();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const passwordValue = watch("password", "");

  const onSubmit = async (data: RegisterForm) => {
    try {
      await authRegister({
        email: data.email,
        password: data.password,
        full_name: data.full_name || undefined,
      });
      toast.success("Account created! Welcome to IntelliDocs.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { detail?: string; error?: { message?: string; details?: { errors?: { message: string }[] } } } } })?.response?.data;
      const message =
        errData?.detail ??
        errData?.error?.details?.errors?.[0]?.message ??
        errData?.error?.message ??
        "Registration failed. Please try again.";
      toast.error(message);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center p-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-5 flex w-fit items-center gap-2.5">
          <Logo />
          <span className="font-display text-xl font-extrabold">IntelliDocs</span>
        </Link>

        <div className="card-base sm:!p-8">
          <h1 className="text-4xl font-extrabold">Make your account</h1>
          <p className="mb-6 mt-2 text-muted-foreground">Free, and no card needed.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="full_name" className="font-semibold">
                Full name <span className="text-muted-foreground">(optional)</span>
              </label>
              <input
                id="full_name"
                type="text"
                autoComplete="name"
                {...register("full_name")}
                className="field"
                placeholder="Jane Smith"
              />
              {errors.full_name && (
                <p className="text-sm font-medium text-destructive">{errors.full_name.message}</p>
              )}
            </div>

            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-semibold">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="field"
                placeholder="you@company.com"
              />
              {errors.email && (
                <p className="text-sm font-medium text-destructive">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="font-semibold">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  {...register("password")}
                  className="field pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && !passwordValue && (
                <p className="text-sm font-medium text-destructive">Choose a password</p>
              )}
              {/* Strength indicators */}
              {passwordValue && (
                <ul className="mt-1 flex flex-col gap-1">
                  {passwordRules.map((rule) => (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 text-xs ${
                        rule.test(passwordValue) ? "text-[hsl(152_70%_28%)] dark:text-tab-quiz" : "text-muted-foreground"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3 flex-shrink-0" />
                      {rule.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Confirm password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirmPassword" className="font-semibold">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register("confirmPassword")}
                className="field"
                placeholder="••••••••"
              />
              {errors.confirmPassword && (
                <p className="text-sm font-medium text-destructive">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary mt-2 !py-3"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create account
            </button>
          </form>

          <p className="mt-6 text-center">
            Already have an account?{" "}
            <Link href="/login" className="text-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
