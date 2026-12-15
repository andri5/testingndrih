import { sanitizeRichText, richTextToPlain } from '../richText'

describe('richText utils', () => {
  it('keeps allowed formatting tags (b/i/u/br) and strips attributes', () => {
    const input = 'teks <b class="x" onclick="hack()">bold</b> <i>italic</i> <u>under</u><br>next'
    expect(sanitizeRichText(input)).toBe('teks <b>bold</b> <i>italic</i> <u>under</u><br>next')
  })

  it('normalizes strong/em to b/i', () => {
    expect(sanitizeRichText('<strong>x</strong> <em>y</em>')).toBe('<b>x</b> <i>y</i>')
  })

  it('drops script/style and unknown tags', () => {
    const input = 'a<script>alert(1)</script>b<img src=x onerror=alert(1)>c'
    expect(sanitizeRichText(input)).toBe('abc')
  })

  it('richTextToPlain strips tags and turns br into newline', () => {
    expect(richTextToPlain('<b>Login</b><br><i>valid</i> user')).toBe('Login\nvalid user')
    expect(richTextToPlain(null)).toBeNull()
  })
})
