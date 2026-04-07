import fs from 'node:fs/promises'
import path from 'node:path'

const SOURCE_URL = process.env.GAME_DATA_URL || 'http://127.0.0.1:8000/getgamedata.php'
const OUTPUT_PATH = path.resolve(process.cwd(), 'data/gameData.seed.json')

function normalizePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Endpoint payload is not an object')
  }

  const requiredArrays = ['wordID', 'hanziChars', 'pinyinChars', 'englishChars']
  requiredArrays.forEach((key) => {
    if (!Array.isArray(payload[key]) || payload[key].length === 0) {
      throw new Error('Endpoint payload missing required array: ' + key)
    }
  })

  return {
    currentDifficulty: Number(payload.currentDifficulty) || 1,
    gamemode: payload.gamemode || 'Regular',
    wordID: payload.wordID,
    hanziChars: payload.hanziChars,
    pinyinChars: payload.pinyinChars,
    englishChars: payload.englishChars,
    levelCaps: Array.isArray(payload.levelCaps) && payload.levelCaps.length > 1
      ? payload.levelCaps
      : [0, payload.wordID.length],
    groupSeperatorPoints: Array.isArray(payload.groupSeperatorPoints)
      ? payload.groupSeperatorPoints
      : [payload.wordID.length],
    descWordByDate: payload.descWordByDate || {},
    wordsForReview: payload.wordsForReview || {}
  }
}

async function run() {
  const response = await fetch(SOURCE_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Failed to fetch game data from ' + SOURCE_URL + ' (HTTP ' + response.status + ')')
  }

  const payload = await response.json()
  const normalized = normalizePayload(payload)

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true })
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(normalized, null, 2), 'utf8')

  console.log('Seed file written to ' + OUTPUT_PATH)
  console.log('Total words: ' + normalized.wordID.length)
  console.log('Total levels: ' + (normalized.levelCaps.length - 1))
}

run().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
