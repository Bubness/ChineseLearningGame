import { runLearningMode } from './scripts/learningMode.js'

if (typeof window !== 'undefined') {
    window.onload = function () {
        const reloading = sessionStorage.getItem('reloading')
        if (reloading) {
            sessionStorage.removeItem('reloading')
            restartLevel()
        }
    }
}

function restartLevel() {
    const levelMinimum = localStorage.getItem('levelMinimum')
    const levelMaximum = localStorage.getItem('levelMaximum')
    Game(levelMinimum, levelMaximum)
}

function Game(levelStart, levelEnd, gameType, reviewPeriod) {
    const LEARNING_MODE_QUESTION_TARGET = 10
    // removing any stored levelStart
    if (typeof window !== 'undefined') {
        localStorage.removeItem('levelMinimum')
        localStorage.removeItem('levelMaximum')

        // storing levelStart in localstorage for restarts
        localStorage.setItem('levelMinimum', levelStart)
        localStorage.setItem('levelMaximum', levelEnd)
    }

    // pulling database variables
    let difficultyLevel = "Easy"
    let gameMode = "Regular"
    let passWordID = []
    let passHanzi = []
    let passPinyin = []
    let passEnglish = []
    let levelCaps = 1
    let groupSeperatorPoint = 1

    const loadGameData = () => {
        setGameLoadingState(true, 'Loading game data...', false)
        fetch('getgamedata.php', { cache: 'no-store' })
            .then((response) => {
                if (!response.ok) {
                    throw new Error('Failed to fetch game data')
                }
                return response.json()
            })
            .then((parsedGameStartVariables) => {
                difficultyLevel = parsedGameStartVariables.currentDifficulty
                gameMode = parsedGameStartVariables.gamemode
                if (gameMode === 'Sentence Mode') {
                    gameMode = 'Learning'
                }
                if (gameType === "refreshMode") {
                    const refreshWords = parsedGameStartVariables.descWordByDate || {}
                    passWordID = refreshWords["WordID"] || []
                    passHanzi = refreshWords["Hanzi"] || []
                    passPinyin = refreshWords["Pinyin"] || []
                    passEnglish = refreshWords["English"] || []
                    levelCaps = [0, 25, 50, 100]
                } else if (gameType === "reviewMode" && reviewPeriod) {
                    const reviewWords = (parsedGameStartVariables.wordsForReview || {})[reviewPeriod] || {}
                    passWordID = reviewWords["WordID"] || []
                    passHanzi = reviewWords["Hanzi"] || []
                    passPinyin = reviewWords["Pinyin"] || []
                    passEnglish = reviewWords["English"] || []
                    levelCaps = [0, 10000]
                } else {
                    passWordID = parsedGameStartVariables.wordID
                    passHanzi = parsedGameStartVariables.hanziChars
                    passPinyin = parsedGameStartVariables.pinyinChars
                    passEnglish = parsedGameStartVariables.englishChars
                    levelCaps = parsedGameStartVariables.levelCaps
                }
                if (gameMode === 'Learning' && (Number(levelStart) < 25 || Number(levelEnd) > 48)) {
                    setGameLoadingState(false)
                    alert('Sentence Mode is currently available for HSK 4 levels only (25-48).')
                    return
                }
                groupSeperatorPoint = parsedGameStartVariables.groupSeperatorPoints
                setGameLoadingState(false)
                startGameRuntime()
            })
            .catch((error) => {
                console.error('Unable to start game:', error)
                setGameLoadingState(true, 'Unable to load game data. Check connection and try again.', true)
            })
    }

    const setGameLoadingState = (isLoading, message, showRetry = false) => {
        const loadingOverlay = document.getElementById('gameLoadingOverlay')
        if (!loadingOverlay) {
            return
        }
        loadingOverlay.style.display = isLoading ? 'flex' : 'none'
        if (message) {
            const loadingContent = loadingOverlay.querySelector('.game-loading-content')
            if (loadingContent) {
                loadingContent.textContent = message
            }
        }
        const loadingRetryBtn = document.getElementById('gameLoadingRetry')
        if (loadingRetryBtn) {
            loadingRetryBtn.style.display = showRetry ? 'inline-flex' : 'none'
        }
    }

    const startGameRuntime = () => {
    // displaying game canvas and input bar
    const levelChoice = gameType ? "Custom" : levelStart === levelEnd ? levelStart : levelStart + " - " + levelEnd
    const background = 'backgrounds/background' + levelStart + '.gif'
    document.body.style.background = 'url(' + background + ') no-repeat fixed'
    document.body.style.backgroundSize = 'cover'
    const gameMenu = document.getElementById('gameMenu')
    const pane = document.getElementById('pane')
    const controlBar = document.getElementById('inGameControlBar')
    const controlPauseBtn = document.getElementById('controlPauseBtn')
    const controlRestartBtn = document.getElementById('controlRestartBtn')
    const controlHomeBtn = document.getElementById('controlHomeBtn')
    const controlSlowBtn = document.getElementById('controlSlowBtn')
    const controlFreezeBtn = document.getElementById('controlFreezeBtn')
    const controlFrenzyBtn = document.getElementById('controlFrenzyBtn')
    const supportsBoosters = gameMode === 'Endurance' || gameMode === 'Freestyle'
    if (gameMenu) {
        gameMenu.style.display = 'none'
    }
    if (pane) {
        pane.style.display = 'block'
    }
    if (controlBar) {
        controlBar.style.display = 'flex'
    }
    if (controlPauseBtn) {
        controlPauseBtn.textContent = 'Pause'
    }
    ;[controlSlowBtn, controlFreezeBtn, controlFrenzyBtn].forEach(function (btn) {
        if (btn) {
            btn.style.display = supportsBoosters ? 'inline-flex' : 'none'
        }
    })

    // Learning mode runs on an HTML quiz overlay instead of canvas movement.
    if (gameMode === 'Learning') {
        const words = passWordID.map(function (id, idx) {
            return {
                wordID: id,
                hanzi: passHanzi[idx],
                pinyin: passPinyin[idx],
                english: passEnglish[idx]
            }
        })
        const hsk4PoolLimit = levelCaps[Math.min(4, levelCaps.length - 1)]
        const distractorPool = passWordID.slice(0, hsk4PoolLimit).map(function (id, idx) {
            return {
                wordID: id,
                hanzi: passHanzi[idx],
                pinyin: passPinyin[idx],
                english: passEnglish[idx]
            }
        })
        runLearningMode({
            levelChoice: levelChoice,
            wordsInLevel: words.slice(levelCaps[levelStart - 1], levelCaps[levelEnd]),
            distractorPool: distractorPool,
            onCorrectWord: databaseScoreUpdate,
            onTimeTick: updateTimePlayed,
            onRestart: restartGame,
            onHome: goHome
        })
        return
    }

    // initialising canvas and game
    const c = document.getElementById('pane').getContext('2d')
    const rootElement = document.documentElement

    function getViewportDimensions() {
        if (window.visualViewport) {
            return {
                width: Math.floor(window.visualViewport.width),
                height: Math.floor(window.visualViewport.height)
            }
        }
        return {
            width: window.innerWidth,
            height: window.innerHeight
        }
    }

    function updateKeyboardInset() {
        if (!window.visualViewport) {
            rootElement.style.setProperty('--keyboard-offset', '0px')
            document.body.classList.remove('keyboard-open')
            return
        }

        const vv = window.visualViewport
        const keyboardOffset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
        rootElement.style.setProperty('--keyboard-offset', keyboardOffset + 'px')
        document.body.classList.toggle('keyboard-open', keyboardOffset > 120)
    }

    function resizeCanvas() {
        const viewport = getViewportDimensions()
        const dpr = window.devicePixelRatio || 1
        c.canvas.width = Math.floor(viewport.width * dpr)
        c.canvas.height = Math.floor(viewport.height * dpr)
        c.canvas.style.width = viewport.width + 'px'
        c.canvas.style.height = viewport.height + 'px'
        c.setTransform(dpr, 0, 0, dpr, 0, 0)
        updateKeyboardInset()
    }

    resizeCanvas()
    let w = getViewportDimensions().width
    let h = getViewportDimensions().height
    let gameState = 'play'
    let gameResult = ''
    const BASE_FPS = 60
    let introTimer = 2 * BASE_FPS
    let lastFrameTimestamp = null


    if (typeof window !== 'undefined') {
        function windowResize() {
            resizeCanvas()
            const viewport = getViewportDimensions()
            w = viewport.width
            h = viewport.height
        };
        window.addEventListener('resize', windowResize)
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', windowResize)
            window.visualViewport.addEventListener('scroll', updateKeyboardInset)
        }
    }

    // timer for minion spawns, enemies, lives, combo, gameclock
    let respawnTimer = 0
    let lives = 10 // starting lives
    let liveslost = 0 // lives lost, based on words wrong
    let currentLives = 0 // lives-liveslost
    let correctWords = 0 // based on words right
    let enemiesAlive = 0 // current alive enemies
    const enemies = [] // enemy array to be filled 
    let initialEnemies = 1 // starting number of enemies
    let numEnemies = initialEnemies // increments
    const practiceTimerLength = 10 * BASE_FPS // seconds on LHS * (ms->sec convert)
    let practiceTimeRemaining = practiceTimerLength
    let score = 0
    let arrNumber = -1
    let boostArrNumber = 0
    let roundCount = (levelEnd - levelStart) > 0 ? 2600 : 0// === fix this ===
    let initialSpeed = 1 // === try convert to WPM ===
    const initialEnemySpawnRate = 5 * BASE_FPS //= ==need to convert to seconds ===
    let gameClock = 180 * BASE_FPS // seconds
    let timePlayed = 0 // updates players time played every 15 secs
    const updateTimeInterval = 5 // number of seconds between each timePlayed update
    const minutesConvertRate = 60 * BASE_FPS
    const secondsConvertRate = minutesConvertRate / 60
    let minutes = gameClock / minutesConvertRate
    let seconds = (gameClock % minutesConvertRate) / secondsConvertRate

    // combos and boosters
    let wordStreak = 0
    let boostTimer = 0 // no boost active at start
    const boostLength = 10 * BASE_FPS // seconds 
    const firstBoostCombo = 10
    const secondBoostCombo = 20
    const thirdBoostCombo = 30
    const boosters = [] // booster array
    let numBoosters = 0 // starting # of boosters

    // states for boost effects; none, slowMotionState, freezeMotionState, frenzyState
    let boosterState = 'none'

    // booster buttons, inactive state on start
    let slowMoBooster = false
    let freezerBooster = false
    let frenzyBooster = false

    // game mode specific variables
    switch (gameMode) {
        case 'Endurance':
            lives = 5
            break
        case 'Learning':
            lives = 5
            break
        case 'Freestyle':
            lives = 99999
            break
        case 'Practice':
            lives = 3
            break
    }

    // sub arrays for different levels
    const wordID = passWordID.slice(levelCaps[levelStart - 1], levelCaps[levelEnd])
    const hsk1 = passHanzi.slice(levelCaps[levelStart - 1], levelCaps[levelEnd])
    const hsk1pin = passPinyin.slice(levelCaps[levelStart - 1], levelCaps[levelEnd])
    const hsk1eng = passEnglish.slice(levelCaps[levelStart - 1], levelCaps[levelEnd])

    // sub arrays for booster words (grant effects)
    const wordIDBooster = passWordID.slice(0, levelCaps[levelEnd])
    const hsk1Booster = passHanzi.slice(0, levelCaps[levelEnd])
    const hsk1pinBooster = passPinyin.slice(0, levelCaps[levelEnd])
    const hsk1engBooster = passPinyin.slice(0, levelCaps[levelEnd])

    // intro animation
    function introduction(timestamp) {
        if (lastFrameTimestamp === null) {
            lastFrameTimestamp = timestamp
        }
        const elapsedMs = Math.max(0, timestamp - lastFrameTimestamp)
        const frameScale = Math.min(2.5, elapsedMs / (1000 / BASE_FPS) || 1)
        lastFrameTimestamp = timestamp

        c.save()
        c.fillStyle = 'rgb(255,255,255)'
        c.fillRect(0, 0, w, h)
        c.textAlign = 'center'
        c.fillStyle = 'rgba(0,0,0,' + (0.2 + introTimer / 120) + ')'
        c.font = '50pt sans-serif'
        c.fillText(gameMode === 'Learning' ? 'Sentence Mode' : gameMode, w * 0.5, h * 0.3)
        c.fillText('Level ' + levelChoice, w * 0.5, h * 0.5)
        c.restore()
        if (introTimer > 0) {
            introTimer -= frameScale
            requestAnimationFrame(introduction)
        } else {
            // display game and start running
            document.getElementById('inputtext').style.display = 'block'
            textinput.focus()
            if (gameMode === 'Endurance' || gameMode === 'Freestyle') {
                document.getElementById('boosterImages').style.display = 'block'
            }
            lastFrameTimestamp = null
            requestAnimationFrame(updateAll)
        }
    }
    requestAnimationFrame(introduction)

    // text box related variables
    let userInputText = ''
    const textinput = document.getElementById('inputtext')
    if (pane && textinput) {
        pane.addEventListener('pointerdown', function () {
            textinput.focus()
        })
    }
    textinput.addEventListener('keypress', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault()
            userInputText = document.getElementById('inputtext').value
            document.getElementById('inputtext').value = ''
        }
    })
    textinput.addEventListener('focus', function () {
        updateKeyboardInset()
    })
    textinput.addEventListener('blur', function () {
        setTimeout(updateKeyboardInset, 50)
    })

    function syncBoosterControls() {
        if (controlSlowBtn) {
            controlSlowBtn.disabled = !slowMoBooster
        }
        if (controlFreezeBtn) {
            controlFreezeBtn.disabled = !freezerBooster
        }
        if (controlFrenzyBtn) {
            controlFrenzyBtn.disabled = !frenzyBooster
        }
    }

    function resumeGame() {
        if (gameState === 'finish') {
            return
        }
        gameState = 'play'
        if (controlPauseBtn) {
            controlPauseBtn.textContent = 'Pause'
        }
        document.getElementById('pauseinterface').style.display = 'none'
        lastFrameTimestamp = null
        requestAnimationFrame(updateAll)
    }

    function pauseGame() {
        if (gameState !== 'play') {
            return
        }
        gameState = 'paused'
        if (controlPauseBtn) {
            controlPauseBtn.textContent = 'Resume'
        }
        Pause()
    }

    function navigateWithTransition(targetUrl, shouldReload) {
        if (shouldReload) {
            sessionStorage.setItem('reloading', 'true')
        }
        document.body.classList.add('page-transition-out')
        setTimeout(function () {
            window.location.href = targetUrl
        }, 220)
    }

    function restartGame() {
        document.getElementById('pauseinterface').style.display = 'none'
        navigateWithTransition('homepage.php', true)
    }

    function goHome() {
        document.getElementById('pauseinterface').style.display = 'none'
        navigateWithTransition('homepage.php', false)
    }

    const contBtn = document.getElementById('continuebtn')
    contBtn.addEventListener('click', function (event) {
        event.preventDefault()
        resumeGame()
    })

    const restBtn = document.getElementById('restartbtn')
    restBtn.addEventListener('click', function (event) {
        event.preventDefault()
        restartGame()
    })

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            event.preventDefault()
            if (gameState === 'play') {
                pauseGame()
            } else if (gameState === 'finish') {

            } else {
                resumeGame()
            }
        }
    })

    // slowMoButton activation
    function activateSlowMoBooster() {
        if (!slowMoBooster) {
            return
        }
        boosterState = 'slowMotionState'
        document.getElementById('slowMoImage').style.opacity = '0.3'
        boostTimer = boostLength
        slowMoBooster = false
        syncBoosterControls()
    }

    function activateFreezerBooster() {
        if (!freezerBooster) {
            return
        }
        boosterState = 'freezeMotionState'
        document.getElementById('freezeImage').style.opacity = '0.3'
        boostTimer = boostLength
        freezerBooster = false
        syncBoosterControls()
    }

    function activateFrenzyBooster() {
        if (!frenzyBooster) {
            return
        }
        boosterState = 'frenzyState'
        document.getElementById('frenzyImage').style.opacity = '0.3'
        boostTimer = boostLength
        lives += 5
        frenzyBooster = false
        syncBoosterControls()
    }

    document.addEventListener('keydown', function (event) {
        if (event.altKey && event.key === '1' && slowMoBooster) {
            event.preventDefault()
            activateSlowMoBooster()
        }
    })

    // freezerButton activation
    document.addEventListener('keydown', function (event) {
        if (event.altKey && event.key === '2' && freezerBooster) {
            event.preventDefault()
            activateFreezerBooster()
        }
    })

    // frenzyButton activation
    document.addEventListener('keydown', function (event) {
        if (event.altKey && event.key === '3' && frenzyBooster) {
            event.preventDefault()
            activateFrenzyBooster()
        }
    })

    const slowMoImage = document.getElementById('slowMoImage')
    const freezeImage = document.getElementById('freezeImage')
    const frenzyImage = document.getElementById('frenzyImage')
    if (slowMoImage) {
        slowMoImage.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateSlowMoBooster()
        })
    }
    if (freezeImage) {
        freezeImage.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateFreezerBooster()
        })
    }
    if (frenzyImage) {
        frenzyImage.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateFrenzyBooster()
        })
    }
    if (controlPauseBtn) {
        controlPauseBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            if (gameState === 'play') {
                pauseGame()
            } else {
                resumeGame()
            }
        })
    }
    if (controlRestartBtn) {
        controlRestartBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            restartGame()
        })
    }
    if (controlHomeBtn) {
        controlHomeBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            goHome()
        })
    }
    if (controlSlowBtn) {
        controlSlowBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateSlowMoBooster()
        })
    }
    if (controlFreezeBtn) {
        controlFreezeBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateFreezerBooster()
        })
    }
    if (controlFrenzyBtn) {
        controlFrenzyBtn.addEventListener('pointerdown', function (event) {
            event.preventDefault()
            activateFrenzyBooster()
        })
    }
    const resultRestartBtn = document.getElementById('resultRestartBtn')
    const resultHomeBtn = document.getElementById('resultHomeBtn')
    if (resultRestartBtn) {
        resultRestartBtn.addEventListener('click', function (event) {
            event.preventDefault()
            restartGame()
        })
    }
    if (resultHomeBtn) {
        resultHomeBtn.addEventListener('click', function (event) {
            event.preventDefault()
            goHome()
        })
    }
    syncBoosterControls()

    function Pause() {
        setTimeout(() => {
            document.getElementById('pauseinterface').style.display = 'block'
            c.save()
            c.fillStyle = 'rgba(0,0,0,0.5)'
            c.fillRect(0, 0, w, h)
            c.restore()
        }, BASE_FPS)
    }

    const homeBtn = document.getElementById('homebtn')
    homeBtn.addEventListener('click', function (event) {
        event.preventDefault()
        goHome()
    })

    function comboBoosterCheck() {
        if (wordStreak % firstBoostCombo === 0) {
            BoosterSpawn('slowmo')
        }
        if (wordStreak % secondBoostCombo === 0) {
            BoosterSpawn('freezer')
        }
        if (wordStreak % thirdBoostCombo === 0) {
            BoosterSpawn('freepts')
        }
    }

    function EnemySpawn() {
        if (roundCount < (hsk1.length)) {
            arrNumber += 1
            roundCount += 1
        } else { arrNumber = Math.floor(Math.random() * hsk1.length) }
        const f = new Enemy(gameMode, initialSpeed, c, w, wordID[arrNumber], hsk1[arrNumber], hsk1pin[arrNumber], hsk1eng[arrNumber])
        if (gameMode === 'Practice') {
            f.x = w / 2
            f.y = h / 2
            initialSpeed = 0
            f.dy = initialSpeed
            f.size = f.size * 3
            practiceTimeRemaining = practiceTimerLength
        }
        numEnemies += 1
        enemies.push(f)
    }

    function BoosterSpawn(typeOfBooster) {
        boostArrNumber = Math.floor(Math.random() * hsk1Booster.length)
        const b = new Booster(typeOfBooster, c, w, h, wordIDBooster[boostArrNumber], hsk1Booster[boostArrNumber], hsk1pinBooster[boostArrNumber], hsk1engBooster[boostArrNumber])
        numBoosters += 1
        boosters.push(b)
    }

    // starting number of enemies and starting array to be added to later
    for (let i = 0; i < initialEnemies; i++) {
        EnemySpawn()
        numEnemies -= 1
    }

    function updateAll(timestamp) {
        if (lastFrameTimestamp === null) {
            lastFrameTimestamp = timestamp
        }
        const elapsedMs = Math.max(0, timestamp - lastFrameTimestamp)
        const frameScale = Math.min(2.5, elapsedMs / (1000 / BASE_FPS) || 1)
        const viewportSpeedScale = Math.max(0.45, Math.min(1, h / Math.max(window.innerHeight, h)))
        const movementFrameScale = frameScale * viewportSpeedScale
        lastFrameTimestamp = timestamp

        // Update user playtime
        timePlayed += frameScale
        if (timePlayed >= updateTimeInterval * BASE_FPS) {
            updateTimePlayed(updateTimeInterval)
            timePlayed = 0
        }

        // Move enemies
        for (let i = 0; i < numEnemies; i++) {
            const enemy = enemies[i]
            // implementing movement effects
            if (boostTimer <= 0) {
                boosterState = 'none'
                enemy.dy = initialSpeed
            } else if (boosterState === 'slowMotionState') {
                enemy.dy = initialSpeed * 0.5
            } else if (boosterState === 'freezeMotionState') {
                enemy.dy = 0
            }
            enemy.move(movementFrameScale)
            if (enemy.y + enemy.size / 2 > h && enemy.passfail === '') {
                enemy.passfail = 'fail'
                enemy.size = 0
                wordStreak = 0
            }
            if (gameMode === 'Practice' && practiceTimeRemaining <= 0 && enemy.passfail === '') {
                enemy.passfail = 'fail'
                wordStreak = 0
                practiceTimeRemaining = practiceTimerLength / 2
            }
        }

        // Move boosters
        for (let i = 0; i < numBoosters; i++) {
            const booster = boosters[i]
            booster.move(movementFrameScale)
        }

        // boost timer decrement
        if (boostTimer >= 0) { boostTimer -= frameScale }

        // Erase everything, add redness depending on lives left
        c.clearRect(0, 0, w, h)
        const screenRedOpacity = liveslost / (liveslost + lives)
        c.save()
        c.fillStyle = 'rgba(255,0,0,' + screenRedOpacity * 0.3 + ')'
        c.fillRect(0, 0, w, h)
        c.restore()

        // resetting counted variables in for loop
        liveslost = 0
        const oldScore = score
        correctWords = 0
        enemiesAlive = 0

        // Redraw enemies and do checks
        for (let i = 0; i < numEnemies; i++) {
            enemies[i].draw()
            if (userInputText === enemies[i].textb && enemies[i].passfail === '') {
                score += 1
                wordStreak += 1
                enemies[i].passfail = 'pass'
                if (enemies[i].type !== 'Practice') {
                    databaseScoreUpdate(enemies[i].wordID)
                }
                switch (enemies[i].type) {
                    case 'Freestyle':
                    case 'Endurance':
                        comboBoosterCheck()
                        break
                    case 'Practice':
                        practiceTimeRemaining = 0
                        break
                }
            }
            if (enemies[i].type === 'Practice' && practiceTimeRemaining <= 0) {
                enemies[i].opac = 0
            }
            if (enemies[i].passfail === 'fail') {
                liveslost += 1
            } else if (enemies[i].passfail === 'pass') {
                correctWords += 1
            } else if (enemies[i].passfail === '') {
                enemiesAlive += 1
            }
        }

        // Redraw boosters and do checks
        for (let i = 0; i < numBoosters; i++) {
            boosters[i].draw()
            if (userInputText === boosters[i].textb && boosters[i].passfail === '') {
                score += 1
                wordStreak += 1
                boosters[i].passfail = 'pass'
                databaseScoreUpdate(boosters[i].wordID)
                comboBoosterCheck()

                switch (boosters[i].type) {
                    case 'slowmo':
                        document.getElementById('slowMoImage').style.opacity = '1'
                        slowMoBooster = true
                        syncBoosterControls()
                        break
                    case 'freezer':
                        document.getElementById('freezeImage').style.opacity = '1'
                        freezerBooster = true
                        syncBoosterControls()
                        break
                    case 'freepts':
                        document.getElementById('frenzyImage').style.opacity = '1'
                        frenzyBooster = true
                        syncBoosterControls()
                        break
                }
            }
        }

        // reset InputText after all checks
        if (userInputText !== '' && oldScore === score) {
            wordStreak = 0
        }
        userInputText = ''

        // enemy spawn rate
        switch (boosterState) {
            case 'slowMotionState':
                respawnTimer += frameScale * 0.5 * (1 + difficultyLevel / Math.max(1, 10 - numEnemies))// half speed
                break
            case 'freezeMotionState':
                respawnTimer += 0 // 0 speed
                break
            case 'frenzyState':
                respawnTimer += frameScale * (1 + difficultyLevel / Math.max(1, 10 - numEnemies)) // no change
                break
            default:
                respawnTimer += frameScale * (1 + difficultyLevel / Math.max(1, 10 - numEnemies)) // default speed
        }

        // check if conditions met to spawn enemy
        if (spawnEnemyCheck(gameMode, respawnTimer, initialEnemySpawnRate, numEnemies, enemiesAlive, practiceTimeRemaining)) {
            EnemySpawn()
            respawnTimer = 0
        } else if (gameMode === 'Practice') {
            practiceTimeRemaining -= frameScale
        }

        // check if the game is over
        currentLives = lives - liveslost
        let gameOverResult = isGameOver(gameMode, currentLives, enemiesAlive, numEnemies, gameClock, score)
        if (gameOverResult) {
            gameState = gameOverResult.gameState
            gameResult = gameOverResult.gameResult
        }

        // Show score/clock/lives/level in a responsive HUD
        c.save()
        const compactHud = w < 900
        const hudHeight = compactHud ? 64 : 46
        const hudPrimaryFont = compactHud ? (w < 520 ? 11 : 13) : 18
        const hudSecondaryFont = compactHud ? (w < 520 ? 10 : 12) : 14
        const topLineY = compactHud ? 24 : 30
        const bottomLineY = compactHud ? 48 : 0
        const sidePadding = compactHud ? 10 : 14

        c.fillStyle = 'rgba(22, 28, 38, 0.9)'
        c.fillRect(0, 0, w, hudHeight)
        c.fillStyle = 'white'
        c.font = hudPrimaryFont + 'pt sans-serif'

        c.textAlign = 'start'
        c.fillText('Lives: ' + currentLives, sidePadding, topLineY)
        c.textAlign = 'center'
        c.fillText('Level ' + levelChoice, w * 0.5, topLineY)
        c.textAlign = 'end'

        if (gameMode === 'Beat The Clock') {
            gameClock -= frameScale
            minutes = Math.floor(gameClock / minutesConvertRate)
            seconds = ('0' + Math.floor((gameClock % minutesConvertRate) / secondsConvertRate)).slice(-2)
            c.fillText('Time: ' + minutes + ':' + seconds, w - sidePadding, topLineY)
        } else if (gameMode === 'Learning') {
            c.fillText('Questions: ' + Math.max(0, LEARNING_MODE_QUESTION_TARGET - numEnemies), w - sidePadding, topLineY)
        } else if (gameMode === 'Regular' || gameMode === 'Practice') {
            c.fillText('Enemies: ' + Math.max(0, 40 - numEnemies), w - sidePadding, topLineY)
        } else {
            c.fillText('Score: ' + score, w - sidePadding, topLineY)
        }

        if (compactHud) {
            c.font = hudSecondaryFont + 'pt sans-serif'
            c.textAlign = 'start'
            c.fillText('Mode: ' + gameMode, sidePadding, bottomLineY)
            c.textAlign = 'end'
            c.fillText('Streak: ' + wordStreak, w - sidePadding, bottomLineY)
        }
        c.restore()
        // Do it all again in a little while
        // Only animate if the game isn't over
        if (gameState === 'play') {
            window.requestAnimationFrame(updateAll)
        } else if (gameState === 'finish') {
            endGameresults()
        }
    }

    function endGameresults() {
        // screen clear
        c.clearRect(0, 0, w, h)

        // updating level score
        if (gameResult === 'pass' && levelStart === levelEnd) {
            alert('Congratulations you won!')
            const hr = new XMLHttpRequest()
            let url = 'updateLevelScore.php?level=' + levelStart + '&mode=' + gameMode
            if (liveslost === 0) {
                url = 'updateLevelScore.php?diff=' + difficultyLevel + '&level=' + levelStart + '&mode=' + gameMode
            }
            hr.open('POST', url, true)
            hr.send()
        }

        // failure array
        const failedHanzi = []
        const failedPinyin = []
        const failedEnglish = []
        for (let i = 0; i < numEnemies; i++) {
            if (enemies[i].passfail === 'fail') {
                const failedHanziCell = enemies[i].textb
                const failedPinyinCell = enemies[i].textpin
                const failedEnglishCell = enemies[i].texteng
                failedHanzi.push(failedHanziCell)
                failedPinyin.push(failedPinyinCell)
                failedEnglish.push(failedEnglishCell)
            }
        }
        const table = document.createElement('table')
        // adding header to table
        const rowHeader = table.insertRow(-1)
        const firstCellHeader = rowHeader.insertCell(-1)
        firstCellHeader.appendChild(document.createTextNode('\xa0\xa0 Hanzi \xa0\xa0'))
        const secondCellHeader = rowHeader.insertCell(-1)
        secondCellHeader.appendChild(document.createTextNode('\xa0\xa0 Pinyin \xa0\xa0'))
        const thirdCellHeader = rowHeader.insertCell(-1)
        thirdCellHeader.appendChild(document.createTextNode('\xa0\xa0 English \xa0\xa0'))

        // populating the table with data from array
        for (let i = 0; i < failedHanzi.length; i++) {
            const row = table.insertRow(-1)
            const firstNameCell = row.insertCell(-1)
            firstNameCell.appendChild(document.createTextNode('\xa0\xa0' + failedHanzi[i] + '\xa0\xa0'))
            const secondNameCell = row.insertCell(-1)
            secondNameCell.appendChild(document.createTextNode('\xa0\xa0' + failedPinyin[i] + '\xa0\xa0'))
            const lastNameCell = row.insertCell(-1)
            lastNameCell.appendChild(document.createTextNode('\xa0\xa0' + failedEnglish[i] + '\xa0\xa0'))
        }

        // success array
        const successHanzi = []
        const successPinyin = []
        const successEnglish = []
        for (let i = 0; i < numEnemies; i++) {
            if (enemies[i].passfail === 'pass') {
                const successHanziCell = enemies[i].textb
                const successPinyinCell = enemies[i].textpin
                const successEnglishCell = enemies[i].texteng
                successHanzi.push(successHanziCell)
                successPinyin.push(successPinyinCell)
                successEnglish.push(successEnglishCell)
            }
        }
        const successTable = document.createElement('table')
        // adding header to table
        const successRowHeader = successTable.insertRow(-1)
        const successFirstCellHeader = successRowHeader.insertCell(-1)
        successFirstCellHeader.appendChild(document.createTextNode('\xa0\xa0 Hanzi \xa0\xa0'))
        const successSecondCellHeader = successRowHeader.insertCell(-1)
        successSecondCellHeader.appendChild(document.createTextNode('\xa0\xa0 Pinyin \xa0\xa0'))
        const successThirdCellHeader = successRowHeader.insertCell(-1)
        successThirdCellHeader.appendChild(document.createTextNode('\xa0\xa0 English \xa0\xa0'))

        // populating table with array
        for (let i = 0; i < successHanzi.length; i++) {
            const row = successTable.insertRow(-1)
            const firstNameCell = row.insertCell(-1)
            firstNameCell.appendChild(document.createTextNode('\xa0\xa0' + successHanzi[i] + '\xa0\xa0'))
            const secondNameCell = row.insertCell(-1)
            secondNameCell.appendChild(document.createTextNode('\xa0\xa0' + successPinyin[i] + '\xa0\xa0'))
            const lastNameCell = row.insertCell(-1)
            lastNameCell.appendChild(document.createTextNode('\xa0\xa0' + successEnglish[i] + '\xa0\xa0'))
        }
        document.getElementById('pane').style.display = 'none'
        if (controlBar) {
            controlBar.style.display = 'none'
        }
        const divs = document.getElementsByClassName('results')
        for (let i = 0; i < divs.length; i++) {
            divs[i].style.display = 'block'
            requestAnimationFrame(function () {
                divs[i].classList.add('results-visible')
            })
        }
        document.getElementById('failureTable').appendChild(table)
        document.getElementById('successTable').appendChild(successTable)
        endgameDisplayLayout()
    }
    }

    const loadingRetryBtn = document.getElementById('gameLoadingRetry')
    if (loadingRetryBtn) {
        loadingRetryBtn.onclick = function () {
            loadGameData()
        }
    }
    loadGameData()
}

