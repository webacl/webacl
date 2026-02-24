import { readFile, writeFile, stat, access } from 'node:fs/promises'
import { resolve, basename, join, sep } from 'node:path'
import { parseAcl } from './turtle-parser.js'
import { serializeAcl } from './turtle-serializer.js'
import { AclDoc } from './acl-doc.js'
import { ACL, FOAF } from './permissions.js'
import { AclNotFoundError, AclExistsError } from './errors.js'

export async function resolveAclPath (resourcePath) {
  const resolved = resolve(resourcePath)
  if (resolved.endsWith('/') || resolved.endsWith(sep)) {
    return join(resolved, '.acl')
  }
  try {
    const s = await stat(resolved)
    if (s.isDirectory()) return join(resolved, '.acl')
  } catch {
    // Resource may not exist yet — treat as file
  }
  return resolved + '.acl'
}

export function relativeBase (resourcePath) {
  const resolved = resolve(resourcePath)
  if (resolved.endsWith('/') || resolved.endsWith(sep)) return './'
  try {
    // Synchronous check not available — caller should handle directories
    return './' + basename(resolved)
  } catch {
    return './' + basename(resolved)
  }
}

export async function readAcl (resourcePath) {
  const aclPath = await resolveAclPath(resourcePath)
  try {
    const content = await readFile(aclPath, 'utf-8')
    return { doc: parseAcl(content), aclPath }
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new AclNotFoundError(resourcePath, aclPath)
    }
    throw err
  }
}

export async function writeAcl (resourcePath, doc) {
  const aclPath = await resolveAclPath(resourcePath)
  const content = serializeAcl(doc)
  await writeFile(aclPath, content, 'utf-8')
  return aclPath
}

export async function initAcl (resourcePath, { owner, force = false, isDefault = false } = {}) {
  const aclPath = await resolveAclPath(resourcePath)

  if (!force) {
    try {
      await access(aclPath)
      throw new AclExistsError(resourcePath, aclPath)
    } catch (err) {
      if (err instanceof AclExistsError) throw err
      // ENOENT expected
    }
  }

  const doc = new AclDoc([], new Map([
    ['acl', ACL],
    ['foaf', FOAF]
  ]))

  if (owner) {
    const resource = relativeBase(resourcePath)
    const modes = [ACL + 'Read', ACL + 'Write', ACL + 'Control']
    doc.grant({ type: 'agent', value: owner }, modes, resource, { isDefault })
  }

  const content = serializeAcl(doc)
  await writeFile(aclPath, content, 'utf-8')
  return { doc, aclPath }
}
