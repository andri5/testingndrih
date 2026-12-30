import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AiGuideWidget from '../AiGuideWidget.jsx'
import { aiAPI } from '../../services/api'
import { useAppI18nStore } from '../../store/appI18nStore'

vi.mock('../../services/api', () => ({
  aiAPI: {
    status: vi.fn(),
    chat: vi.fn(),
  },
}))

const readyStatus = {
  data: {
    success: true,
    enabled: true,
    model: 'deepseek-chat',
    quota: { canUse: true, blockedReason: null, remaining: 5, dailyLimit: 15, dailyUsed: 0 },
  },
}

const TEMPLATES = [
  'How do I create a Test Run?',
  'What is the difference between Manual and Automated mode?',
  'How do I share a bug with a developer?',
  'How do I search everything with Ctrl+K?',
]

function renderWidget() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AiGuideWidget />
    </MemoryRouter>
  )
}

async function openPanel() {
  fireEvent.click(screen.getByRole('button', { name: 'Open AI guide' }))
  return screen.findByRole('dialog', { name: 'AI Guide' })
}

describe('AiGuideWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    localStorage.clear()
    useAppI18nStore.setState({ lang: 'en' })
  })

  it('opens the panel, checks AI status, and shows 4 sample questions', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    renderWidget()

    expect(await openPanel()).toBeInTheDocument()
    await waitFor(() => expect(aiAPI.status).toHaveBeenCalledTimes(1))

    for (const question of TEMPLATES) {
      expect(await screen.findByRole('button', { name: question })).toBeInTheDocument()
    }
    expect(screen.getByText('5 of 15 AI questions left today')).toBeInTheDocument()
  })

  it('sends a sample question when clicked and renders the AI reply', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockResolvedValue({
      data: {
        success: true,
        reply: 'Open Test Runs -> Create Run.',
        quota: { ...readyStatus.data.quota, remaining: 4 },
      },
    })
    renderWidget()
    await openPanel()

    fireEvent.click(await screen.findByRole('button', { name: TEMPLATES[0] }))

    await waitFor(() => expect(aiAPI.chat).toHaveBeenCalledTimes(1))
    expect(aiAPI.chat).toHaveBeenCalledWith(
      expect.objectContaining({
        message: TEMPLATES[0],
        lang: 'en',
        page: '/dashboard',
      })
    )
    expect(await screen.findByText('Open Test Runs -> Create Run.')).toBeInTheDocument()
    expect(screen.getByText(TEMPLATES[0])).toBeInTheDocument()
    expect(screen.getByText('4 of 15 AI questions left today')).toBeInTheDocument()
  })

  it('renders **bold** markdown from the AI reply as bold text', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockResolvedValue({
      data: { success: true, reply: 'Open **Test Runs** -> Create Run.' },
    })
    renderWidget()
    await openPanel()

    fireEvent.click(await screen.findByRole('button', { name: TEMPLATES[0] }))

    const strong = await screen.findByText('Test Runs')
    expect(strong.tagName).toBe('STRONG')
    expect(strong.closest('p')).toHaveTextContent('Open Test Runs -> Create Run.')
  })

  it('renders "-" bullets as a tidy unordered list after the lead-in paragraph', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockResolvedValue({
      data: {
        success: true,
        reply: 'Cara buat skenario test:\n- Buka Cases -> New case\n- Isi Details\n- Simpan',
      },
    })
    renderWidget()
    await openPanel()

    fireEvent.click(await screen.findByRole('button', { name: TEMPLATES[0] }))

    const list = await screen.findByRole('list')
    expect(list.tagName).toBe('UL')
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Buka Cases -> New case')
    expect(items[1]).toHaveTextContent('Isi Details')
    expect(items[2]).toHaveTextContent('Simpan')
    expect(list.previousElementSibling).toHaveTextContent('Cara buat skenario test:')
    expect(list.previousElementSibling).toHaveClass('font-semibold')
  })

  it('renders numbered lines as an ordered list and `code` spans as code', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockResolvedValue({
      data: {
        success: true,
        reply: '1. Buka `Cases`\n2. Klik New case\n3. Simpan',
      },
    })
    renderWidget()
    await openPanel()

    fireEvent.click(await screen.findByRole('button', { name: TEMPLATES[0] }))

    const list = await screen.findByRole('list')
    expect(list.tagName).toBe('OL')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    const code = await screen.findByText('Cases')
    expect(code.tagName).toBe('CODE')
  })

  it('sends a typed question on Enter and keeps it in history on the next turn', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat
      .mockResolvedValueOnce({ data: { success: true, reply: 'First answer' } })
      .mockResolvedValueOnce({ data: { success: true, reply: 'Second answer' } })
    renderWidget()
    await openPanel()

    const textarea = await screen.findByLabelText('Ask about this app…')
    await waitFor(() => expect(textarea).not.toBeDisabled())

    fireEvent.change(textarea, { target: { value: 'Halo' } })
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(await screen.findByText('First answer')).toBeInTheDocument()

    fireEvent.change(textarea, { target: { value: 'Lanjut' } })
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(await screen.findByText('Second answer')).toBeInTheDocument()

    const secondCall = aiAPI.chat.mock.calls[1][0]
    expect(secondCall.message).toBe('Lanjut')
    expect(secondCall.history).toEqual([
      { role: 'user', content: 'Halo' },
      { role: 'assistant', content: 'First answer' },
    ])
  })

  it('shows the server error when chat fails', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockRejectedValue({
      response: {
        status: 402,
        data: { success: false, message: 'Kredit/saldo provider AI habis.' },
      },
    })
    renderWidget()
    await openPanel()

    const textarea = await screen.findByLabelText('Ask about this app…')
    await waitFor(() => expect(textarea).not.toBeDisabled())
    fireEvent.change(textarea, { target: { value: 'Halo' } })
    fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(await screen.findByRole('alert')).toHaveTextContent('Kredit/saldo provider AI habis.')
  })

  it('shows a blocked notice and disables input when AI is not configured', async () => {
    aiAPI.status.mockResolvedValue({
      data: {
        success: true,
        enabled: false,
        model: null,
        quota: { canUse: false, blockedReason: 'not_configured', remaining: 0 },
      },
    })
    renderWidget()
    await openPanel()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'AI is not configured on the server yet'
    )
    expect(screen.getByLabelText('Ask about this app…')).toBeDisabled()
    expect(screen.queryByRole('button', { name: TEMPLATES[0] })).not.toBeInTheDocument()
  })

  it('uses Indonesian labels, templates, and lang payload when app language is id', async () => {
    useAppI18nStore.setState({ lang: 'id' })
    aiAPI.status.mockResolvedValue(readyStatus)
    aiAPI.chat.mockResolvedValue({ data: { success: true, reply: 'Buka Test Runs > Create Run.' } })
    renderWidget()

    fireEvent.click(screen.getByRole('button', { name: 'Buka AI Guide' }))
    expect(await screen.findByRole('dialog', { name: 'AI Guide' })).toBeInTheDocument()

    const template = await screen.findByRole('button', { name: 'Bagaimana cara membuat Test Run?' })
    expect(
      screen.getByRole('button', { name: 'Apa bedanya mode Manual dan Automated?' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Bagaimana cara share bug ke developer?' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Bagaimana cara mencari semua data dengan Ctrl+K?' })
    ).toBeInTheDocument()
    expect(screen.getByText('Sisa 5 dari 15 pertanyaan AI hari ini')).toBeInTheDocument()

    fireEvent.click(template)
    await waitFor(() => expect(aiAPI.chat).toHaveBeenCalledTimes(1))
    expect(aiAPI.chat).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Bagaimana cara membuat Test Run?', lang: 'id' })
    )
    expect(await screen.findByText('Buka Test Runs > Create Run.')).toBeInTheDocument()
  })

  it('drags the panel by its header, remembers the position, and resets on double-click', async () => {
    aiAPI.status.mockResolvedValue(readyStatus)
    renderWidget()
    await openPanel()

    const dialog = screen.getByRole('dialog', { name: 'AI Guide' })
    const header = screen.getByTitle('Drag to move · double-click to reset position')
    // jsdom has no layout — stub the panel rect so the viewport clamp is deterministic.
    dialog.getBoundingClientRect = () => ({
      left: 300,
      top: 100,
      width: 300,
      height: 300,
      right: 600,
      bottom: 400,
      x: 300,
      y: 100,
      toJSON: () => ({}),
    })

    fireEvent.pointerDown(header, { button: 0, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(window, { clientX: 160, clientY: 140 })
    fireEvent.pointerUp(window)

    expect(dialog.style.transform).toBe('translate(60px, 40px)')
    expect(JSON.parse(localStorage.getItem('tsn.aiChatPos'))).toEqual({ dx: 60, dy: 40 })

    fireEvent.doubleClick(header)
    expect(dialog.style.transform).toBe('')
    expect(localStorage.getItem('tsn.aiChatPos')).toBeNull()
  })

  it('resets the conversation from the header button', async () => {
    sessionStorage.setItem(
      'tsn.aiChat.v1',
      JSON.stringify([
        { role: 'user', content: 'Halo' },
        { role: 'assistant', content: 'Hai!' },
      ])
    )
    aiAPI.status.mockResolvedValue(readyStatus)
    renderWidget()
    await openPanel()

    expect(screen.getByText('Hai!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reset chat' }))

    expect(screen.queryByText('Hai!')).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: TEMPLATES[0] })).toBeInTheDocument()
    expect(sessionStorage.getItem('tsn.aiChat.v1')).toBeNull()
  })

  it('shows the unlimited advanced-mode label and a longer input cap for power users', async () => {
    aiAPI.status.mockResolvedValue({
      data: {
        success: true,
        enabled: true,
        model: 'deepseek-chat',
        quota: {
          unlimited: true,
          canUse: true,
          blockedReason: null,
          remaining: null,
          dailyLimit: null,
          dailyUsed: 3,
        },
      },
    })
    renderWidget()
    await openPanel()

    expect(await screen.findByText('Unlimited AI · advanced mode')).toBeInTheDocument()
    expect(screen.queryByText(/AI questions left today/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('Ask about this app…')).toHaveAttribute('maxlength', '6000')
  })
})
