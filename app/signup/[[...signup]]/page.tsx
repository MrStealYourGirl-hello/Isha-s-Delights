import { SignUp } from "@clerk/nextjs";
import PageBackground from "@/components/PageBackground";

export default function SignupPage() {
    return (
        <main className="relative isolate flex min-h-[80vh] flex-col items-center justify-center gap-4 overflow-hidden px-4 py-8">
            <PageBackground />
            <SignUp
                path="/signup"
                signInUrl="/login"
                fallbackRedirectUrl="/stock"
                appearance={{ variables: { colorPrimary: "#ea580c" } }}
            />
        </main>
    );
}