function endgameDisplayLayout() {
    document.getElementById('inputtext').style.display = 'none'
    const controlBar = document.getElementById('inGameControlBar')
    if (controlBar) {
        controlBar.style.display = 'none'
    }
    document.getElementById('slowMoImage').style.opacity = '0.3'
    document.getElementById('freezeImage').style.opacity = '0.3'
    document.getElementById('frenzyImage').style.opacity = '0.3'
    document.getElementById('boosterImages').style.display = 'none'
}

function Enemy(gameMode, initialSpeed, c, w, wordID, hsk1, hsk1pin, hsk1eng) {
    this.isize = 30
    this.maxDy = initialSpeed

    this.init = function () {
        this.type = gameMode
        this.size = this.isize
        const s = this.size
        this.x = Math.random() * (w * 0.8) + (w * 0.1)
        this.y = s / 2
        const maxDy = this.maxDy
        this.dy = initialSpeed
        this.r = 255
        this.g = 255
        this.b = 255
        this.opac = 1
        // this.maxDy = 3;
        this.passfail = ''
        this.wordID = wordID
        this.textb = hsk1
        this.textpin = hsk1pin
        this.texteng = hsk1eng
    }
    this.init()

    this.move = function (frameScale = 1) {
        const s = this.size
        this.y += this.dy * frameScale
    }

    this.draw = function () {
        // Death Animation
        if (this.passfail === 'pass' && this.opac >= 0) {
            this.size -= 1 / 3
            this.opac = Math.max(0, this.opac - 0.03)
            this.y -= this.dy
        }
        const s = this.size
        const x = this.x
        const y = this.y
        const r = this.r
        const g = this.g
        const b = this.b
        const opac = this.opac
        let te = this.textb
        let teng

        if (this.passfail === 'fail' && this.type === 'Practice' && this.opac > 0) {
            te = this.textpin
            teng = this.texteng
        }

        if (opac <= 0) { return }

        c.save()
        c.translate(x, y)
        c.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + opac + ')'
        c.font = s + 'pt sans-serif'
        c.textAlign = 'center'
        if (this.passfail === 'pass') { c.lineWidth = 0 } else { c.lineWidth = 3 };
        c.strokeText(te, -s / 2, s / 10)
        c.fillText(te, -s / 2, s / 10)
        if (teng) {
            c.save()
            c.font = s / 3 + 'pt sans-serif'
            c.strokeText(teng, -s / 2, s * 1.3)
            c.fillText(teng, -s / 2, s * 1.3)
            c.restore()
        }
        c.restore()
    }
}

