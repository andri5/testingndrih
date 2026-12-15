import { useState } from 'react'
import { Button, Input, Alert } from './ui'
import { findSqlInjectionInForm, SQLI_REJECT_MESSAGE } from '../utils/sqlInjectionGuard'
import { FIELD_RULES, sanitizeFieldInput, validateField } from '../utils/validation'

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
    polarity: initialScenario?.polarity || 'POSITIVE',
  })
  const [errors, setErrors] = useState({})
  const [showAlert, setShowAlert] = useState(false)

  // `name` is passed explicitly because shared Input's fieldKind wrapper does not preserve e.target.name
  const handleChange = (name, value, kind) => {
    if (kind) value = sanitizeFieldInput(kind, value)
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
    const sqli = findSqlInjectionInForm({
      name: formData.name,
      description: formData.description,
      url: formData.url,
    })
    if (sqli) {
      newErrors[sqli.field] = SQLI_REJECT_MESSAGE
      return newErrors
    }
    const nameError = validateField('title', formData.name, {
      required: true,
      requiredMessage: 'Case name is required',
      label: 'Case name',
    })
    if (nameError) newErrors.name = nameError
    const descError = validateField('description', formData.description, { label: 'Description' })
    if (descError) newErrors.description = descError
    const url = formData.url.trim()
    if (url) {
      const urlError = validateField('url', url, { label: 'URL' })
      if (urlError) {
        newErrors.url = urlError
      } else if (!isValidUrl(normalizeUrlInput(url))) {
        newErrors.url = 'Please enter a valid URL (e.g. https://example.com)'
      }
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
      polarity: formData.polarity,
    }

    try {
      await onSubmit(payload)
      if (!initialScenario) {
        setFormData({
          name: '',
          description: '',
          url: '',
          folderId: defaultFolderId || '',
          polarity: 'POSITIVE',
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
        fieldKind="title"
        onChange={(e) => handleChange('name', e.target.value, 'title')}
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
          onChange={(e) => handleChange('folderId', e.target.value)}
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

      <div>
        <label className="block text-sm font-medium text-ink-muted mb-1" htmlFor="scenario-polarity">
          Jenis Skenario
        </label>
        <select
          id="scenario-polarity"
          name="polarity"
          value={formData.polarity}
          onChange={(e) => handleChange('polarity', e.target.value)}
          disabled={isLoading}
          className="w-full px-3 py-2.5 text-sm rounded-lg border border-surface-border bg-surface text-ink focus:outline-none focus:ring-1 focus:ring-brand focus:border-brand disabled:opacity-50"
        >
          <option value="POSITIVE">Positif — happy path (data valid)</option>
          <option value="NEGATIVE">Negatif — error / invalid path</option>
        </select>
        <p className="mt-1 text-[11px] text-ink-subtle">
          Positif = skenario normal; Negatif = validasi / input salah / akses ditolak.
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
        fieldKind="url"
        onChange={(e) => handleChange('url', e.target.value, 'url')}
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
          maxLength={FIELD_RULES.description.max}
          onChange={(e) => handleChange('description', e.target.value, 'description')}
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
