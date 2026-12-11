import table from '../../../base/bin/section-ids.tsv' with { type: 'text' }

import { parseSectionIds } from '@/contracts/parse-section-ids'
import type { SectionId } from '@/interfaces/section-id'

export const sectionIds: readonly SectionId[] = parseSectionIds(table)