function Booster(boosterType, c, w, h, wordIDBooster, hsk1Booster, hsk1pinBooster, hsk1engBooster) {
    this.isize = 30
    this.maxDy = 1 / 3
    this.type = boosterType

    this.init = function () {
        this.size = this.isize
        const s = this.size
        this.x = Math.random() * (w * 0.8) + (w * 0.1)
        this.y = s / 2
        const maxDy = this.maxDy
        this.dy = maxDy
        this.opac = 1
        switch (this.type) {
            case 'freezer':
                this.r = 0
                this.g = 0
                this.b = 255
                break
            case 'slowmo':
                this.r = 0
                this.g = 255
                this.b = 0
                break
            case 'freepts':
                this.r = 255
                this.g = 0
                this.b = 0
                break
            default:
                this.r = 255
                this.g = 255
                this.b = 255
        }
        this.passfail = ''
        this.wordID = wordIDBooster
        this.textb = hsk1Booster
        this.textpin = hsk1pinBooster
        this.texteng = hsk1engBooster
    }
    this.init()

    this.move = function (frameScale = 1) {
        const s = this.size
        this.y += this.dy * frameScale
        if (this.y + s / 2 > h && this.passfail === '') {
            this.passfail = 'fail'
            this.size = 0
        }
    }

    this.draw = function () {
        // Death Animation
        if (this.passfail === 'pass' && this.opac >= 0) {
            this.size -= 1 / 3
            this.opac = Math.max(0, this.opac - 0.03)
            this.y -= this.dy
        }
        const s = this.size
        const x = this.x
        const y = this.y
        const r = this.r
        const g = this.g
        const b = this.b
        const opac = this.opac
        const te = this.textb

        if (opac <= 0) { return }

        c.save()
        c.translate(x, y)
        c.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + opac + ')'
        c.font = s + 'pt sans-serif'
        c.textAlign = 'center'
        if (this.passfail === 'pass') { c.lineWidth = 0 } else { c.lineWidth = 3 };
        c.strokeText(te, -s / 2, s / 10)
        c.fillText(te, -s / 2, s / 10)
        c.restore()
    }
}

