function assetPath(relativePath) {
  return relativePath
}

function imagechange(hoverID) {
  document.getElementById(hoverID).src = assetPath('buttons/' + hoverID + 'flipped.png')
}

function imagechangeback(hoverID) {
  document.getElementById(hoverID).src = assetPath('buttons/' + hoverID + '.png')
}

function showLevels() {
  const boxes = document.getElementsByClassName('levels')
  for (const box of boxes) {
    if (box.style.display === 'block') {
      box.style.display = 'none'
    } else box.style.display = 'block'
  }
}

function changeDifficultyImage(clickID) {
  if (document.getElementById(clickID).src.endsWith('/buttons/' + clickID + 'flipped.png')) {

  } else {
    flipAllToBase()
    document.getElementById(clickID).src = assetPath('buttons/' + clickID + 'flipped.png')
  }
}

function flipAllToBase() {
  document.getElementById('easybtn').src = assetPath('buttons/easybtn.png')
  document.getElementById('normalbtn').src = assetPath('buttons/normalbtn.png')
  document.getElementById('hardbtn').src = assetPath('buttons/hardbtn.png')
  document.getElementById('nightmarebtn').src = assetPath('buttons/nightmarebtn.png')
}

function setButtonColours() {
  for (let j = 1; j <= totalLevelsForGame; j++) {
    if (levelScores[j - 1] >= 1 && levelScores[j - 1] < 5) {
      document.getElementById('levelBtn' + j).style.backgroundColor = 'rgb(209, ' + levelScores[j - 1] * 42 + ', 0)'
      document.getElementById('levelBtn' + j).style.color = 'white'
    } else if (levelScores[j - 1] >= 5 && levelScores[j - 1] < 10) {
      document.getElementById('levelBtn' + j).style.backgroundColor = 'rgb(' + (209 - (levelScores[j - 1] - 5) * 42) + ', 209, 0)'
      document.getElementById('levelBtn' + j).style.color = 'white'
    } else if (levelScores[j - 1] >= 10) {
      document.getElementById('levelBtn' + j).style.backgroundColor = 'black'
      document.getElementById('levelBtn' + j).style.color = 'gold'
    } else {
      document.getElementById('levelBtn' + j).classList.add('btn-secondary')
      document.getElementById('levelBtn' + j).style.color = 'rgb(169,169,169)'
    }
  }
}

function showCustom() {
  const customGame = document.getElementById('customGame')
  if (customGame.classList.contains('open')) {
    customGame.classList.remove('open')
    setTimeout(function () {
      if (!customGame.classList.contains('open')) {
        customGame.style.display = 'none'
      }
    }, 220)
  } else {
    customGame.style.display = 'block'
    requestAnimationFrame(function () {
      customGame.classList.add('open')
    })
  }
}

function navigatePage(url) {
  document.body.classList.add('page-transition-out')
  setTimeout(function () {
    window.location.href = url
  }, 220)
}

function modalDisplay() {
  const modal = document.getElementById('statisticsModal')
  modal.style.display = 'block'
  // When the user clicks anywhere outside of the modal, close it
  window.onclick = function (event) {
    if (event.target == modal) {
      modal.style.display = 'none'
    }
  }
}

function settingsDisplay() {
  const modal = document.getElementById('settingsModal')
  modal.style.display = 'block'
  // When the user clicks anywhere outside of the modal, close it
  window.onclick = function (event) {
    if (event.target == modal) {
      modal.style.display = 'none'
    }
  }
}

function showhideresults() {
  const failureTable = document.getElementById('failureTableDiv')
  const successTable = document.getElementById('successTableDiv')
  if (failureTable.style.display === 'block') {
    failureTable.style.display = 'none'
    successTable.style.display = 'block'
  } else {
    failureTable.style.display = 'block'
    successTable.style.display = 'none'
  }
}
