/**
 * Desbloqueio por digital / Face ID neste aparelho (WebAuthn, autenticador do próprio celular).
 * O login de verdade continua sendo e-mail e senha no servidor; a biometria só destrava o
 * app neste aparelho, sem digitar a senha de novo, e funciona sem internet.
 */
const CHAVE = 'radarnocampo.biometria'

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)))
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const aleatorio = () => crypto.getRandomValues(new Uint8Array(32))

export async function biometriaDisponivel() {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

export function biometriaAtiva(): { id: string; email: string } | null {
  try {
    const v = localStorage.getItem(CHAVE)
    return v ? JSON.parse(v) : null
  } catch {
    return null
  }
}

export async function ativarBiometria(email: string, nome: string) {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: aleatorio(),
      rp: { name: 'Radar no Campo' },
      user: { id: new TextEncoder().encode(email), name: email, displayName: nome || email },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Não foi possível ativar.')
  localStorage.setItem(CHAVE, JSON.stringify({ id: b64(cred.rawId), email }))
}

export function desativarBiometria() {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    /* nada */
  }
}

/** Pede a digital / Face ID. Resolve true se a pessoa confirmou. */
export async function desbloquear(): Promise<boolean> {
  const b = biometriaAtiva()
  if (!b) return true
  try {
    const r = await navigator.credentials.get({
      publicKey: { challenge: aleatorio(), allowCredentials: [{ type: 'public-key', id: deB64(b.id) }], userVerification: 'required', timeout: 60000 },
    })
    return !!r
  } catch {
    return false
  }
}

const SESSAO = 'radarnocampo.destravado'
export const destravadoNestaAbertura = () => {
  try {
    return sessionStorage.getItem(SESSAO) === '1'
  } catch {
    return false
  }
}
export const marcarDestravado = () => {
  try {
    sessionStorage.setItem(SESSAO, '1')
  } catch {
    /* nada */
  }
}
