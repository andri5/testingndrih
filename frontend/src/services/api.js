import axios from 'axios'

const API_BASE = '/api'

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Add token to requests if it exists
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
}, (error) => {
  return Promise.reject(error)
})

// Handle response errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const currentPath = window.location.pathname
    const isAuthPage = [
      '/login',
      '/register',
      '/forgot-password',
      '/session-expired',
    ].includes(currentPath) || currentPath.startsWith('/reset-password/')

    if (error.config?.skipGlobalErrorRedirect) {
      return Promise.reject(error)
    }

    if (status === 401) {
      // Token expired/invalid - clear auth and redirect
      localStorage.removeItem('authToken')
      localStorage.removeItem('user')
      if (!isAuthPage) {
        window.location.href = '/session-expired'
      }
    } else if (status === 403) {
      if (!isAuthPage) {
        window.location.href = '/forbidden'
      }
    } else if (status === 503) {
      const isErrorPage = ['/session-expired', '/forbidden', '/server-error', '/maintenance'].includes(currentPath)
      if (!isAuthPage && !isErrorPage) {
        window.location.href = '/maintenance?reason=maintenance'
      }
    } else if (status >= 500) {
      if (!isAuthPage) {
        window.location.href = '/server-error'
      }
    } else if (!error.response) {
      // Network error / timeout — only redirect if not already on an error page
      const isErrorPage = ['/session-expired', '/forbidden', '/server-error', '/maintenance'].includes(currentPath)
      if (!isAuthPage && !isErrorPage) {
        // Let components handle network errors inline; don't hard-redirect
        // (offline banner handles UI feedback)
      }
    }

    return Promise.reject(error)
  }
)

export const authAPI = {
  register: (email, password, name, captchaToken) =>
    apiClient.post('/auth/register', { email, password, name, captchaToken }),

  login: (email, password, captchaToken) =>
    apiClient.post('/auth/login', { email, password, captchaToken }),
  
  me: () =>
    apiClient.get('/auth/me', { skipGlobalErrorRedirect: true }),
  
  logout: () => {
    localStorage.removeItem('authToken')
    localStorage.removeItem('user')
  }
}

export const userAPI = {
  list: () => apiClient.get('/users'),
  get: (userId) => apiClient.get(`/users/${userId}`),
  create: (payload) => apiClient.post('/users', payload),
  update: (userId, payload) => apiClient.patch(`/users/${userId}`, payload),
  updateRole: (userId, role) =>
    apiClient.patch(`/users/${userId}/role`, { role }),
  setActive: (userId, isActive) =>
    apiClient.patch(`/users/${userId}/active`, { isActive }),
  delete: (userId) => apiClient.delete(`/users/${userId}`),
  activitySummary: () => apiClient.get('/users/activity/summary'),
  activityLog: (userId, limit = 50) =>
    apiClient.get(`/users/${userId}/activity`, { params: { limit } }),
  updateMenus: (userId, menus) =>
    apiClient.patch(`/users/${userId}/menus`, { menus }),
  getMenuDefaults: () => apiClient.get('/users/menus/defaults'),
  updateMenuDefaults: (menus, syncUsers = false) =>
    apiClient.put('/users/menus/defaults', { menus, syncUsers }),
}

