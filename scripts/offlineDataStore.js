const GAME_DATA_CACHE_KEY = 'offlineGameDataCache'
const GAME_PROGRESS_KEY = 'offlineGameProgressCache'
const USER_SETTINGS_KEY = 'offlineUserSettings'
const GAME_DATA_SEED_URL = 'data/gameData.seed.json'
const ENABLE_LEGACY_SYNC = false

const difficultyToNumberMap = {
  Easy: 1,
  Normal: 2,
  Hard: 3,
  Nightmare: 4
}

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19)
}

function readJson(key, fallback) {
  if (!canUseStorage()) {
    return fallback
  }
  try {
    const rawValue = window.localStorage.getItem(key)
    if (!rawValue) {
      return fallback
    }
    return JSON.parse(rawValue)
  } catch (error) {
    console.warn('Unable to parse cached data for key:', key, error)
    return fallback
  }
}

function writeJson(key, value) {
  if (!canUseStorage()) {
    return
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn('Unable to persist cached data for key:', key, error)
  }
}

function fireAndForget(url) {
  // Runtime no longer depends on PHP endpoints; sync is optional during migration.
  if (!ENABLE_LEGACY_SYNC) {
    return
  }
  if (typeof fetch !== 'function') {
    return
  }
  fetch(url, { method: 'POST', cache: 'no-store' }).catch(() => {})
}

function normalizePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return null
  }

  const wordID = Array.isArray(payload.wordID) ? payload.wordID : []
  const hanziChars = Array.isArray(payload.hanziChars) ? payload.hanziChars : []
  const pinyinChars = Array.isArray(payload.pinyinChars) ? payload.pinyinChars : []
  const englishChars = Array.isArray(payload.englishChars) ? payload.englishChars : []

  if (!wordID.length || !hanziChars.length || !pinyinChars.length || !englishChars.length) {
    return null
  }

  const levelCaps = Array.isArray(payload.levelCaps) && payload.levelCaps.length > 1
    ? payload.levelCaps
    : [0, wordID.length]

  return {
    currentDifficulty: mergeDifficultyLabel(payload.currentDifficulty),
    gamemode: payload.gamemode || 'Regular',
    wordID,
    hanziChars,
    pinyinChars,
    englishChars,
    levelCaps,
    groupSeperatorPoints: Array.isArray(payload.groupSeperatorPoints)
      ? payload.groupSeperatorPoints
      : [wordID.length],
    descWordByDate: payload.descWordByDate || {},
    wordsForReview: payload.wordsForReview || {}
  }
}

function normalizeModeKey(mode) {
  const compactMode = String(mode || '').replace(/\s+/g, '')
  const modeMap = {
    SentenceMode: 'Practice',
    Learning: 'Practice'
  }
  return modeMap[compactMode] || compactMode
}

function getDefaultProgress() {
  return {
    playtime: 0,
    wordStats: {},
    levelStats: {}
  }
}

function getProgressState() {
  return readJson(GAME_PROGRESS_KEY, getDefaultProgress())
}

function setProgressState(nextState) {
  writeJson(GAME_PROGRESS_KEY, nextState)
}

function mergeDifficultyLabel(currentDifficulty) {
  const difficultyNumber = Number(currentDifficulty)
  if (Number.isNaN(difficultyNumber)) {
    return difficultyToNumberMap[currentDifficulty] || 1
  }
  return difficultyNumber
}

function getUserSettings() {
  return readJson(USER_SETTINGS_KEY, null)
}

function saveUserSettings(settings) {
  const normalizedSettings = {
    difficultySetting: settings && settings.difficultySetting ? settings.difficultySetting : 'Easy',
    languageSetting: settings && settings.languageSetting ? settings.languageSetting : 'Chinese',
    gamemodeSetting: settings && settings.gamemodeSetting ? settings.gamemodeSetting : 'Regular'
  }
  writeJson(USER_SETTINGS_KEY, normalizedSettings)
}

function applySettingsOverride(payload) {
  const settings = getUserSettings()
  if (!settings) {
    return payload
  }
  return {
    ...payload,
    currentDifficulty: mergeDifficultyLabel(settings.difficultySetting),
    gamemode: settings.gamemodeSetting || payload.gamemode
  }
}

