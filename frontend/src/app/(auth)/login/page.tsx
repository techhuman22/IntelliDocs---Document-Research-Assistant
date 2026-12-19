"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Logo } from "@/components/layout/Logo";
import { useAuthContext } from "@/contexts/AuthContext";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuthContext();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data);
      toast.success("Welcome back!");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { detail?: string; error?: { message?: string } } } })?.response?.data;
      const message =
        errData?.detail ??
        errData?.error?.message ??
        "Invalid email or password";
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
          <h1 className="text-4xl font-extrabold">Welcome back</h1>
          <p className="mb-6 mt-2 text-muted-foreground">Pick up where you left off.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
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
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="font-semibold">
                  Password
                </label>
                <Link
                  href="#"
                  className="text-link text-sm"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  {...register("password")}
                  className="field pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-sm font-medium text-destructive">{errors.password.message}</p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary mt-2 !py-3"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>
          </form>

          <p className="mt-6 text-center">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-link">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
