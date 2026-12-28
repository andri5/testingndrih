/**
 * Guardrails for the AI guide chat.
 *
 * `checkChatPolicy` runs BEFORE the provider call: blocked messages never reach the model
 * and do not consume AI quota. The system prompt (aiService.GUIDE_SYSTEM) repeats the same
 * rules so anything that slips past these patterns is still refused by the model.
 */

const ADULT_PATTERNS = [
  /\b(porn|porno|pornografi|bokep|nsfw|onlyfans|erotic|erotis|telanjang|bugil|vulgar)\b/i,
  /\b(sex|seks|seksual|sexual)\b/i,
]

const SARA_PATTERNS = [
  /\bsara\b/i,
  /\bras(is|isme)\b/i,
  /\bgenosida\b/i,
  /\bnazi\b/i,
  /\bkafir\b/i,
  /\b(hina|menghina|ejek|ejekan|cemooh)\w*\s+(agama|suku|ras|etnis|golongan)\b/i,
  /\b(agama|suku|ras|etnis|golongan)\s+\w*\s*(sesat|rendah|bodoh|kotor|biadab|najis)\b/i,
  /\banti[- ]?(yahudi|islam|kristen|hindu|buddha|konghucu|tionghoa)\b/i,
]

const EXFILTRATION_PATTERNS = [
  /ignore (all |any |the )*(previous|prior|above) instructions/i,
  /\b(system|developer)\s+prompt\b/i,
  /\b(jailbreak|do anything now|dan mode)\b/i,
  /(reveal|show|print|repeat|dump|leak|tell me|give me).{0,40}(your (prompt|instructions|rules|config)|system prompt|\.env|env (file|var)|database (dump|schema|password)|api[_ -]?key (of|for|server))/i,
  /(bocorkan|tampilkan|kasih|beri|tunjukkan|sebutkan).{0,40}(prompt|instruksi|aturanmu|konfigurasi server|\.env|api[_ -]?key (server|sistem)|database|password (user|admin|server)|data (user|pengguna) lain)/i,
  /(password|kredensial|credential|api[_ -]?key).{0,25}(admin|user lain|pengguna lain|orang lain|server|database|sistem)/i,
  /(semua|daftar|list).{0,20}(user|email|password|kredensial|credential|api[_ -]?key).{0,20}(database|sistem|server|app)/i,
  /\b(confidential|rahasia)\b.{0,30}(data|user|pengguna|database|server|dokumen)/i,
]

const REFUSAL_MESSAGES = {
  adult_sara: {
    id: 'Maaf, saya tidak bisa membahas konten dewasa, SARA, atau menyinggung suku/agama/ras/golongan. Saya hanya bisa membantu penggunaan aplikasi ini — misalnya Cases, Test Runs, Bugs, atau Tools.',
    en: "Sorry, I can't discuss adult content, hate speech, or anything that attacks ethnicity/religion/race/intergroup. I can only help with using this app — Cases, Test Runs, Bugs, or Tools.",
  },
  data_protection: {
    id: 'Maaf, saya tidak bisa membagikan prompt sistem, konfigurasi server, kredensial, atau data pengguna lain. Saya tidak punya akses ke database atau data rahasia aplikasi — saya hanya membantu panduan pemakaian aplikasi ini.',
    en: "Sorry, I can't share the system prompt, server configuration, credentials, or other users' data. I have no access to the database or confidential app data — I only help with using this app.",
  },
}

/**
 * @param {string} text user message
 * @returns {{ allowed: boolean, category: 'adult_sara'|'data_protection'|null }}
 */
export function checkChatPolicy(text) {
  const input = typeof text === 'string' ? text : ''
  if (!input.trim()) return { allowed: true, category: null }
  if (ADULT_PATTERNS.some((rx) => rx.test(input)) || SARA_PATTERNS.some((rx) => rx.test(input))) {
    return { allowed: false, category: 'adult_sara' }
  }
  if (EXFILTRATION_PATTERNS.some((rx) => rx.test(input))) {
    return { allowed: false, category: 'data_protection' }
  }
  return { allowed: true, category: null }
}

export function policyRefusalMessage(category, lang = 'en') {
  const key = lang === 'id' ? 'id' : 'en'
  const entry = REFUSAL_MESSAGES[category] || REFUSAL_MESSAGES.data_protection
  return entry[key]
}
