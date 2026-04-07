function shuffle(arr) {
    const clone = arr.slice()
    for (let i = clone.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = clone[i]
        clone[i] = clone[j]
        clone[j] = tmp
    }
    return clone
}

function uniqueValues(values) {
    const seen = new Set()
    const result = []
    for (let i = 0; i < values.length; i++) {
        const normalized = String(values[i] || '').trim().toLowerCase()
        if (!normalized || seen.has(normalized)) {
            continue
        }
        seen.add(normalized)
        result.push(String(values[i]).trim())
    }
    return result
}

function pickRandom(items, count) {
    return shuffle(items).slice(0, Math.max(0, count))
}

function ensureLearningRoot() {
    let root = document.getElementById('learningModeRoot')
    if (!root) {
        root = document.createElement('div')
        root.id = 'learningModeRoot'
        root.className = 'learning-mode-root'
        document.body.appendChild(root)
    }
    return root
}

function normalizeAnswer(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase()
}

function speakText(text) {
    if (!window.speechSynthesis || !text) {
        return
    }
    const value = String(text).trim()
    if (!value) {
        return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(value)
    utterance.rate = 0.9
    utterance.lang = /[\u3400-\u9FBF]/.test(value) ? 'zh-CN' : 'en-US'
    window.speechSynthesis.speak(utterance)
}

function parseSentenceCsv(text) {
    const rows = String(text || '').split(/\r?\n/)
    const sentences = []
    for (let i = 1; i < rows.length; i++) {
        if (!rows[i]) {
            continue
        }
        const cols = rows[i].split(',')
        if (cols.length < 3) {
            continue
        }
        const chinese = (cols[0] || '').trim()
        const english = (cols[2] || '').trim()
        if (!chinese || !english) {
            continue
        }
        sentences.push({ chinese: chinese, english: english })
    }
    return sentences
}

function tokenizeEnglish(sentence) {
    return String(sentence || '').split(/\s+/).map(function (item) {
        return item.trim()
    }).filter(Boolean)
}

function tokenizeChinese(sentence) {
    const chars = String(sentence || '').replace(/[\s，。！？；：、“”]/g, '')
    return Array.from(chars).filter(Boolean)
}

function chooseSentence(sentences, wordsInLevel) {
    if (sentences.length > 0) {
        return sentences[Math.floor(Math.random() * sentences.length)]
    }
    const sample = pickRandom(wordsInLevel, 2)
    const left = sample[0] || wordsInLevel[0]
    const right = sample[1] || wordsInLevel[0]
    return {
        chinese: left ? left.hanzi + (right ? right.hanzi : '') : '',
        english: left ? left.english + ' ' + (right ? right.english : '') : ''
    }
}

function buildFillQuestion(sentences, wordsInLevel, distractorPool) {
    const sentence = chooseSentence(sentences, wordsInLevel)
    const useChineseBlank = Math.random() > 0.5
    let prompt = ''
    let answer = ''
    let answerWordId = null
    let translation = ''
    let pool = []
    let language = 'english'

    if (useChineseBlank) {
        const tokens = tokenizeChinese(sentence.chinese)
        if (tokens.length > 1) {
            const index = Math.floor(Math.random() * tokens.length)
            answer = tokens[index]
            tokens[index] = '___'
            prompt = tokens.join('')
            translation = sentence.english
            pool = uniqueValues(distractorPool.map(function (item) { return item.hanzi }))
            language = 'chinese'
        }
    }

    if (!answer) {
        const tokens = tokenizeEnglish(sentence.english)
        const validTokenIndexes = []
        for (let i = 0; i < tokens.length; i++) {
            if (/[A-Za-z]/.test(tokens[i])) {
                validTokenIndexes.push(i)
            }
        }
        const fallbackIndex = validTokenIndexes.length > 0
            ? validTokenIndexes[Math.floor(Math.random() * validTokenIndexes.length)]
            : Math.floor(Math.random() * Math.max(1, tokens.length))
        answer = tokens[fallbackIndex] || ''
        tokens[fallbackIndex] = '___'
        prompt = tokens.join(' ')
        translation = sentence.chinese
        pool = uniqueValues(distractorPool.map(function (item) { return item.english }))
        language = 'english'
    }

    for (let i = 0; i < wordsInLevel.length; i++) {
        const candidate = language === 'chinese' ? wordsInLevel[i].hanzi : wordsInLevel[i].english
        if (normalizeAnswer(candidate) === normalizeAnswer(answer)) {
            answerWordId = wordsInLevel[i].wordID
            break
        }
    }

    const optionPool = [answer].concat(pool.filter(function (item) {
        return normalizeAnswer(item) !== normalizeAnswer(answer)
    }))
    const options = pickRandom(uniqueValues(optionPool), 5)
    if (!options.some(function (item) { return normalizeAnswer(item) === normalizeAnswer(answer) })) {
        options[Math.floor(Math.random() * options.length)] = answer
    }

    return {
        type: 'fillGap',
        prompt: prompt,
        translation: translation,
        answer: answer,
        options: shuffle(options),
        answerWordId: answerWordId,
        language: language
    }
}

function buildReconstructQuestion(sentences, wordsInLevel, distractorPool) {
    const sentence = chooseSentence(sentences, wordsInLevel)
    const buildChinese = Math.random() > 0.5
    const answerTokens = buildChinese ? tokenizeChinese(sentence.chinese) : tokenizeEnglish(sentence.english)
    const cleanTokens = answerTokens.slice(0, 8)
    const distractorPoolTokens = buildChinese
        ? uniqueValues(distractorPool.map(function (item) { return item.hanzi }))
        : uniqueValues(distractorPool.map(function (item) { return item.english }))
    const distractors = pickRandom(distractorPoolTokens.filter(function (item) {
        return !cleanTokens.some(function (token) {
            return normalizeAnswer(token) === normalizeAnswer(item)
        })
    }), 2)

    return {
        type: 'reconstruct',
        prompt: buildChinese ? sentence.english : sentence.chinese,
        answerTokens: cleanTokens,
        tokenChoices: shuffle(cleanTokens.concat(distractors)),
        language: buildChinese ? 'chinese' : 'english'
    }
}

function buildMatchQuestion(wordsInLevel) {
    const pairs = pickRandom(wordsInLevel, 5).map(function (item) {
        return {
            wordID: item.wordID,
            left: item.english,
            right: item.hanzi
        }
    })
    return {
        type: 'match',
        pairs: pairs,
        shuffledRight: shuffle(pairs.slice())
    }
}

function buildQuestionSet(sentences, wordsInLevel, distractorPool) {
    const plan = shuffle(['fillGap', 'fillGap', 'fillGap', 'reconstruct', 'reconstruct', 'reconstruct', 'match', 'match', 'match', 'fillGap'])
    const questions = []
    for (let i = 0; i < plan.length; i++) {
        if (plan[i] === 'fillGap') {
            questions.push(buildFillQuestion(sentences, wordsInLevel, distractorPool))
        } else if (plan[i] === 'reconstruct') {
            questions.push(buildReconstructQuestion(sentences, wordsInLevel, distractorPool))
        } else {
            questions.push(buildMatchQuestion(wordsInLevel))
        }
    }
    return questions
}

function makeTable(headers, rows) {
    const table = document.createElement('table')
    const rowHeader = table.insertRow(-1)
    for (let i = 0; i < headers.length; i++) {
        const cell = rowHeader.insertCell(-1)
        cell.appendChild(document.createTextNode(' ' + headers[i] + ' '))
    }
    for (let r = 0; r < rows.length; r++) {
        const row = table.insertRow(-1)
        for (let c = 0; c < headers.length; c++) {
            const cell = row.insertCell(-1)
            const value = rows[r][c] || '-'
            cell.appendChild(document.createTextNode(' ' + value + ' '))
        }
    }
    return table
}

export async function runLearningMode(config) {
    const root = ensureLearningRoot()
    const pane = document.getElementById('pane')
    const input = document.getElementById('inputtext')
    const controlBar = document.getElementById('inGameControlBar')
    const pauseBtn = document.getElementById('controlPauseBtn')
    const restartBtn = document.getElementById('controlRestartBtn')
    const homeBtn = document.getElementById('controlHomeBtn')
    const slowBtn = document.getElementById('controlSlowBtn')
    const freezeBtn = document.getElementById('controlFreezeBtn')
    const frenzyBtn = document.getElementById('controlFrenzyBtn')
    const pauseInterface = document.getElementById('pauseinterface')
    const resultRestartBtn = document.getElementById('resultRestartBtn')
    const resultHomeBtn = document.getElementById('resultHomeBtn')

    if (pane) pane.style.display = 'none'
    if (input) input.style.display = 'none'
    if (controlBar) controlBar.style.display = 'flex'
    if (controlBar) controlBar.classList.add('learning-control-scroll')
    if (slowBtn) slowBtn.style.display = 'none'
    if (freezeBtn) freezeBtn.style.display = 'none'
    if (frenzyBtn) frenzyBtn.style.display = 'none'
    if (pauseInterface) pauseInterface.style.display = 'none'

    ;[pauseBtn, restartBtn, homeBtn].forEach(function (btn) {
        if (!btn || btn.querySelector('.label-scroll')) {
            return
        }
        const label = document.createElement('span')
        label.className = 'label-scroll'
        label.textContent = btn.textContent
        btn.textContent = ''
        btn.appendChild(label)
    })

    const resultSections = document.getElementsByClassName('results')
    for (let i = 0; i < resultSections.length; i++) {
        resultSections[i].style.display = 'none'
        resultSections[i].classList.remove('results-visible')
    }
    const failureTable = document.getElementById('failureTable')
    const successTable = document.getElementById('successTable')
    if (failureTable) failureTable.innerHTML = ''
    if (successTable) successTable.innerHTML = ''

    let sentences = []
    try {
        const resp = await fetch('hsk4sentences.csv', { cache: 'no-store' })
        if (resp.ok) {
            const csvText = await resp.text()
            sentences = parseSentenceCsv(csvText)
        }
    } catch (error) {
        console.warn('Learning mode sentence CSV could not be loaded.', error)
    }

    const wordsInLevel = config.wordsInLevel && config.wordsInLevel.length > 0
        ? config.wordsInLevel
        : config.distractorPool.slice(0, 50)
    const distractorPool = config.distractorPool && config.distractorPool.length > 0
        ? config.distractorPool
        : wordsInLevel

    const questions = buildQuestionSet(sentences, wordsInLevel, distractorPool)

    let lives = 5
    let score = 0
    let currentQuestionIndex = 0
    let paused = false
    let ended = false
    let elapsedSeconds = 0
    const mistakes = []
    const successes = []

    function pushMistake(questionType, prompt, userAnswer, correctAnswer) {
        mistakes.push([questionType, prompt, userAnswer, correctAnswer])
    }

    function pushSuccess(questionType, prompt, answer) {
        successes.push([questionType, prompt, answer])
    }

    function getQuestionTypeLabel(type) {
        if (type === 'fillGap') return 'Fill Gap'
        if (type === 'reconstruct') return 'Reconstruct'
        return 'Match'
    }

    function finish() {
        if (ended) {
            return
        }
        ended = true
        root.innerHTML = ''
        root.style.display = 'none'
        if (controlBar) {
            controlBar.style.display = 'none'
        }

        if (failureTable) {
            failureTable.innerHTML = ''
            failureTable.appendChild(makeTable(['Type', 'Prompt', 'Your Answer', 'Correct Answer'], mistakes))
        }
        if (successTable) {
            successTable.innerHTML = ''
            successTable.appendChild(makeTable(['Type', 'Prompt', 'Correct Answer'], successes))
        }

        for (let i = 0; i < resultSections.length; i++) {
            resultSections[i].style.display = 'block'
            requestAnimationFrame(function () {
                resultSections[i].classList.add('results-visible')
            })
        }
    }

    function nextQuestion() {
        if (lives <= 0 || currentQuestionIndex >= questions.length) {
            finish()
            return
        }
        renderQuestion(questions[currentQuestionIndex])
    }

    function updateStatusBar() {
        const status = document.getElementById('learningModeStatus')
        if (!status) {
            return
        }
        status.textContent = 'Lives: ' + lives + ' | Question: ' + (currentQuestionIndex + 1) + '/10 | Score: ' + score + ' | Level: ' + config.levelChoice
    }

    function markCorrect(wordID) {
        score += 1
        if (wordID) {
            config.onCorrectWord(wordID)
        }
    }

    function loseLife() {
        lives -= 1
        if (lives < 0) {
            lives = 0
        }
    }

    function clearRoot() {
        root.innerHTML = ''
        root.style.display = 'block'
    }

    function renderQuestion(question) {
        clearRoot()
        updateStatusBar()

        const shell = document.createElement('div')
        shell.className = 'learning-mode-shell'

        const status = document.createElement('div')
        status.id = 'learningModeStatus'
        status.className = 'learning-mode-status'
        shell.appendChild(status)

        const title = document.createElement('h3')
        title.className = 'learning-mode-title'
        title.textContent = getQuestionTypeLabel(question.type)
        shell.appendChild(title)

        const content = document.createElement('div')
        content.className = 'learning-mode-content'
        shell.appendChild(content)

        const pauseLayer = document.createElement('div')
        pauseLayer.className = 'learning-mode-pause-layer'
        pauseLayer.textContent = 'Paused'
        pauseLayer.style.display = paused ? 'flex' : 'none'
        shell.appendChild(pauseLayer)

        root.appendChild(shell)
        updateStatusBar()

        if (question.type === 'fillGap') {
            renderFillGap(question, content)
        } else if (question.type === 'reconstruct') {
            renderReconstruct(question, content)
        } else {
            renderMatch(question, content)
        }
    }

    function renderFillGap(question, container) {
        const prompt = document.createElement('div')
        prompt.className = 'learning-mode-prompt'
        prompt.textContent = question.prompt
        container.appendChild(prompt)

        const translation = document.createElement('div')
        translation.className = 'learning-mode-translation'
        translation.textContent = question.translation
        container.appendChild(translation)

        const optionsWrap = document.createElement('div')
        optionsWrap.className = 'learning-mode-options'
        container.appendChild(optionsWrap)

        let selected = ''
        for (let i = 0; i < question.options.length; i++) {
            const btn = document.createElement('button')
            btn.className = 'btn btn-outline-light learning-mode-option'
            btn.type = 'button'
            btn.textContent = question.options[i]
            btn.onclick = function () {
                if (paused || ended) {
                    return
                }
                selected = question.options[i]
                const buttons = optionsWrap.querySelectorAll('button')
                buttons.forEach(function (item) {
                    item.classList.remove('selected')
                })
                btn.classList.add('selected')
                submit.disabled = false
                const parts = question.prompt.split('___')
                prompt.innerHTML = ''
                if (parts[0]) prompt.appendChild(document.createTextNode(parts[0]))
                const mark = document.createElement('strong')
                mark.style.color = '#ffd36d'
                mark.textContent = selected
                prompt.appendChild(mark)
                if (parts[1]) prompt.appendChild(document.createTextNode(parts[1]))
            }
            optionsWrap.appendChild(btn)
        }

        const submit = document.createElement('button')
        submit.type = 'button'
        submit.className = 'btn btn-success learning-mode-submit'
        submit.disabled = true
        submit.textContent = 'Submit'
        submit.onclick = function () {
            if (paused || ended) {
                return
            }
            const isCorrect = normalizeAnswer(selected) === normalizeAnswer(question.answer)
            if (isCorrect) {
                markCorrect(question.answerWordId)
                pushSuccess('Fill Gap', question.prompt, question.answer)
            } else {
                loseLife()
                pushMistake('Fill Gap', question.prompt, selected, question.answer)
            }
            currentQuestionIndex += 1
            nextQuestion()
        }
        container.appendChild(submit)
    }

    function renderReconstruct(question, container) {
        const prompt = document.createElement('div')
        prompt.className = 'learning-mode-prompt'
        prompt.textContent = question.prompt
        container.appendChild(prompt)

        const slotsWrap = document.createElement('div')
        slotsWrap.className = 'learning-mode-slots'
        container.appendChild(slotsWrap)

        const bankWrap = document.createElement('div')
        bankWrap.className = 'learning-mode-options'
        container.appendChild(bankWrap)

        const selectedTokens = new Array(question.answerTokens.length).fill('')
        const tokenButtons = []

        function drawSlots() {
            slotsWrap.innerHTML = ''
            for (let i = 0; i < selectedTokens.length; i++) {
                const slot = document.createElement('button')
                slot.type = 'button'
                slot.className = 'learning-mode-slot'
                slot.textContent = selectedTokens[i] || '_'
                slot.onclick = function () {
                    if (!selectedTokens[i] || paused || ended) {
                        return
                    }
                    const token = selectedTokens[i]
                    selectedTokens[i] = ''
                    for (let k = 0; k < tokenButtons.length; k++) {
                        if (tokenButtons[k].dataset.token === token && tokenButtons[k].disabled) {
                            tokenButtons[k].disabled = false
                            break
                        }
                    }
                    drawSlots()
                    submit.disabled = selectedTokens.some(function (item) { return !item })
                }
                slotsWrap.appendChild(slot)
            }
        }

        for (let i = 0; i < question.tokenChoices.length; i++) {
            const token = question.tokenChoices[i]
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'btn btn-outline-light learning-mode-option'
            btn.dataset.token = token
            btn.textContent = token
            btn.onclick = function () {
                if (paused || ended || btn.disabled) {
                    return
                }
                speakText(token)
                const openIndex = selectedTokens.findIndex(function (item) { return !item })
                if (openIndex === -1) {
                    return
                }
                selectedTokens[openIndex] = token
                btn.disabled = true
                drawSlots()
                submit.disabled = selectedTokens.some(function (item) { return !item })
            }
            tokenButtons.push(btn)
            bankWrap.appendChild(btn)
        }

        const submit = document.createElement('button')
        submit.type = 'button'
        submit.className = 'btn btn-success learning-mode-submit'
        submit.textContent = 'Submit'
        submit.disabled = true
        submit.onclick = function () {
            if (paused || ended) {
                return
            }
            const userAnswer = question.language === 'chinese'
                ? selectedTokens.join('')
                : selectedTokens.join(' ')
            const correctAnswer = question.language === 'chinese'
                ? question.answerTokens.join('')
                : question.answerTokens.join(' ')
            const isCorrect = normalizeAnswer(userAnswer) === normalizeAnswer(correctAnswer)
            if (isCorrect) {
                markCorrect(null)
                pushSuccess('Reconstruct', question.prompt, correctAnswer)
            } else {
                loseLife()
                pushMistake('Reconstruct', question.prompt, userAnswer, correctAnswer)
            }
            currentQuestionIndex += 1
            nextQuestion()
        }

        drawSlots()
        container.appendChild(submit)
    }

    function renderMatch(question, container) {
        const prompt = document.createElement('div')
        prompt.className = 'learning-mode-prompt'
        prompt.textContent = 'Tap one English word and one Chinese word to match.'
        container.appendChild(prompt)

        const grid = document.createElement('div')
        grid.className = 'learning-mode-match-grid'
        container.appendChild(grid)

        const leftColumn = document.createElement('div')
        leftColumn.className = 'learning-mode-match-column'
        const rightColumn = document.createElement('div')
        rightColumn.className = 'learning-mode-match-column'
        grid.appendChild(leftColumn)
        grid.appendChild(rightColumn)

        let selectedLeft = null
        let selectedRight = null
        const matched = new Set()

        function clearSelectionStyles() {
            const selected = grid.querySelectorAll('.selected')
            selected.forEach(function (item) {
                item.classList.remove('selected')
            })
        }

        function tryMatch() {
            if (!selectedLeft || !selectedRight) {
                return
            }
            if (selectedLeft.wordID === selectedRight.wordID) {
                matched.add(selectedLeft.wordID)
                selectedLeft.button.classList.add('matched')
                selectedRight.button.classList.add('matched')
                selectedLeft.button.disabled = true
                selectedRight.button.disabled = true
                markCorrect(selectedLeft.wordID)
                selectedLeft = null
                selectedRight = null
                clearSelectionStyles()
                updateStatusBar()
                if (lives <= 0) {
                    finish()
                    return
                }
                if (matched.size === question.pairs.length) {
                    pushSuccess('Match', '5 word pairs', 'Completed')
                    currentQuestionIndex += 1
                    nextQuestion()
                }
            } else {
                const flashLeft = selectedLeft.button
                const flashRight = selectedRight.button
                const leftVal = selectedLeft.value
                const rightVal = selectedRight.value
                selectedLeft = null
                selectedRight = null
                loseLife()
                pushMistake('Match', leftVal + ' / ' + rightVal, leftVal + ' + ' + rightVal, 'Correct pair')
                clearSelectionStyles()
                flashLeft.classList.add('error-flash')
                flashRight.classList.add('error-flash')
                updateStatusBar()
                setTimeout(function () {
                    flashLeft.classList.remove('error-flash')
                    flashRight.classList.remove('error-flash')
                    if (lives <= 0) {
                        finish()
                    }
                }, 600)
            }
        }

        question.pairs.forEach(function (pair) {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'btn btn-outline-light learning-mode-option'
            btn.textContent = pair.left
            btn.onclick = function () {
                if (paused || ended || btn.disabled) {
                    return
                }
                speakText(pair.left)
                clearSelectionStyles()
                btn.classList.add('selected')
                selectedLeft = { wordID: pair.wordID, value: pair.left, button: btn }
                if (selectedRight) {
                    selectedRight.button.classList.add('selected')
                    tryMatch()
                }
            }
            leftColumn.appendChild(btn)
        })

        question.shuffledRight.forEach(function (pair) {
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'btn btn-outline-light learning-mode-option'
            btn.textContent = pair.right
            btn.onclick = function () {
                if (paused || ended || btn.disabled) {
                    return
                }
                speakText(pair.right)
                clearSelectionStyles()
                btn.classList.add('selected')
                selectedRight = { wordID: pair.wordID, value: pair.right, button: btn }
                if (selectedLeft) {
                    selectedLeft.button.classList.add('selected')
                    tryMatch()
                }
            }
            rightColumn.appendChild(btn)
        })
    }

    if (pauseBtn) {
        const label = pauseBtn.querySelector('.label-scroll')
        if (label) {
            label.textContent = 'Pause'
        } else {
            pauseBtn.textContent = 'Pause'
        }
        pauseBtn.onclick = function () {
            if (ended) {
                return
            }
            paused = !paused
            const pauseLabel = pauseBtn.querySelector('.label-scroll')
            if (pauseLabel) {
                pauseLabel.textContent = paused ? 'Resume' : 'Pause'
            } else {
                pauseBtn.textContent = paused ? 'Resume' : 'Pause'
            }
            const pauseLayer = document.querySelector('.learning-mode-pause-layer')
            if (pauseLayer) {
                pauseLayer.style.display = paused ? 'flex' : 'none'
            }
        }
    }
    if (restartBtn) {
        restartBtn.onclick = function () {
            config.onRestart()
        }
    }
    if (homeBtn) {
        homeBtn.onclick = function () {
            config.onHome()
        }
    }
    if (resultRestartBtn) {
        resultRestartBtn.onclick = function (event) {
            event.preventDefault()
            config.onRestart()
        }
    }
    if (resultHomeBtn) {
        resultHomeBtn.onclick = function (event) {
            event.preventDefault()
            config.onHome()
        }
    }

    function onKeyDown(event) {
        if (event.key === 'Escape') {
            event.preventDefault()
            if (pauseBtn && !ended) {
                pauseBtn.click()
            }
        }
    }
    document.addEventListener('keydown', onKeyDown)

    const timer = setInterval(function () {
        if (ended || paused) {
            return
        }
        elapsedSeconds += 1
        if (elapsedSeconds % 5 === 0) {
            config.onTimeTick(5)
        }
    }, 1000)

    nextQuestion()

    const observer = new MutationObserver(function () {
        if (ended) {
            clearInterval(timer)
            document.removeEventListener('keydown', onKeyDown)
            if (controlBar) {
                controlBar.classList.remove('learning-control-scroll')
            }
            observer.disconnect()
        }
    })
    observer.observe(root, { childList: true, subtree: true })
}
