import { SignIn } from "@clerk/nextjs";
import PageBackground from "@/components/PageBackground";

export default function LoginPage() {
    return (
        <main className="relative isolate flex min-h-[80vh] flex-col items-center justify-center gap-4 overflow-hidden px-4 py-8">
            <PageBackground />
            <SignIn
                path="/login"
                signUpUrl="/signup"
                fallbackRedirectUrl="/stock"
                appearance={{ variables: { colorPrimary: "#ea580c" } }}
            />
        </main>
    );
}
