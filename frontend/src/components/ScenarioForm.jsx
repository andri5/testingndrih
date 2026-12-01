import { useState } from 'react'
import { Button, Input, Alert } from './ui'
import { findSqlInjectionInForm, SQLI_REJECT_MESSAGE } from '../utils/sqlInjectionGuard'

function normalizeUrlInput(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function isValidUrl(string) {
  try {
    const parsed = new URL(string)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function initialFolderId(initialScenario, defaultFolderId) {
  if (initialScenario) {
    return initialScenario.folderId || initialScenario.folder?.id || ''
  }
  return defaultFolderId || ''
}

export function ScenarioForm({
  onSubmit,
  initialScenario = null,
  isLoading = false,
  folderOptions = [],
  defaultFolderId = null,
}) {
  const [formData, setFormData] = useState({
    name: initialScenario?.name || '',
    description: initialScenario?.description || '',
    url: initialScenario?.url || '',
    folderId: initialFolderId(initialScenario, defaultFolderId),
  })
  const [errors, setErrors] = useState({})
  const [showAlert, setShowAlert] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
      }))
    }
  }

  const validate = () => {
    const newErrors = {}
    if (!formData.name.trim()) {
      newErrors.name = 'Case name is required'
    }
    const url = formData.url.trim()
    if (url) {
      const normalized = normalizeUrlInput(url)
      if (!isValidUrl(normalized)) {
        newErrors.url = 'Please enter a valid URL (e.g. https://example.com)'
      }
    }
    const sqli = findSqlInjectionInForm({
      name: formData.name,
      description: formData.description,
      url: formData.url,
    })
    if (sqli) {
      newErrors[sqli.field] = SQLI_REJECT_MESSAGE
    }
    return newErrors
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const newErrors = validate()

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      setShowAlert(true)
      return
    }

    const payload = {
      name: formData.name.trim(),
      description: formData.description,
      url: normalizeUrlInput(formData.url),
      folderId: formData.folderId ? formData.folderId : null,
    }

    try {
      await onSubmit(payload)
      if (!initialScenario) {
        setFormData({
          name: '',
          description: '',
          url: '',
          folderId: defaultFolderId || '',
        })
      }
      setErrors({})
      setShowAlert(false)
    } catch {
      setShowAlert(true)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {showAlert && Object.keys(errors).length > 0 && (
        <Alert
          type="error"
          message="Please fix the errors below"
          onClose={() => setShowAlert(false)}
        />
      )}

      <Input
        label="Case Name"
        name="name"
        placeholder="Enter case name"
        value={formData.name}
        onChange={handleChange}
        error={errors.name}
        disabled={isLoading}
        required
      />

      <div>
        <label className="block text-sm font-medium text-ink-muted mb-1" htmlFor="scenario-folder">
          Simpan di folder
        </label>
        <select
          id="scenario-folder"
          name="folderId"
          value={formData.folderId}
          onChange={handleChange}
          disabled={isLoading}
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-surface-border bg-surface text-ink focus:outline-none focus:ring-1 focus:ring-brand focus:border-brand disabled:opacity-50"
        >
          <option value="">No folder</option>
          {folderOptions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-ink-subtle">
          Idealnya pilih folder fitur (leaf) di dalam project.
        </p>
      </div>

      <Input
        label="URL to Test (optional)"
        name="url"
        type="text"
        inputMode="url"
        autoComplete="url"
        placeholder="https://example.com — can set later via Record"
        value={formData.url}
        onChange={handleChange}
        error={errors.url}
        disabled={isLoading}
      />

      <div>
        <label className="block text-sm font-medium text-ink-muted mb-1">
          Description (Optional)
        </label>
        <textarea
          name="description"
          placeholder="Describe what this case tests"
          value={formData.description}
          onChange={handleChange}
          disabled={isLoading}
          rows="3"
          className="w-full px-3 py-2 text-sm rounded-lg border border-surface-border bg-surface text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-1 focus:ring-brand focus:border-brand disabled:opacity-50"
        />
      </div>

      <Button type="submit" variant="primary" disabled={isLoading}>
        {isLoading ? 'Saving...' : initialScenario ? 'Update Case' : 'Create Case'}
      </Button>
    </form>
  )
}
