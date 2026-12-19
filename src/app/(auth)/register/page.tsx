import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { RegisterForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = {
  title: "Create Account",
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your Resyqle account"
      subtitle="Register once to set up your business profile as a waste producer, resource buyer, or both."
    >
      <RegisterForm />
    </AuthShell>
  );
}