export const scenarioAPI = {
  // Scenario CRUD
  create: (name, description, url, extra = {}) =>
    apiClient.post('/scenarios', { name, description, url, ...extra }),
  
  getAll: (skip = 0, take = 15, params = {}) =>
    apiClient.get('/scenarios', { params: { skip, take, ...params } }),
  
  getById: (id) =>
    apiClient.get(`/scenarios/${id}`),

  getRuns: (id, params = {}) =>
    apiClient.get(`/scenarios/${id}/runs`, { params }),

  listAttachments: (id) =>
    apiClient.get(`/scenarios/${id}/attachments`),

  uploadAttachments: (id, files, options = {}) => {
    const form = new FormData()
    ;[...(files || [])].forEach((f) => form.append('files', f))
    if (options.kind) form.append('kind', options.kind)
    return apiClient.post(`/scenarios/${id}/attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  deleteAttachment: (id, attachmentId) =>
    apiClient.delete(`/scenarios/${id}/attachments/${attachmentId}`),

  listStepAttachments: (scenarioId, stepId) =>
    apiClient.get(`/scenarios/${scenarioId}/steps/${stepId}/attachments`),

  uploadStepAttachments: (scenarioId, stepId, files) => {
    const form = new FormData()
    ;[...(files || [])].forEach((f) => form.append('files', f))
    return apiClient.post(`/scenarios/${scenarioId}/steps/${stepId}/attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  deleteStepAttachment: (scenarioId, stepId, attachmentId) =>
    apiClient.delete(`/scenarios/${scenarioId}/steps/${stepId}/attachments/${attachmentId}`),

  update: (id, name, description, url, extra = {}) =>
    apiClient.put(`/scenarios/${id}`, { name, description, url, ...extra }),

  delete: (id) =>
    apiClient.delete(`/scenarios/${id}`),

  duplicate: (id) =>
    apiClient.post(`/scenarios/${id}/duplicate`),

  move: (ids, folderId = null, sortOrders = null) =>
    apiClient.post('/scenarios/move', { ids, folderId, sortOrders }),

  getStats: () =>
    apiClient.get('/scenarios/stats'),

  listTags: () => apiClient.get('/scenarios/tags'),

  reminders: (limit = 8) =>
    apiClient.get('/scenarios/reminders', { params: { limit } }),

  toggleFavorite: (id) => apiClient.patch(`/scenarios/${id}/favorite`),

  updateTags: (id, tags) => apiClient.patch(`/scenarios/${id}/tags`, { tags }),

  getHistory: (id, params = {}) =>
    apiClient.get(`/scenarios/${id}/history`, { params }),

  bulkAssignOwner: (ids, ownerId) =>
    apiClient.post('/scenarios/bulk-assign-owner', { ids, ownerId }),

  // Search
  search: (query, skip = 0, take = 10) =>
    apiClient.get('/search', { params: { q: query, skip, take } }),
  
  searchAdvanced: (params) =>
    apiClient.post('/search/advanced', params),

  // Test Steps
  getSteps: (scenarioId, skip = 0, take = 10, config = {}) =>
    apiClient.get(`/scenarios/${scenarioId}/steps`, {
      params: { skip, take },
      ...config,
    }),
  
  createStep: (scenarioId, stepNumber, type, description, selector, value, metadata, expectedResult) =>
    apiClient.post(`/scenarios/${scenarioId}/steps`, {
      stepNumber,
      type,
      description,
      selector,
      value,
      metadata,
      expectedResult,
    }),
  
  updateStep: (scenarioId, stepId, step) =>
    apiClient.put(`/scenarios/${scenarioId}/steps/${stepId}`, step),
  
  deleteStep: (scenarioId, stepId) =>
    apiClient.delete(`/scenarios/${scenarioId}/steps/${stepId}`),
  
  bulkDeleteSteps: (scenarioId, stepIds) =>
    apiClient.post(`/scenarios/${scenarioId}/steps/bulk-delete`, { stepIds }),
  
  reorderSteps: (scenarioId, stepOrders) =>
    apiClient.put(`/scenarios/${scenarioId}/steps/reorder`, { stepOrders }),

  batchUpdateSteps: (scenarioId, data) =>
    apiClient.put(`/scenarios/${scenarioId}/steps/batch-update`, data),

  getStepTypes: () =>
    apiClient.get('/step-types'),

  // Files & Templates
  uploadFile: (formData) =>
    apiClient.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
  
  createTemplate: (name, description, steps) =>
    apiClient.post('/files/templates', { name, description, steps }),
  
  getTemplate: (id) =>
    apiClient.get(`/files/templates/${id}`),
  
  listTemplates: () =>
    apiClient.get('/files/templates'),
  
  deleteTemplate: (id) =>
    apiClient.delete(`/files/templates/${id}`),
}

export const scenarioFolderAPI = {
  list: () => apiClient.get('/scenario-folders'),
  create: (name, parentId = null) =>
    apiClient.post('/scenario-folders', { name, parentId }),
  update: (id, data) => apiClient.patch(`/scenario-folders/${id}`, data),
  delete: (id) => apiClient.delete(`/scenario-folders/${id}`),
}

export const searchAPI = {
  /** Global search across cases, bugs, runs, folders, chains, environments, schedules, users. */
  global: (q, params = {}) =>
    apiClient.get('/search/global', { params: { q, ...params }, skipGlobalErrorRedirect: true }),
}

export const executionAPI = {
  // Execute scenario (long timeout: execution can take minutes for many steps)
  executeScenario: (scenarioId, options = {}) =>
    apiClient.post(`/executions/scenarios/${scenarioId}`, options, { timeout: 300000 }),

  /** Manual QA checklist — no Playwright / no private-network block */
  startManualRun: (scenarioId) =>
    apiClient.post(`/executions/manual/${scenarioId}/start`),

  getActiveManualRun: (scenarioId) =>
    apiClient.get(`/executions/manual/${scenarioId}/active`, { skipGlobalErrorRedirect: true }),

  recordManualStep: (executionId, testStepId, payload) =>
    apiClient.post(`/executions/manual/${executionId}/steps/${testStepId}`, payload),

  finishManualRun: (executionId) =>
    apiClient.post(`/executions/manual/${executionId}/finish`),

  cancelManualRun: (executionId) =>
    apiClient.post(`/executions/manual/${executionId}/cancel`),

  // Get execution details (may include heavy step results)
  getDetails: (executionId) =>
    apiClient.get(`/executions/${executionId}`, { timeout: 30000 }),
  
  // Get execution history
  getHistory: (scenarioId = null, limit = 20, offset = 0) => {
    const params = { limit, offset }
    if (scenarioId) {
      params.scenarioId = scenarioId
    }
    return apiClient.get('/executions', { params })
  },

  // Cancel execution
  cancel: (executionId) =>
    apiClient.post(`/executions/${executionId}/cancel`),
  
  // Delete execution
  delete: (executionId) =>
    apiClient.delete(`/executions/${executionId}`),
  
  // Get execution statistics
  getStats: (scenarioId = null) => {
    const params = {}
    if (scenarioId) {
      params.scenarioId = scenarioId
    }
    return apiClient.get('/executions/stats/summary', { params })
  },

  // Export execution history as Excel (.xlsx)
  exportExcel: (scenarioId = null, limit = 1000) => {
    const params = { limit }
    if (scenarioId) params.scenarioId = scenarioId
    return apiClient.get('/executions/export/excel', {
      params,
      responseType: 'blob',
      timeout: 60000,
    })
  },

  // Get available browsers for cross-browser testing
  getBrowsers: () =>
    apiClient.get('/executions/browsers'),

  // Test selector on debug session page (kept open 15 min after failure)
  testSelector: (executionId, selector) =>
    apiClient.post(`/executions/${executionId}/test-selector`, { selector }, { skipGlobalErrorRedirect: true }),

  clearHighlight: (executionId) =>
    apiClient.post(`/executions/${executionId}/clear-highlight`, {}, { skipGlobalErrorRedirect: true }),

  createShare: (executionId, options = {}) =>
    apiClient.post(`/executions/${executionId}/share`, options),

  listShares: (executionId) =>
    apiClient.get(`/executions/${executionId}/shares`),

  revokeShare: (executionId, shareId) =>
    apiClient.delete(`/executions/${executionId}/shares/${shareId}`),
}

export const testRunAPI = {
  list: (params = {}) => apiClient.get('/test-runs', { params }),
  create: (data) => apiClient.post('/test-runs', data),
  getById: (id) => apiClient.get(`/test-runs/${id}`),
  update: (id, data) => apiClient.patch(`/test-runs/${id}`, data),
  remove: (id) => apiClient.delete(`/test-runs/${id}`),
  close: (id) => apiClient.post(`/test-runs/${id}/close`),
  addItems: (id, scenarioIds) => apiClient.post(`/test-runs/${id}/items`, { scenarioIds }),
  updateItem: (id, itemId, data) => apiClient.patch(`/test-runs/${id}/items/${itemId}`, data),
  removeItem: (id, itemId) => apiClient.delete(`/test-runs/${id}/items/${itemId}`),
  startManual: (id, itemId) => apiClient.post(`/test-runs/${id}/items/${itemId}/start-manual`),
  retestItem: (id, itemId) => apiClient.post(`/test-runs/${id}/items/${itemId}/retest`),
  retestFailed: (id) => apiClient.post(`/test-runs/${id}/retest-failed`),
  exportReport: (id, format = 'pdf') =>
    apiClient.get(`/test-runs/${id}/export`, {
      params: { format },
      responseType: 'blob',
      timeout: 120000,
      skipGlobalErrorRedirect: true,
    }),
  createShare: (id, data = {}) => apiClient.post(`/test-runs/${id}/share`, data),
  listShares: (id) => apiClient.get(`/test-runs/${id}/shares`),
  revokeShare: (id, shareId) => apiClient.delete(`/test-runs/${id}/shares/${shareId}`),
}

export const recorderAPI = {
  start: (scenarioId, url, mode) =>
    apiClient.post('/recorder/start', { scenarioId, url, ...(mode ? { mode } : {}) }),

  targetInfo: (url) =>
    apiClient.get('/recorder/target-info', { params: { url }, skipGlobalErrorRedirect: true }),

  stop: (scenarioId) =>
    apiClient.post('/recorder/stop', { scenarioId }),

  status: (scenarioId) =>
    apiClient.get(`/recorder/status/${scenarioId}`),

  save: (scenarioId, steps) =>
    apiClient.post(`/recorder/save/${scenarioId}`, { steps }),

  /** Fetch CSP-safe inline recorder bootstrap (text) for console paste */
  fetchInjectScript: (injectScriptUrl) =>
    apiClient.get(injectScriptUrl, {
      responseType: 'text',
      skipGlobalErrorRedirect: true,
      // Absolute URL from startRecording — avoid prefixing /api again
      ...(String(injectScriptUrl).startsWith('http') ? { baseURL: '' } : {}),
    }),

  /** Forward a live step (JWT) — used when client-direct posts via window.opener/parent bridge */
  receiveStep: (scenarioId, step) =>
    apiClient.post(`/recorder/step/${scenarioId}`, step, { skipGlobalErrorRedirect: true }),

  /** Client-direct backup ingest (X-Record-Token) when app tab receives postMessage */
  receiveClientStep: (scenarioId, step, recordToken) =>
    apiClient.post(`/recorder/client-step/${scenarioId}`, step, {
      headers: recordToken ? { 'X-Record-Token': recordToken } : {},
      skipGlobalErrorRedirect: true,
    }),
}

export const apiTestAPI = {
  list: (scenarioId) => apiClient.get(`/api-tests/scenarios/${scenarioId}`),
  create: (scenarioId, data) => apiClient.post(`/api-tests/scenarios/${scenarioId}`, data),
  update: (apiTestId, data) => apiClient.put(`/api-tests/${apiTestId}`, data),
  delete: (apiTestId) => apiClient.delete(`/api-tests/${apiTestId}`),
  run: (apiTestId, options = {}) => apiClient.post(`/api-tests/${apiTestId}/run`, options, { timeout: 60000 }),
  getResults: (apiTestId) => apiClient.get(`/api-tests/${apiTestId}/results`)
}

export const visualRegressionAPI = {
  listBaselines: (scenarioId) =>
    apiClient.get('/visual-regression/baselines', { params: scenarioId ? { scenarioId } : {} }),
  listComparisons: (params = {}) => apiClient.get('/visual-regression/comparisons', { params }),
  capture: (scenarioId, options = {}) =>
    apiClient.post(`/visual-regression/capture/${scenarioId}`, options, { timeout: 600000 }),
  run: (scenarioId, options = {}) =>
    apiClient.post(`/visual-regression/run/${scenarioId}`, options, {
      timeout: 600000,
      validateStatus: (status) => status < 500
    }),
  approve: (comparisonId) => apiClient.post(`/visual-regression/comparisons/${comparisonId}/approve`)
}

export const environmentAPI = {
  list: () => apiClient.get('/environments'),
  create: (data) => apiClient.post('/environments', data),
  update: (environmentId, data) => apiClient.put(`/environments/${environmentId}`, data),
  delete: (environmentId) => apiClient.delete(`/environments/${environmentId}`),
  listVariables: (environmentId) => apiClient.get(`/environments/${environmentId}/variables`),
  getResolved: (environmentId) => apiClient.get(`/environments/${environmentId}/resolved`),
  upsertVariable: (environmentId, data) => apiClient.post(`/environments/${environmentId}/variables`, data),
  deleteVariable: (environmentId, variableId) =>
    apiClient.delete(`/environments/${environmentId}/variables/${variableId}`)
}

export const issueAPI = {
  list: (params = {}) => apiClient.get('/issues', { params }),
  getById: (issueId) => apiClient.get(`/issues/${issueId}`),
  assignees: () => apiClient.get('/issues/assignees'),
  create: (data) => apiClient.post('/issues', data),
  update: (issueId, data) => apiClient.patch(`/issues/${issueId}`, data),
  move: (issueId, data) => apiClient.patch(`/issues/${issueId}/move`, data),
  archiveClosed: () => apiClient.post('/issues/archive-closed'),
  uploadAttachments: (issueId, files) => {
    const form = new FormData()
    ;[...files].forEach((f) => form.append('files', f))
    return apiClient.post(`/issues/${issueId}/attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
  },
  deleteAttachment: (issueId, attachmentId) =>
    apiClient.delete(`/issues/${issueId}/attachments/${attachmentId}`),
  createShare: (issueId, data = {}) => apiClient.post(`/issues/${issueId}/share`, data),
  listShares: (issueId) => apiClient.get(`/issues/${issueId}/shares`),
  revokeShare: (issueId, shareId) => apiClient.delete(`/issues/${issueId}/shares/${shareId}`),
}

export const projectAPI = {
  list: (params = {}) => apiClient.get('/projects', { params }),
  getById: (projectId) => apiClient.get(`/projects/${projectId}`),
  create: (data) => apiClient.post('/projects', data),
  update: (projectId, data) => apiClient.patch(`/projects/${projectId}`, data),
  delete: (projectId) => apiClient.delete(`/projects/${projectId}`),
  createShare: (projectId, data = {}) => apiClient.post(`/projects/${projectId}/share`, data),
  listShares: (projectId) => apiClient.get(`/projects/${projectId}/shares`),
  revokeShare: (projectId, shareId) =>
    apiClient.delete(`/projects/${projectId}/shares/${shareId}`),
}

export const taskAPI = {
  list: (projectId, params = {}) => apiClient.get(`/projects/${projectId}/tasks`, { params }),
  mine: (params = {}) => apiClient.get('/tasks/mine', { params }),
  assignees: () => apiClient.get('/tasks/assignees'),
  getById: (taskId) => apiClient.get(`/tasks/${taskId}`),
  create: (projectId, data) => apiClient.post(`/projects/${projectId}/tasks`, data),
  update: (taskId, data) => apiClient.patch(`/tasks/${taskId}`, data),
  move: (taskId, data) => apiClient.patch(`/tasks/${taskId}/move`, data),
  delete: (taskId) => apiClient.delete(`/tasks/${taskId}`),
  uploadAttachments: (taskId, files) => {
    const form = new FormData()
    ;[...files].forEach((f) => form.append('files', f))
    return apiClient.post(`/tasks/${taskId}/attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
  },
  deleteAttachment: (taskId, attachmentId) =>
    apiClient.delete(`/tasks/${taskId}/attachments/${attachmentId}`),
}

export const notificationAPI = {
  getSettings: () => apiClient.get('/notifications/settings'),
  updateSettings: (data) => apiClient.put('/notifications/settings', data)
}

export const apiTokenAPI = {
  list: () => apiClient.get('/tokens'),
  create: (name, expiresInDays) => apiClient.post('/tokens', { name, expiresInDays }),
  revoke: (tokenId) => apiClient.delete(`/tokens/${tokenId}`)
}

export const chainAPI = {
  // Chain CRUD
  create: (name, description) =>
    apiClient.post('/chains', { name, description }),

  getAll: (limit = 20, offset = 0) =>
    apiClient.get('/chains', { params: { limit, offset } }),

  getById: (chainId) =>
    apiClient.get(`/chains/${chainId}`),

  update: (chainId, name, description, isActive) =>
    apiClient.put(`/chains/${chainId}`, { name, description, isActive }),

  delete: (chainId) =>
    apiClient.delete(`/chains/${chainId}`),

  // Chain Steps
  addStep: (chainId, scenarioId, description, stepNumber, runMode = 'sequential', waitTime = 0, retryCount = 1, stopOnFail = true) =>
    apiClient.post(`/chains/${chainId}/steps`, { scenarioId, description, stepNumber, runMode, waitTime, retryCount, stopOnFail }),

  getSteps: (chainId) =>
    apiClient.get(`/chains/${chainId}/steps`),

  updateStep: (stepId, description, runMode, waitTime, retryCount, stopOnFail) =>
    apiClient.put(`/chains/step/${stepId}`, { description, runMode, waitTime, retryCount, stopOnFail }),

  deleteStep: (stepId) =>
    apiClient.delete(`/chains/step/${stepId}`),

  // Chain Execution
  execute: (chainId, headless = false) =>
    apiClient.post(`/chains/${chainId}/execute`, { headless }, { timeout: 600000 }), // 10 min timeout

  getExecutionHistory: (chainId, limit = 20, offset = 0) =>
    apiClient.get(`/chains/${chainId}/executions`, { params: { limit, offset } }),

  getExecutionDetails: (executionId) =>
    apiClient.get(`/chains/execution/${executionId}`)
}

export const agentAPI = {
  queue: (scenarioId, options = {}) =>
    apiClient.post(`/agent/queue/${scenarioId}`, options),
  listJobs: (params = {}) =>
    apiClient.get('/agent/jobs', { params }),
  getJob: (jobId) =>
    apiClient.get(`/agent/jobs/${jobId}`),
  cancelJob: (jobId) =>
    apiClient.post(`/agent/jobs/${jobId}/cancel`),
  stats: () => apiClient.get('/agent/stats'),
}

export const aiAPI = {
  status: () => apiClient.get('/ai/status', { skipGlobalErrorRedirect: true }),

  chat: ({ message, history = [], lang = 'en', page = '' }) =>
    apiClient.post(
      '/ai/chat',
      { message, history, lang, page },
      { timeout: 60000, skipGlobalErrorRedirect: true }
    ),
}

export const siteAPI = {
  track: (path, lang) =>
    axios.post(`${API_BASE}/site/track`, { path, lang }, { withCredentials: true }),

  submitFeedback: (payload) =>
    axios.post(`${API_BASE}/site/feedback`, payload),

  getAnalytics: (days = 30) =>
    apiClient.get('/site/analytics', { params: { days } }),

  listFeedback: (params) =>
    apiClient.get('/site/feedback', { params }),
}

export default apiClient
