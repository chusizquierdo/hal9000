export function normalizeName(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function existingCandidate(candidates, person) {
  const name = normalizeName(person.name)
  return (person.tmdb_id && candidates.find(c => c.tmdb_id === person.tmdb_id)) ||
    candidates.find(c => normalizeName(c.name) === name)
}

// Prefixes, missing spaces and small spelling differences are hints only.
export function similarNames(candidates, input) {
  const name = normalizeName(input)
  if (name.length < 3) return []
  return candidates.filter(candidate => {
    const other = normalizeName(candidate.name)
    if (name === other) return false
    if (other.includes(name) || name.includes(other)) return true
    const limit = name.length >= 8 ? 2 : 1
    if (Math.abs(name.length - other.length) > limit) return false
    let row = Array.from({length: other.length + 1}, (_, i) => i)
    for (let i = 0; i < name.length; i++) {
      const next = [i + 1]
      for (let j = 0; j < other.length; j++) {
        next.push(Math.min(next[j] + 1, row[j+1] + 1, row[j] + Number(name[i] !== other[j])))
      }
      row = next
    }
    return row[other.length] <= limit
  }).slice(0, 4)
}
