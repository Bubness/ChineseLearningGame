import { Game } from '../gameNew.js'
import { exportSeedPayload, getUserSettings, importSeedPayload, previewSeedPayload } from './offlineDataStore.js'
import { getOfflineSnapshot } from './offlineViews.js'

function createLevelButtons(totalLevelsForGame) {
  const levelContainer = document.getElementById('levelButtonsContainer')
  const minSelect = document.querySelector('select[name="minimumLevel"]')
  const maxSelect = document.querySelector('select[name="maximumLevel"]')

  levelContainer.innerHTML = ''
  minSelect.innerHTML = ''
  maxSelect.innerHTML = ''

  for (let level = 1; level <= totalLevelsForGame; level++) {
    const levelButton = document.createElement('button')
    levelButton.id = 'levelBtn' + level
    levelButton.className = 'btn btn-lg reg-border regular-levels'
    levelButton.style.width = '7%'
    levelButton.textContent = String(level)
    levelContainer.appendChild(levelButton)

    const minOption = document.createElement('option')
    minOption.value = String(level)
    minOption.textContent = String(level)
    minSelect.appendChild(minOption)

    const maxOption = document.createElement('option')
    maxOption.value = String(level)
    maxOption.textContent = String(level)
    maxSelect.appendChild(maxOption)
  }
}

function createGroupButtons(groupCount) {
  const groupContainer = document.getElementById('groupButtonsContainer')
  groupContainer.innerHTML = ''

  for (let group = 1; group <= groupCount; group++) {
    const button = document.createElement('button')
    button.className = 'btn-lg group-levels'
    button.style.width = '14%'
    button.textContent = 'HSK' + group
    groupContainer.appendChild(button)
  }
}

function applyReviewCountText(reviewCounts) {
  document.getElementById('dailyReviewBtn').textContent = 'Daily Reviews (' + reviewCounts.oneDay + ')'
  document.getElementById('weeklyReviewBtn').textContent = 'Weekly Reviews (' + reviewCounts.oneWeek + ')'
  document.getElementById('biweeklyReviewBtn').textContent = 'Fortnightly Reviews (' + reviewCounts.twoWeeks + ')'
  document.getElementById('monthlyReviewBtn').textContent = 'Monthly Reviews (' + reviewCounts.oneMonth + ')'
}

function setupGameplayBindings(snapshot) {
  const isLearningMode = snapshot.mode === 'Learning' || snapshot.mode === 'Sentence Mode'

  const allLevels = document.getElementsByClassName('regular-levels')
  for (let i = 1; i <= allLevels.length; i++) {
    const button = allLevels[i - 1]
    const mini = i
    const maxi = i
    if (isLearningMode && (i < 25 || i > 48)) {
      button.disabled = true
      button.classList.add('hsk-disabled-tier')
    }
    button.addEventListener('click', function () {
      if (isLearningMode && (mini < 25 || maxi > 48)) {
        return
      }
      new Game(mini, maxi)
    })
  }

  const allGroups = document.getElementsByClassName('group-levels')
  for (let k = 0; k < allGroups.length; k++) {
    const button = allGroups[k]
    if (isLearningMode && k !== 3) {
      button.disabled = true
      button.classList.add('hsk-disabled-tier')
    }
    button.addEventListener('click', function () {
      if (isLearningMode && k !== 3) {
        return
      }
      new Game(window.groupSeperatorPoints[k] + 1, window.groupSeperatorPoints[k + 1])
    })
  }

  document.getElementById('playLastTwentyFive').addEventListener('click', function () {
    new Game(1, 1, 'refreshMode')
  })
  document.getElementById('playLastFifty').addEventListener('click', function () {
    new Game(1, 2, 'refreshMode')
  })
  document.getElementById('playLastHundred').addEventListener('click', function () {
    new Game(1, 3, 'refreshMode')
  })

  const reviewMode = ['oneDay', 'oneWeek', 'twoWeeks', 'oneMonth', 'threeMonths']
  const reviewAmnt = [
    snapshot.reviewCounts.oneDay,
    snapshot.reviewCounts.oneWeek,
    snapshot.reviewCounts.twoWeeks,
    snapshot.reviewCounts.oneMonth,
    snapshot.reviewCounts.threeMonths
  ]
  const reviewBtns = document.getElementsByClassName('reviewBtn')

  for (let r = 0; r < reviewBtns.length; r++) {
    reviewBtns[r].addEventListener('click', function () {
      new Game(1, 1, 'reviewMode', reviewMode[r])
    })
    if (reviewAmnt[r] === 0) {
      reviewBtns[r].disabled = true
    }
  }

  if (isLearningMode) {
    const minimumLevelSelect = document.querySelector('select[name="minimumLevel"]')
    const maximumLevelSelect = document.querySelector('select[name="maximumLevel"]')
    const lockLearningRange = function (selectElement) {
      if (!selectElement) {
        return
      }
      for (let i = 0; i < selectElement.options.length; i++) {
        const level = Number(selectElement.options[i].value)
        if (level < 25 || level > 48) {
          selectElement.options[i].disabled = true
        }
      }
    }
    lockLearningRange(minimumLevelSelect)
    lockLearningRange(maximumLevelSelect)
    if (minimumLevelSelect) {
      minimumLevelSelect.value = '25'
    }
    if (maximumLevelSelect) {
      maximumLevelSelect.value = '48'
    }
  }

  const customForm = document.getElementById('customGameForm')
  customForm.addEventListener('submit', function (event) {
    event.preventDefault()
    const startingLevelForGame = customForm.elements.minimumLevel.value
    const endingLevelForGame = customForm.elements.maximumLevel.value

    if (startingLevelForGame > endingLevelForGame) {
      new Game(startingLevelForGame, startingLevelForGame)
    } else {
      new Game(startingLevelForGame, endingLevelForGame)
    }
  })
}

