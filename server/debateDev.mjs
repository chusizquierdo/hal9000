import { localDatabase } from './localDatabase.mjs'
import { openDebates, runDebate } from './debateDatabase.mjs'

export function debateDev(env, directory) {
  return localDatabase(env,'debates',openDebates,runDebate,directory)
}
