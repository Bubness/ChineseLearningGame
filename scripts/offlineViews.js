import { getGameData } from './offlineDataStore.js'

function readProgress() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { playtime: 0, wordStats: {}, levelStats: {} }
  }
  try {
    const rawValue = window.localStorage.getItem('offlineGameProgressCache')
    if (!rawValue) {
      return { playtime: 0, wordStats: {}, levelStats: {} }
    }
    const parsed = JSON.parse(rawValue)
    return {
      playtime: Number(parsed.playtime || 0),
      wordStats: parsed.wordStats || {},
      levelStats: parsed.levelStats || {}
    }
  } catch (_error) {
    return { playtime: 0, wordStats: {}, levelStats: {} }
  }
}

function normalizeModeKey(mode) {
  const compactMode = String(mode || 'Regular').replace(/\s+/g, '')
  if (compactMode === 'Learning' || compactMode === 'SentenceMode') {
    return 'Practice'
  }
  return compactMode
}

function buildLevelFromCaps(levelCaps, index) {
  if (!Array.isArray(levelCaps) || !levelCaps.length) {
    return 1
  }
  for (let level = 1; level < levelCaps.length; level++) {
    if (index < levelCaps[level]) {
      return level
    }
  }
  return Math.max(1, levelCaps.length - 1)
}

function buildGroupFromWordId(groupPoints, wordId) {
  if (!Array.isArray(groupPoints) || !groupPoints.length) {
    return 1
  }
  for (let group = 0; group < groupPoints.length - 1; group++) {
    if (wordId >= groupPoints[group] && wordId < groupPoints[group + 1]) {
      return group + 1
    }
  }
  return groupPoints.length
}

function buildWordsFromGameData(gameData, progress) {
  const words = []
  const wordIds = gameData.wordID || []
  const hanziChars = gameData.hanziChars || []
  const pinyinChars = gameData.pinyinChars || []
  const englishChars = gameData.englishChars || []
  const levelCaps = gameData.levelCaps || []
  const groupPoints = [0].concat(gameData.groupSeperatorPoints || [])

  for (let index = 0; index < wordIds.length; index++) {
    const wordId = Number(wordIds[index])
    const localStat = progress.wordStats[String(wordId)] || {}
    words.push({
      wordId,
      hanzi: hanziChars[index],
      pinyin: pinyinChars[index],
      english: englishChars[index],
      level: buildLevelFromCaps(levelCaps, index),
      group: buildGroupFromWordId(groupPoints, wordId),
      score: Number(localStat.score || 0),
      firstLearnt: localStat.firstLearnt || null,
      lastEntered: localStat.lastEntered || null
    })
  }

  return words
}

function buildLevelProgress(totalLevelsForGame, levelStats, currentMode) {
  const levelScores = []
  const perfectStates = []
  const modeKey = normalizeModeKey(currentMode)

  for (let level = 1; level <= totalLevelsForGame; level++) {
    const state = levelStats[modeKey + ':' + level] || { score: 0, perfect: 0 }
    levelScores.push(Number(state.score || 0))
    perfectStates.push(Number(state.perfect || 0))
  }

  return { levelScores, perfectStates }
}

function buildReviewCounts(gameData) {
  const reviewSource = gameData.wordsForReview || {}
  return {
    oneDay: ((reviewSource.oneDay || {}).WordID || []).length,
    oneWeek: ((reviewSource.oneWeek || {}).WordID || []).length,
    twoWeeks: ((reviewSource.twoWeeks || {}).WordID || []).length,
    oneMonth: ((reviewSource.oneMonth || {}).WordID || []).length,
    threeMonths: ((reviewSource.threeMonths || {}).WordID || []).length
  }
}

async function getOfflineSnapshot(currentMode) {
  const gameData = await getGameData()
  const progress = readProgress()
  const totalLevelsForGame = Math.max(1, (gameData.levelCaps || []).length - 1)
  const mode = currentMode || gameData.gamemode || 'Regular'

  return {
    gameData,
    progress,
    mode,
    words: buildWordsFromGameData(gameData, progress),
    totalLevelsForGame,
    reviewCounts: buildReviewCounts(gameData),
    levelProgress: buildLevelProgress(totalLevelsForGame, progress.levelStats, mode)
  }
}

function formatDuration(secondsTotal) {
  const total = Math.max(0, Number(secondsTotal || 0))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = Math.floor(total % 60)

  if (days > 0) {
    return days + 'd ' + hours + 'h ' + minutes + 'm ' + seconds + 's'
  }
  if (hours > 0) {
    return hours + 'h ' + minutes + 'm ' + seconds + 's'
  }
  if (minutes > 0) {
    return minutes + 'm ' + seconds + 's'
  }
  return seconds + 's'
}

export { formatDuration, getOfflineSnapshot, normalizeModeKey }
