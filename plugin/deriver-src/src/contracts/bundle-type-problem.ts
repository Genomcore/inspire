import type { DerivationContext } from '@/contracts/derivation-context'
import { bundleNameId } from '@/kb/bundle-name-id'
import { bundleType } from '@/kb/bundle-type'
import { bundleTypes } from '@/kb/bundle-types'

export function bundleTypeProblem(context: DerivationContext, path: string): string | null {
  const type = bundleType(path)
  const nameId = bundleNameId(path)
  const declaredId = context.read(path).scalar('id')
  if (type === '' && bundleTypes.includes(nameId)) return `bundle file ${path} names the type \`${nameId}\` and no id`
  if (type === '') return `bundle file ${path} declares no type: name it \`${nameId}.{api|cli|sdk|library}.bundle.md\``
  if (!bundleTypes.includes(type)) return `bundle file ${path} has the type \`${type}\`, which is not one of ${bundleTypes.join(', ')}`
  if (declaredId === '') return `bundle file ${path} declares no \`id:\``
  if (bundleTypes.includes(declaredId)) return `bundle ${path} has the id \`${declaredId}\`, which is a type word`
  if (declaredId !== nameId) return `bundle ${path} declares the id \`${declaredId}\`, and its file name gives \`${nameId}\``
  return null
}
