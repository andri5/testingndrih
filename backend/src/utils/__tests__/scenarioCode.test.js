import {
  projectPrefixFromName,
  formatScenarioCode,
  isNewScenarioCodeFormat,
} from '../scenarioCode.js'

describe('scenarioCode', () => {
  describe('projectPrefixFromName', () => {
    it('strips noise and shortens Erispro project', () => {
      expect(projectPrefixFromName('Apl. Erispro')).toBe('ERISP')
      expect(projectPrefixFromName('eRispro')).toBe('ERISP')
    })

    it('falls back to TSN for empty', () => {
      expect(projectPrefixFromName('')).toBe('TSN')
      expect(projectPrefixFromName('Apl.')).toBe('TSN')
    })

    it('uses first significant word for multi-word names', () => {
      expect(projectPrefixFromName('Auth Access')).toBe('AUTH')
    })
  })

  describe('formatScenarioCode', () => {
    it('pads sequence to 5 digits', () => {
      expect(formatScenarioCode('ERISP', 42)).toBe('ERISP-00042')
      expect(formatScenarioCode('TSN', 1)).toBe('TSN-00001')
    })
  })

  describe('isNewScenarioCodeFormat', () => {
    it('accepts PROJECT-#####', () => {
      expect(isNewScenarioCodeFormat('ERISP-00042')).toBe(true)
      expect(isNewScenarioCodeFormat('TSN-00017')).toBe(true)
    })

    it('rejects legacy slug codes', () => {
      expect(isNewScenarioCodeFormat('TSN-LOGIN-INVALI-4933')).toBe(false)
      expect(isNewScenarioCodeFormat('TSN-LOGIN-A3F2')).toBe(false)
      expect(isNewScenarioCodeFormat(null)).toBe(false)
    })
  })
})
