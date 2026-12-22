// The UI gate is defense in depth; the database separately enforces aal2.
export function classifyAdminMfa(assurance, factors) {
  const all = Array.isArray(factors?.all) ? factors.all : []
  const verified = all.filter(f => f.factor_type === 'totp' && f.status === 'verified' && typeof f.id === 'string')
  const unfinished = all.filter(f => f.factor_type === 'totp' && f.status === 'unverified' && typeof f.id === 'string')
  const verifiedSession = assurance?.currentLevel === 'aal2' && assurance?.nextLevel === 'aal2'
  if (verifiedSession && verified.length) return {mode:'ready', verified, unfinished}
  if (verified.length) return {mode:'challenge', verified, unfinished}
  if (assurance?.currentLevel !== 'aal1' && assurance?.currentLevel !== 'aal2') return {mode:'error', verified:[], unfinished:[]}
  return {mode:'enroll', verified, unfinished}
}
export async function inspectAdminMfa(auth, accessToken) {
  if (!accessToken) throw new Error('Authenticated session required')
  const assurance = await auth.mfa.getAuthenticatorAssuranceLevel(accessToken)
  if (assurance.error || !assurance.data) throw new Error('MFA assurance unavailable')
  const factors = await auth.mfa.listFactors()
  if (factors.error || !factors.data) throw new Error('MFA factors unavailable')
  return classifyAdminMfa(assurance.data, factors.data)
}
