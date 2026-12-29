"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const ADMIN_EMAIL = "zayyadmustapha3@gmail.com";

export type Profile = {
    id: string;
    name: string;
    email: string;
    role: "customer" | "admin";
    phone?: string;
    address?: string;
};

type TokenGetter = () => Promise<string | null>;
let activeTokenGetter: TokenGetter = async () => null;

const clerkSupabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
        accessToken: async () => activeTokenGetter(),
    }
);

type AuthState = {
    userId: string | null;
    email: string | null;
    profile: Profile | null;
    isAdmin: boolean;
    loading: boolean;
    supabase: SupabaseClient;
    logout: () => Promise<void>;
    refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
    return ctx;
}

export default function AuthProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const { signOut } = useClerk();
    const { session } = useSession();
    const { isLoaded, isSignedIn, user } = useUser();

    const [profile, setProfile] = useState<Profile | null>(null);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);

    const userId = isSignedIn ? (user?.id ?? null) : null;
    const email = isSignedIn
        ? (user?.primaryEmailAddress?.emailAddress?.toLowerCase() ?? null)
        : null;
    const name = user?.fullName ?? user?.firstName ?? "";

    useEffect(() => {
        activeTokenGetter = async () => (await session?.getToken()) ?? null;
    }, [session]);

    const loadProfile = async (uid: string, userEmail: string, userName: string) => {
        const { error: rpcError } = await clerkSupabase.rpc("ensure_profile", {
            p_name: userName,
            p_email: userEmail,
        });
        if (rpcError) {
            console.warn("ensure_profile:", rpcError.message);
        }

        const { data, error } = await clerkSupabase
            .from("profiles")
            .select("id, name, email, role, phone, address")
            .eq("id", uid)
            .maybeSingle();

        if (error) {
            console.warn("profiles load:", error.message);
            return null;
        }
        return (data as Profile | null) ?? null;
    };

    useEffect(() => {
        if (!isLoaded || !isSignedIn || !userId || !session) return;
        let cancelled = false;
        activeTokenGetter = async () => (await session.getToken()) ?? null;

        (async () => {
            const loaded = await loadProfile(userId, email ?? "", name);
            if (!cancelled) {
                setProfile(loaded);
                setLoadedFor(userId);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isLoaded, isSignedIn, userId, email, name, session]);

    const activeProfile: Profile | null =
        isSignedIn && userId
            ? profile?.id === userId
                ? profile
                : {
                      id: userId,
                      name: name || (email ? email.split("@")[0] : "User"),
                      email: email ?? "",
                      role: email === ADMIN_EMAIL ? "admin" : "customer",
                  }
            : null;

    const isAdmin =
        activeProfile?.role === "admin" ||
        (Boolean(email) && email === ADMIN_EMAIL);

    const loading = !isLoaded || (Boolean(isSignedIn && userId) && loadedFor !== userId);

    const refreshProfile = async () => {
        if (!isSignedIn || !userId) return;
        const loaded = await loadProfile(userId, email ?? "", name);
        if (loaded) setProfile(loaded);
    };

    const logout = async () => {
        setProfile(null);
        setLoadedFor(null);
        try {
            localStorage.removeItem("catering-app");
        } catch {}
        await signOut({ redirectUrl: "/" });
    };

    return (
        <AuthContext.Provider
            value={{
                userId,
                email,
                profile: activeProfile,
                isAdmin,
                loading,
                supabase: clerkSupabase,
                logout,
                refreshProfile,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