async function fetchGameDataFromBackend() {
  const response = await fetch('getgamedata.php', { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Failed to fetch game data from backend')
  }
  const payload = normalizePayload(await response.json())
  if (!payload) {
    throw new Error('Backend response does not contain usable game data')
  }
  const normalizedPayload = payload
  writeJson(GAME_DATA_CACHE_KEY, normalizedPayload)
  return normalizedPayload
}

async function fetchGameDataFromSeed() {
  const response = await fetch(GAME_DATA_SEED_URL, { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Unable to load static seed data')
  }
  const payload = normalizePayload(await response.json())
  if (!payload) {
    throw new Error('Seed data is missing required game fields')
  }
  writeJson(GAME_DATA_CACHE_KEY, payload)
  return payload
}

async function getGameData() {
  const cachedPayload = readJson(GAME_DATA_CACHE_KEY, null)
  if (cachedPayload) {
    const normalizedCache = normalizePayload(cachedPayload)
    if (normalizedCache) {
      return applySettingsOverride(normalizedCache)
    }
  }

  try {
    const backendPayload = await fetchGameDataFromBackend()
    return applySettingsOverride(backendPayload)
  } catch (_backendError) {
    const seededPayload = await fetchGameDataFromSeed()
    return applySettingsOverride(seededPayload)
  }
}

function importSeedPayload(rawPayload) {
  const normalized = normalizePayload(rawPayload)
  if (!normalized) {
    throw new Error('Selected file is not a valid game data seed payload')
  }
  writeJson(GAME_DATA_CACHE_KEY, normalized)
  return normalized
}

function previewSeedPayload(rawPayload) {
  const normalized = normalizePayload(rawPayload)
  if (!normalized) {
    throw new Error('Selected file is not a valid game data seed payload')
  }

  return {
    normalizedPayload: normalized,
    summary: {
      totalWords: normalized.wordID.length,
      totalLevels: Math.max(1, normalized.levelCaps.length - 1),
      totalGroups: Array.isArray(normalized.groupSeperatorPoints)
        ? normalized.groupSeperatorPoints.length
        : 0,
      gamemode: normalized.gamemode,
      difficulty: normalized.currentDifficulty,
      schemaVersion: rawPayload && rawPayload.schemaVersion ? rawPayload.schemaVersion : 'legacy'
    }
  }
}

async function exportSeedPayload() {
  const livePayload = await getGameData()
  const normalized = normalizePayload(livePayload)
  if (!normalized) {
    throw new Error('No valid game data available to export')
  }
  return normalized
}

function updateWordScore(wordId) {
  const parsedWordId = Number(wordId)
  if (!parsedWordId) {
    return
  }

  const progressState = getProgressState()
  const existingWordState = progressState.wordStats[String(parsedWordId)] || {
    score: 0,
    firstLearnt: nowIso(),
    lastEntered: null
  }
  progressState.wordStats[String(parsedWordId)] = {
    ...existingWordState,
    score: Number(existingWordState.score || 0) + 1,
    lastEntered: nowIso()
  }
  setProgressState(progressState)

  fireAndForget('updateScore.php?q=' + encodeURIComponent(parsedWordId))
}

function updateTimePlayed(timeInterval) {
  const parsedInterval = Number(timeInterval)
  if (!parsedInterval || parsedInterval < 0) {
    return
  }

  const progressState = getProgressState()
  progressState.playtime = Number(progressState.playtime || 0) + parsedInterval
  setProgressState(progressState)

  fireAndForget('updateTimePlayed.php?q=' + encodeURIComponent(parsedInterval))
}

function updateLevelScore(level, mode, diff) {
  const parsedLevel = Number(level)
  if (!parsedLevel) {
    return
  }

  const progressState = getProgressState()
  const modeKey = normalizeModeKey(mode)
  const levelKey = modeKey + ':' + parsedLevel
  const currentLevelState = progressState.levelStats[levelKey] || {
    score: 0,
    perfect: 0
  }
  const parsedDiff = Number(diff)

  progressState.levelStats[levelKey] = {
    score: Number(currentLevelState.score || 0) + 1,
    perfect: Number.isFinite(parsedDiff)
      ? Math.max(Number(currentLevelState.perfect || 0), parsedDiff)
      : Number(currentLevelState.perfect || 0)
  }
  setProgressState(progressState)

  const params = new URLSearchParams()
  params.set('level', String(parsedLevel))
  params.set('mode', String(mode || 'Regular'))
  if (Number.isFinite(parsedDiff)) {
    params.set('diff', String(parsedDiff))
  }
  fireAndForget('updateLevelScore.php?' + params.toString())
}

export {
  getGameData,
  getUserSettings,
  exportSeedPayload,
  importSeedPayload,
  previewSeedPayload,
  saveUserSettings,
  updateWordScore,
  updateTimePlayed,
  updateLevelScore
}
