import { describe, expect, it } from 'vitest'
import { toPlainText } from '../../src/shared/utils/text'

describe('plain text formatting', () => {
  it('strips markup and decodes named and numeric HTML entities', () => {
    expect(toPlainText('<p>It&#x27;s 8&#47;3 &amp; growing</p>'))
      .toBe("It's 8/3 & growing")
  })

  it('collapses whitespace between source paragraphs', () => {
    expect(toPlainText('<p>First update</p><p>Second&nbsp;update</p>'))
      .toBe('First update Second update')
  })
})
