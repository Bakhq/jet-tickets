import { pacedAuth } from '../lib/authPace.js'
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { getProfile } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileErrorFor,setProfileErrorFor]=useState(null)
  const [profileAttempt,retryProfile]=useState(0)
  const [profileLoadedFor, setProfileLoadedFor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recoveryUserId,setRecoveryUserId]=useState(null)

  // Bootstrap the current session once, then keep it in sync with every
  // sign-in/sign-out/token-refresh Supabase's client reports.
  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if(event==='PASSWORD_RECOVERY' && window.location.pathname.replace(/\/$/,'')==='/auth/reset')setRecoveryUserId(nextSession?.user?.id||null)
      else if(event==='SIGNED_OUT'||event==='SIGNED_IN')setRecoveryUserId(null)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  // The profiles row (role, name, company) is fetched separately since it
  // lives in its own table — re-fetch whenever the signed-in user changes.
  useEffect(() => {
    let active = true
    const userId = session?.user?.id
    setProfileErrorFor(null)
    if (!userId) {
      setProfile(null)
      setProfileLoadedFor(null)
      return
    }
    setProfile(null)
    setProfileLoadedFor(null)
    getProfile(userId)
      .then((p) => active && setProfile(p))
      .catch(() => active && setProfileErrorFor(userId))
      .finally(() => active && setProfileLoadedFor(userId))
    return () => {
      active = false
    }
  }, [session?.user?.id,profileAttempt])

  const signUp = async ({ email, password, fullName, role, companyName }) => {
    const { data,error } = await pacedAuth('email',()=>supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: (import.meta.env.VITE_NATIVE==="1"?"https://jetona.ru":window.location.origin)+'/auth',
        data: {
          full_name: fullName,
          role,
          company_name: companyName || null,
        },
      },
    }))
    if (error) throw error
    return data
  }

  const resendConfirmation=async email=>{
    const {error}=await pacedAuth('email',()=>supabase.auth.resend({type:'signup',email,options:{emailRedirectTo:(import.meta.env.VITE_NATIVE==="1"?"https://jetona.ru":window.location.origin)+'/auth'}}))
    if(error)throw error
  }

  const signIn = async ({ email, password }) => {
    const { error } = await pacedAuth('login',()=>supabase.auth.signInWithPassword({ email, password }))
    if (error) throw error
  }

  const signOut = async () => {
    try{localStorage.removeItem('jetuna:mini-account')}catch{/* storage disabled */}
    await supabase.auth.signOut()
  }

  // Redirects the whole page to Google's consent screen; control never
  // returns to the caller on success — Supabase brings the visitor back to
  // redirectTo with the session already established, and onAuthStateChange
  // above picks it up from there. redirectTo must be listed under Redirect
  // URLs in the Supabase Auth settings or Supabase will reject it.
  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${(import.meta.env.VITE_NATIVE==="1"?"https://jetona.ru":window.location.origin)}/account` },
    })
    if (error) throw error
  }

  // Sends a "reset your password" email. The link inside brings the visitor
  // back to redirectTo with a temporary recovery session already established
  // (same detectSessionInUrl mechanism as Google sign-in above) — the
  // /auth/reset page then calls updatePassword() below to finish the job.
  // redirectTo must be listed under Redirect URLs in the Supabase Auth
  // settings or Supabase will reject it.
  const sendPasswordReset = async (email) => {
    const { error } = await pacedAuth('email',()=>supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${(import.meta.env.VITE_NATIVE==="1"?"https://jetona.ru":window.location.origin)}/auth/reset`,
    }))
    if (error) throw error
  }

  // Sets a new password for whoever is in the current session. Only safe to
  // call once a recovery session is active (see /auth/reset), since it acts
  // on "the current user", not a specific email/token pair.
  const updatePassword = async (password) => {
    if(!recoveryUserId||session?.user?.id!==recoveryUserId)throw Error('Recovery session required')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
    setRecoveryUserId(null)
  }

  // Never expose a previous account's profile while a new profile is loading.
  const currentProfile = session?.user?.id && !session.user.is_anonymous && profileLoadedFor === session.user.id ? profile : null
  const value = {
    session,
    user: session?.user || null,
    profile: currentProfile,
    profileError: Boolean(session?.user?.id && profileErrorFor===session.user.id),
    reloadProfile: () => {setProfileLoadedFor(null);retryProfile(n=>n+1)},
    profileLoading: Boolean(session?.user?.id && profileLoadedFor !== session.user.id),
    loading,
    isOrganizer: currentProfile?.role === 'organizer',
    // profiles.is_admin gates the /admin manual-payment-confirmation page —
    // separate from the organizer role, since it's the site admin (Bakh)
    // confirming SBP/bank-transfer payments across every organizer's events,
    // not an organizer managing their own (see RequireAdmin in App.jsx).
    isAdmin: !!currentProfile?.is_admin,
    recoveryReady:!!recoveryUserId&&recoveryUserId===session?.user?.id,
    resendConfirmation,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    sendPasswordReset,
    updatePassword,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
