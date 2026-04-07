import { formatDuration, getOfflineSnapshot } from './offlineViews.js'

function renderOverall(snapshot) {
  const words = snapshot.words
  const known = words.filter((word) => word.score > 0).length
  const knownWell = words.filter((word) => word.score >= 20).length
  const mastered = words.filter((word) => word.score >= 40).length
  const totalScore = words.reduce((sum, word) => sum + word.score, 0)

  return [
    '<p>Total Words known: ' + known + '/' + words.length + '</p>',
    '<p>Words known well: ' + knownWell + ' (20+ score)</p>',
    '<p>Words Mastered: ' + mastered + ' (40+ score)</p>',
    '<p>Total Score: ' + totalScore + '</p>',
    '<p><b>Total time played: ' + formatDuration(snapshot.progress.playtime) + '</b></p>'
  ].join('')
}

function renderByGroup(snapshot) {
  const wordsByGroup = new Map()

  snapshot.words.forEach(function (word) {
    const group = word.group || 1
    if (!wordsByGroup.has(group)) {
      wordsByGroup.set(group, [])
    }
    wordsByGroup.get(group).push(word)
  })

  const sortedGroups = Array.from(wordsByGroup.keys()).sort((a, b) => a - b)
  if (!sortedGroups.length) {
    return '<p>No group data available yet.</p>'
  }

  return sortedGroups.map(function (group) {
    const words = wordsByGroup.get(group)
    const known = words.filter((word) => word.score > 0).length
    const totalScore = words.reduce((sum, word) => sum + word.score, 0)
    const average = words.length ? (totalScore / words.length).toFixed(2) : '0.00'

    return [
      '<p><b>HSK ' + group + ':</b></p>',
      '<p>Total words known: ' + known + '/' + words.length + '</p>',
      '<p>Total score: ' + totalScore + '</p>',
      '<p>Average score per word: ' + average + '</p>'
    ].join('')
  }).join('')
}

function wireTabs() {
  document.querySelectorAll('.stat-tab-btn').forEach(function (button) {
    button.addEventListener('click', function () {
      document.querySelectorAll('.stat-tab-btn').forEach(function (btn) {
        btn.classList.remove('active')
      })
      document.querySelectorAll('.statisticData').forEach(function (panel) {
        panel.style.display = 'none'
      })
      button.classList.add('active')
      document.getElementById(button.id + 'Data').style.display = 'block'
    })
  })
}

async function initStatistics() {
  const feedback = document.getElementById('statisticsFeedback')

  try {
    const snapshot = await getOfflineSnapshot()
    document.getElementById('overallStatsData').innerHTML = renderOverall(snapshot)
    document.getElementById('groupStatsData').innerHTML = renderByGroup(snapshot)
    feedback.textContent = 'Offline statistics loaded.'
  } catch (error) {
    console.error('Unable to render offline statistics:', error)
    feedback.textContent = 'Unable to load offline statistics.'
  }

  wireTabs()
}

window.addEventListener('DOMContentLoaded', initStatistics)
