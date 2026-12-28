import { describe, expect, it } from 'vitest'
import {
  categorizeNews,
  getTechnologyRelevanceScore,
  isLayoffNews,
  isTechnologyNews,
} from '../../src/features/news/utils/categorization'

describe('news categorization', () => {
  it('flags workforce-reduction articles for the blocklist', () => {
    expect(isLayoffNews('Tech company announces layoffs', null)).toBe(true)
    expect(isLayoffNews('New GPU benchmark released', 'Gaming performance')).toBe(false)
    expect(categorizeNews('Company cuts jobs in restructuring', null)).toBe(
      'Layoffs & Workforce Changes',
    )
  })

  it('routes articles into the expected categories', () => {
    expect(
      categorizeNews('OpenAI ships new AI model', 'A large language model release'),
    ).toBe('Artificial Intelligence')
    expect(
      categorizeNews('Nvidia unveils new GPU chips for data centers', null),
    ).toBe('Semiconductors & Chips')
    expect(
      categorizeNews('Ransomware attack hits payment gateway', null),
    ).toBe('Gadgets & Cybersecurity')
    expect(categorizeNews('Local bakery opens downtown', 'Fresh bread daily')).toBe(
      'General',
    )
  })

  it('scores technology relevance', () => {
    expect(getTechnologyRelevanceScore('Machine learning model released', null)).toBeGreaterThan(
      getTechnologyRelevanceScore('City marathon results', null),
    )
    expect(isTechnologyNews('Apple announces new developer API', null)).toBe(true)
    expect(isTechnologyNews('Farm festival returns', null)).toBe(false)
  })
})