function spawnEnemyCheck(gameMode, respawnTimer, initialEnemySpawnRate, numEnemies, enemiesAlive, practiceTimeRemaining) {
    switch (gameMode) {
        case 'Regular':
            if (respawnTimer > initialEnemySpawnRate && numEnemies < 40) {
                respawnTimer = 0
                return true
            }
            break
        case 'Learning':
            if (respawnTimer > initialEnemySpawnRate && numEnemies < 10) {
                respawnTimer = 0
                return true
            }
            break
        case 'Practice':
            if (enemiesAlive === 0 && practiceTimeRemaining === 0) {
                return true
            }
            break
        case 'Race To Finish':
            if (enemiesAlive === 0) {
                return true
            }
            break
        default:
            if (respawnTimer > initialEnemySpawnRate) {
                respawnTimer = 0
                return true
            }
            break
    }
    return false
}

function isGameOver(gameMode, currentLives, enemiesAlive, numEnemies, gameClock, score) {
    let gameState, gameResult
    switch (gameMode) {
        case 'Regular':
            if (currentLives <= 0) {
                gameState = 'finish'
                gameResult = 'fail'
                return { gameState, gameResult }
            } else if (enemiesAlive === 0 && numEnemies >= 40) {
                gameState = 'finish'
                gameResult = 'pass'
                return { gameState, gameResult }
            }
            break
        case 'Learning':
            if (currentLives <= 0) {
                gameState = 'finish'
                gameResult = 'fail'
                return { gameState, gameResult }
            } else if (enemiesAlive === 0 && numEnemies >= 10) {
                gameState = 'finish'
                gameResult = 'pass'
                return { gameState, gameResult }
            }
            break
        case 'Beat The Clock':
            if (currentLives <= 0) {
                gameState = 'finish'
                gameResult = 'fail'
                return { gameState, gameResult }
            } else if (gameClock <= 0) {
                gameState = 'finish'
                gameResult = 'pass'
                return { gameState, gameResult }
            }
            break
        case 'Endurance':
            if (currentLives <= 0) {
                gameState = 'finish'
                gameResult = 'fail'
                return { gameState, gameResult }
            }
            break
        case 'Practice':
        case 'Race To Finish':
            if (currentLives <= 0) {
                gameState = 'finish'
                gameResult = 'fail'
                return { gameState, gameResult }
            } else if (score >= 25) {
                gameState = 'finish'
                gameResult = 'pass'
                return { gameState, gameResult }
            }
            break
        case 'Freestyle':
            break
    }
    return false
}


function databaseScoreUpdate(dataName) {
    const data = dataName
    const hr = new XMLHttpRequest()
    const url = 'updateScore.php?q='
    hr.open('POST', url + data, true)
    hr.send()
}

function updateTimePlayed(timeInterval) {
    const interval = timeInterval
    const hr = new XMLHttpRequest()
    const url = 'updateTimePlayed.php?q='
    hr.open('POST', url+interval, true)
    hr.send()
}
export { Game, restartLevel, endgameDisplayLayout, spawnEnemyCheck, isGameOver, Booster, Enemy }
