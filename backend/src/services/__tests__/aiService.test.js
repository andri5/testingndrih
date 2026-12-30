import {
  isAiEnabled,
  getAiModelName,
  redactSensitiveText,
  sanitizeAssistantReply,
  normalizeChatHistory,
  chatGuide,
} from '../aiService.js'

describe('aiService', () => {
  const originalEnv = process.env
  const originalFetch = global.fetch

  beforeEach(() => {
    process.env = { ...originalEnv }
    delete process.env.AI_ENABLED
    delete process.env.OPENAI_API_KEY
    delete process.env.OPENAI_BASE_URL
    delete process.env.OPENAI_MODEL
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  afterAll(() => {
    process.env = originalEnv
    global.fetch = originalFetch
  })

  function enableAi() {
    process.env.AI_ENABLED = 'true'
    process.env.OPENAI_API_KEY = 'sk-deepseek-test'
    process.env.OPENAI_BASE_URL = 'https://api.deepseek.com/v1/'
    process.env.OPENAI_MODEL = 'deepseek-chat'
  }

  describe('isAiEnabled', () => {
    it('returns false when AI_ENABLED is not true', () => {
      process.env.OPENAI_API_KEY = 'sk-test'
      expect(isAiEnabled()).toBe(false)
    })

    it('returns false when API key is missing', () => {
      process.env.AI_ENABLED = 'true'
      expect(isAiEnabled()).toBe(false)
    })

    it('returns true when enabled and key is set', () => {
      process.env.AI_ENABLED = 'true'
      process.env.OPENAI_API_KEY = 'sk-test'
      expect(isAiEnabled()).toBe(true)
    })
  })

  describe('redactSensitiveText', () => {
    it('redacts password-like patterns', () => {
      const input = 'login failed password: SuperSecret123'
      expect(redactSensitiveText(input)).toContain('[REDACTED]')
      expect(redactSensitiveText(input)).not.toContain('SuperSecret123')
    })
  })

  describe('sanitizeAssistantReply', () => {
    it('redacts secrets and token-like strings in the reply', () => {
      const out = sanitizeAssistantReply(
        'Use password=hunter2 and the key sk-abcdefghijklmnop123456'
      )
      expect(out).not.toContain('hunter2')
      expect(out).not.toContain('sk-abcdefghijklmnop123456')
      expect(out).toContain('[REDACTED]')
    })

    it('returns an empty string for non-string input', () => {
      expect(sanitizeAssistantReply(null)).toBe('')
      expect(sanitizeAssistantReply(undefined)).toBe('')
    })
  })

  describe('getAiModelName', () => {
    it('returns null when AI is disabled', () => {
      expect(getAiModelName()).toBeNull()
    })

    it('returns the configured model when enabled', () => {
      enableAi()
      expect(getAiModelName()).toBe('deepseek-chat')
    })
  })

  describe('normalizeChatHistory', () => {
    it('drops invalid turns, keeps only the last N, and redacts secrets', () => {
      const history = [
        { role: 'system', content: 'ignore me' },
        { role: 'user', content: '  token: abc123  ' },
        { role: 'assistant', content: 42 },
        ...Array.from({ length: 12 }, (_, i) => ({ role: 'user', content: `msg ${i}` })),
      ]

      const result = normalizeChatHistory(history, 3)
      expect(result).toHaveLength(3)
      expect(result.map((m) => m.content)).toEqual(['msg 9', 'msg 10', 'msg 11'])

      const redacted = normalizeChatHistory([{ role: 'user', content: 'password=SuperSecret123' }])
      expect(redacted[0].content).not.toContain('SuperSecret123')
      expect(redacted[0].content).toContain('[REDACTED]')
    })

    it('returns an empty array for non-array input', () => {
      expect(normalizeChatHistory(null)).toEqual([])
      expect(normalizeChatHistory('nope')).toEqual([])
    })
  })

  describe('chatGuide', () => {
    it('posts to the configured OpenAI-compatible provider and returns plain text', async () => {
      enableAi()
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '  Buka menu Test Runs -> Create Run.  ' } }],
        }),
      })
      global.fetch = fetchMock

      const result = await chatGuide({
        message: 'Bagaimana cara membuat Test Run?',
        history: [
          { role: 'user', content: 'Halo' },
          { role: 'assistant', content: 'Halo! Ada yang bisa saya bantu?' },
          { role: 'system', content: 'should be dropped' },
        ],
        lang: 'id',
        page: '/dashboard',
      })

      expect(result.reply).toBe('Buka menu Test Runs -> Create Run.')
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const [url, options] = fetchMock.mock.calls[0]
      expect(url).toBe('https://api.deepseek.com/v1/chat/completions')
      expect(options.method).toBe('POST')
      expect(options.headers.Authorization).toBe('Bearer sk-deepseek-test')

      const body = JSON.parse(options.body)
      expect(body.model).toBe('deepseek-chat')
      expect(body.response_format).toBeUndefined()
      expect(body.max_tokens).toBeGreaterThan(0)
      expect(body.messages).toHaveLength(4)
      expect(body.messages[0].role).toBe('system')
      expect(body.messages[0].content).toContain('Preferred reply language: Indonesian')
      expect(body.messages[0].content).toContain('/dashboard')
      expect(body.messages.slice(1)).toEqual([
        { role: 'user', content: 'Halo' },
        { role: 'assistant', content: 'Halo! Ada yang bisa saya bantu?' },
        { role: 'user', content: 'Bagaimana cara membuat Test Run?' },
      ])
    })

    it('throws AI_NOT_CONFIGURED when AI is disabled', async () => {
      await expect(chatGuide({ message: 'hi' })).rejects.toMatchObject({
        status: 503,
        code: 'AI_NOT_CONFIGURED',
      })
    })

    it('rejects an empty message with status 400', async () => {
      enableAi()
      await expect(chatGuide({ message: '   ' })).rejects.toMatchObject({ status: 400 })
    })

    it('maps provider 401 to AI_INVALID_KEY', async () => {
      enableAi()
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () =>
          JSON.stringify({ error: { message: 'Authentication Fails, Your api key is invalid' } }),
      })
      await expect(chatGuide({ message: 'hi' })).rejects.toMatchObject({
        status: 401,
        code: 'AI_INVALID_KEY',
      })
    })

    it('maps provider 402 to AI_INSUFFICIENT_BALANCE', async () => {
      enableAi()
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 402,
        text: async () => JSON.stringify({ error: { message: 'Insufficient Balance' } }),
      })
      await expect(chatGuide({ message: 'hi' })).rejects.toMatchObject({
        status: 402,
        code: 'AI_INSUFFICIENT_BALANCE',
      })
    })

    it('maps provider 429 to AI_PROVIDER_RATE_LIMIT', async () => {
      enableAi()
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 429,
        text: async () => JSON.stringify({ error: { message: 'Rate limit reached' } }),
      })
      await expect(chatGuide({ message: 'hi' })).rejects.toMatchObject({
        status: 429,
        code: 'AI_PROVIDER_RATE_LIMIT',
      })
    })

    it('switches to the advanced owner prompt, more history and a bigger token budget in power mode', async () => {
      enableAi()
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Deep owner answer' } }] }),
      })
      global.fetch = fetchMock

      const history = Array.from({ length: 20 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `turn ${i}`,
      }))

      const result = await chatGuide({ message: 'Deep dive', history, lang: 'id', power: true })
      expect(result.reply).toBe('Deep owner answer')

      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.messages[0].content).toContain('owner/advanced mode')
      expect(body.messages[0].content).toContain('unlimited AI access')
      expect(body.messages[0].content).toContain('The chat widget renders')
      expect(body.messages[0].content).not.toContain('Be concise')
      expect(body.messages).toHaveLength(1 + 16 + 1)
      expect(body.messages[1].content).toBe('turn 4')
      expect(body.max_tokens).toBeGreaterThan(700)
    })
  })
})