async function initOfflineHome() {
  const statusBanner = document.getElementById('offlineHomeStatus')
  const statusText = statusBanner ? statusBanner.querySelector('.alert') : null
  try {
    const userSettings = getUserSettings() || {}
    const snapshot = await getOfflineSnapshot(userSettings.gamemodeSetting)

    window.totalLevelsForGame = snapshot.totalLevelsForGame
    window.levelScores = snapshot.levelProgress.levelScores
    window.perfectStates = snapshot.levelProgress.perfectStates
    window.groupSeperatorPoints = [0].concat(snapshot.gameData.groupSeperatorPoints || [])
    window.currentGamemode = snapshot.mode

    createLevelButtons(snapshot.totalLevelsForGame)
    createGroupButtons(window.groupSeperatorPoints.length - 1)
    applyReviewCountText(snapshot.reviewCounts)
    setupGameplayBindings(snapshot)

    if (typeof window.setButtonColours === 'function') {
      window.setButtonColours()
    }

    if (statusBanner) {
      statusBanner.style.display = 'none'
    }
  } catch (error) {
    console.error('Unable to load offline home snapshot:', error)
    if (statusBanner && statusText) {
      statusText.textContent = 'No offline data yet. Run npm run seed:export once (or go online once), then this app runs offline.'
      statusBanner.style.display = 'block'
    }
  }
}

function attachSeedImportHandler() {
  const importSeedBtn = document.getElementById('importSeedBtn')
  const exportSeedBtn = document.getElementById('exportSeedBtn')
  const importSeedFile = document.getElementById('importSeedFile')
  const importSummaryPanel = document.getElementById('seedImportSummaryPanel')
  const importSummaryText = document.getElementById('seedImportSummaryText')
  const confirmSeedImportBtn = document.getElementById('confirmSeedImportBtn')
  const cancelSeedImportBtn = document.getElementById('cancelSeedImportBtn')
  let pendingImportPayload = null

  if (!importSeedBtn || !exportSeedBtn || !importSeedFile || !importSummaryPanel || !importSummaryText || !confirmSeedImportBtn || !cancelSeedImportBtn) {
    return
  }

  function hideImportSummaryPanel() {
    pendingImportPayload = null
    importSummaryPanel.style.display = 'none'
    importSummaryText.textContent = ''
  }

  importSeedBtn.addEventListener('click', function () {
    importSeedFile.click()
  })

  importSeedFile.addEventListener('change', function (event) {
    const selectedFile = event.target.files && event.target.files[0]
    if (!selectedFile) {
      return
    }

    const reader = new FileReader()
    reader.onload = function (loadEvent) {
      try {
        const parsed = JSON.parse(String(loadEvent.target.result || '{}'))
        const preview = previewSeedPayload(parsed)
        pendingImportPayload = preview.normalizedPayload
        importSummaryText.innerHTML = [
          'Schema: ' + preview.summary.schemaVersion,
          'Words: ' + preview.summary.totalWords,
          'Levels: ' + preview.summary.totalLevels,
          'Groups: ' + preview.summary.totalGroups,
          'Default mode: ' + preview.summary.gamemode,
          'Default difficulty: ' + preview.summary.difficulty
        ].join('<br>')
        importSummaryPanel.style.display = 'block'
      } catch (error) {
        console.error('Seed import failed:', error)
        alert('Seed import failed. Please choose a valid gameData.seed.json file.')
        hideImportSummaryPanel()
      } finally {
        importSeedFile.value = ''
      }
    }
    reader.readAsText(selectedFile)
  })

  confirmSeedImportBtn.addEventListener('click', function () {
    if (!pendingImportPayload) {
      alert('No validated seed is pending import.')
      return
    }
    const imported = importSeedPayload(pendingImportPayload)
    alert('Seed imported. Loaded ' + imported.wordID.length + ' words. The app will now reload.')
    hideImportSummaryPanel()
    window.location.reload()
  })

  cancelSeedImportBtn.addEventListener('click', function () {
    hideImportSummaryPanel()
  })

  exportSeedBtn.addEventListener('click', async function () {
    try {
      const seedPayload = await exportSeedPayload()
      const exportBlob = new Blob([JSON.stringify(seedPayload, null, 2)], {
        type: 'application/json'
      })
      const downloadUrl = URL.createObjectURL(exportBlob)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'gameData.seed.json'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(downloadUrl)
    } catch (error) {
      console.error('Seed export failed:', error)
      alert('Seed export failed. Ensure game data is loaded first, then try again.')
    }
  })
}

window.addEventListener('DOMContentLoaded', function () {
  attachSeedImportHandler()
  initOfflineHome()
})
