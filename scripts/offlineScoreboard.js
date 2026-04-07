import { getOfflineSnapshot } from './offlineViews.js'

function styleWordButton(button, score) {
  if (score < 1) {
    button.classList.add('btn-secondary')
    button.style.borderColor = 'rgb(0, 0, 0)'
  } else if (score >= 1 && score < 20) {
    button.style.backgroundColor = 'rgb(209, ' + score * 10 + ', 0)'
    button.style.borderColor = 'rgb(0, 0, 0)'
  } else if (score >= 20 && score < 40) {
    button.style.backgroundColor = 'rgb(' + (209 - (score - 20) * 10) + ', 209, 0)'
    button.style.borderColor = 'rgb(0, 0, 0)'
  } else {
    button.classList.add('btn-dark', 'maxLevel')
    button.style.fontWeight = '700'
  }
}

function createWordModal(word) {
  const modal = document.createElement('div')
  modal.id = 'wordModal_' + word.wordId
  modal.className = 'modal'
  modal.innerHTML = [
    '<div class="modal-content statistics-card" style="max-width:420px">',
    '<span class="close" data-close-id="' + word.wordId + '">&times;</span>',
    '<p>Hanzi: ' + word.hanzi + '</p>',
    '<p>Pinyin: ' + word.pinyin + '</p>',
    '<p>English: ' + word.english + '</p>',
    '<p>Score: ' + word.score + '</p>',
    '<p>Level: ' + word.level + '</p>',
    '<p>Last played: ' + (word.lastEntered || 'Never') + '</p>',
    '</div>'
  ].join('')
  return modal
}

async function initScoreboard() {
  const scoreboardGrid = document.getElementById('scoreboardGrid')
  const feedback = document.getElementById('scoreboardFeedback')

  try {
    const snapshot = await getOfflineSnapshot()

    if (!snapshot.words.length) {
      feedback.textContent = 'No words available in local cache yet.'
      return
    }

    snapshot.words.forEach(function (word) {
      const button = document.createElement('button')
      button.className = 'btn-primary scoreBtn'
      button.id = 'word_' + word.wordId
      button.textContent = word.hanzi

      styleWordButton(button, word.score)

      button.addEventListener('mouseover', function () {
        button.textContent = word.pinyin
      })
      button.addEventListener('mouseout', function () {
        button.textContent = word.hanzi
      })
      button.addEventListener('click', function () {
        document.getElementById('wordModal_' + word.wordId).style.display = 'block'
      })

      scoreboardGrid.appendChild(button)
      document.body.appendChild(createWordModal(word))
    })

    document.body.addEventListener('click', function (event) {
      const closeId = event.target.getAttribute('data-close-id')
      if (closeId) {
        document.getElementById('wordModal_' + closeId).style.display = 'none'
      }
      if (event.target.classList && event.target.classList.contains('modal')) {
        event.target.style.display = 'none'
      }
    })

    feedback.textContent = 'Showing ' + snapshot.words.length + ' words from offline data.'
  } catch (error) {
    console.error('Unable to render offline scoreboard:', error)
    feedback.textContent = 'Unable to load scoreboard offline data.'
  }
}

window.addEventListener('DOMContentLoaded', initScoreboard)
