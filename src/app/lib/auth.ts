import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { supabaseAdmin } from "./supabase/server"; // SERVICE ROLE CLIENT (bypasses RLS)

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],

  session: {
    strategy: "jwt",
  },

  callbacks: {
    /** ------------------------------------------------------
     * JWT CALLBACK
     * Runs when user signs in or token updates
     * -----------------------------------------------------*/
    async jwt({ token, user }) {
      // If user exists → this is a login or first-time login
      if (user) {
        console.log("🔐 JWT callback: user logged in:", user.email);

        try {
          /** 1️⃣ Check if user already exists in the DB (by email) */
          const { data: existingUser, error: selectError } = await supabaseAdmin
            .from("users")
            .select("id")
            .eq("email", user.email)
            .single();

          if (selectError && selectError.code !== "PGRST116") {
            console.error("❌ Unexpected SELECT error:", selectError);
          }

          /** 2️⃣ If user doesn't exist → create them */
          if (!existingUser) {
            console.log("👤 User not found → creating new user...");

            const { error: insertError } = await supabaseAdmin
              .from("users")
              .insert({
                id: user.id, // NextAuth ID
                email: user.email!,
                full_name: user.name,
                avatar_url: user.image,
                subscription_tier: "free",
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              });

            if (insertError) {
              console.error("❌ Error inserting user:", insertError);
            } else {
              console.log("✅ User created successfully");
            }

            /** 3️⃣ Create default team */
            await supabaseAdmin.from("teams").insert({
              name: `${user.name}'s Team`,
              owner_id: user.id,
              created_at: new Date().toISOString(),
            });
          }

          token.id = user.id; // add user id to JWT
        } catch (e) {
          console.error("💥 JWT callback fatal error:", e);
        }
      }

      return token;
    },

    /** -------------------------------------------------------
     * SESSION CALLBACK
     * Adds token.id → session.user.id
     * ------------------------------------------------------*/
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
};
