const { createApp } = Vue;

createApp({
    components: {
        'header-component': Header,
        'copy-result-component': CopyResult
    },
    data() {
        return {
            task: {},
            list: [],
            cards: getCardData(),
            headerData: {
                'isbn': { 'label': 'ISBN', canShow: true },
                'author': { 'label': 'Автор', canShow: false },
                'title': { 'label': 'Название', canShow: false },
                'year': { 'label': 'Год', canShow: false },
                'translator': { 'label': 'Переводчик', canShow: false },
            },
            classifierData: {
                'genre': 'Жанры / поджанры:',
                'general': 'Общие хар-ки:',
                'place': 'Место действия:',
                'time': 'Время действия:',
                'plot': 'Сюжетные ходы:',
                'line': 'Линей ность:',
                'age': 'Возраст читателя:',
            },
            attempts: ['', '', '', '', '', ''],
            searchLine: '',
            attemptId: 0,
            canInput: true,
            stampText: '',
            stampClass: '',
            status: STATUS_PLAYING,
            played: getValueFromLocalStorage('played'),
            charts: {}
        };
    },
    computed: {
        isbn() {
            return this.task.weekNumber + '-' + this.task.fantlab_id;
        },
        taskId() {
            const urlParams = new URLSearchParams(window.location.search);
            return urlParams.get('taskId') || getDayOfYear();
        }
    },
    async mounted() {
        await update();

        if (!getValueFromLocalStorage('achieves')) {
            saveInLocalStorage('achieves', {
                'new': { 'count': MAX_ACHIEVE_COUNT, 'date': getToday() }
            });
        }

        try {
            this.task = await getTask(this.taskId);
        } catch (error) {
            console.error('Ошибка при загрузке данных:', error);
        }

        try {
            this.list = await getList(this.taskId);
        } catch (error) {
            console.error('Ошибка при загрузке данных:', error);
        }

        if (this.played.includes(parseInt(this.taskId))) {
            this.unblockAllCards();
            this.canInput = false;
            this.showAnswer();
            this.charts = await getStatById(this.taskId);
        } else {
            this.unblockAlreadyOpenCards();
        }

        if (!getLocalStorageItem(this.taskId)) {
            saveInLocalStorage('attempts', this.attempts, this.taskId);
        }
    },
    methods: {
        getInputText() {
            return this.attemptId ? 'Выбрать' : 'Пропустить';
        },
        addAttemptToList(message = '') {
            for (const [index, element] of this.attempts.entries()) {
                if (element === '') {
                    this.searchLine = this.searchLine || '[ПРОПУСК]';
                    this.attempts[index] = message || this.searchLine;
                    break;
                }
            }
        },
        addStamp(isWon, activeCardId = null) {
            this.stampText = isWon ? 'ДОБРО' : 'Отказать';
            this.stampClass = isWon ? 'won' : 'failed';
            if (activeCardId === null) {
                activeCardId = this.getCardIndex('zIndex', 10);
            }
            this.cards[activeCardId].showStamp = true;
        },
        getCardMarginLeft(index) {
            return `${21 * index}px`;
        },
        isQuote(code) {
            return !['classifier', 'similars_films'].includes(code);
        },
        swipeCard(index, event) {
            let newIndex = index;
            const rect = event.currentTarget.getBoundingClientRect();
            const lastIndex = this.cards.length - 1;

            if (event.clientX - rect.left < 145) {
                if (index === 0) return false;
                while (newIndex > 0) {
                    newIndex--;
                    if (!this.cards[newIndex].blocked) break;
                }
            } else {
                if (index === lastIndex) return false;
                while (newIndex < lastIndex) {
                    newIndex++;
                    if (!this.cards[newIndex].blocked) break;
                }
            }

            return newIndex;
        },
        selectCard(index, event) {
            if (this.cards[index].zIndex === 10) {
                index = this.swipeCard(index, event);
                if (index === false) return;
            }

            const currentCard = this.cards[index];

            if (currentCard.alternative) {
                currentCard.blocked = false;
                this.setAlternativeCards(false);
                const secondCardCode = currentCard.code === 'line_last' ? 'line_first' : 'line_last';
                const secondCardIndex = this.getCardIndex('code', secondCardCode);
                if (this.cards[secondCardIndex]) {
                    const quote6Index = this.getCardIndex('code', 'quote_6');
                    this.cards[quote6Index].sup += ` ${this.cards[secondCardIndex].title}`;
                }
            }

            if (currentCard.blocked) return false;

            currentCard.zIndex = 10;
            let zIndex = 9;
            for (let cardIndex = index + 1; cardIndex < this.cards.length; cardIndex++) {
                this.cards[cardIndex].zIndex = zIndex;
                zIndex--;
            }

            zIndex = 9;
            for (let cardIndex = index - 1; cardIndex >= 0; cardIndex--) {
                this.cards[cardIndex].zIndex = zIndex;
                zIndex--;
            }
        },
        showSearchOption(data) {
            const label = this.getSearchOptionLabel(data);
            return this.searchLine !== '' && label.toLowerCase().includes(this.searchLine.toLowerCase());
        },
        getSearchOptionLabel(data) {
            return data.author + ' - ' + data.title;
        },
        fillSearchInput(data) {
            this.searchLine = this.getSearchOptionLabel(data);
            this.attemptId = data.id;
        },
        checkBook() {
            if (this.attemptId == this.task.fantlab_id) {
                this.unblockAllCards();
                this.addAttemptToList('won');
                this.addStamp(true);
                this.status = STATUS_WON;
                this.finishGame(true);
            } else {
                this.addAttemptToList();
                if (this.attempts[5] !== '') {
                    this.finishGame(false);
                }

                let nextCardIndex = 0;
                for (const [index, card] of this.cards.entries()) {
                    if (card.blocked) {
                        card.blocked = false;
                        nextCardIndex = index;
                        break;
                    }
                }

                this.selectCard(nextCardIndex);
                this.searchLine = '';
                this.attemptId = '';
            }

            saveInLocalStorage('attempts', this.attempts, this.task.weekNumber);
        },
        async finishGame(isWon) {
            this.showAnswer();
            this.canInput = false;
            this.addIdToPlayed();

            let step = 0;
            if (isWon) {
                for (const attempt of this.attempts) {
                    if (attempt !== '') step++;
                }
            }

            this.charts = await updateStat(this.taskId, isWon, step);
        },
        setAlternativeCards(isAlternative) {
            ['line_first', 'line_last'].forEach(code => {
                const cardIndex = this.getCardIndex('code', code);
                this.cards[cardIndex].alternative = isAlternative;
            });
        },
        getCardIndex(key, value) {
            return this.cards.findIndex(card => card[key] === value);
        },
        unblockAllCards() {
            for (const card of this.cards) {
                card.blocked = false;
            }
        },
        unblockLastCards() {
            const lastCardIndex = this.getCardIndex('blocked', true);
            if (lastCardIndex > 0) {
                this.cards[lastCardIndex].blocked = false;
            }
        },
        unblockAlreadyOpenCards() {
            const savedAttempts = getValueFromLocalStorage('attempts', this.task.weekNumber);
            if (savedAttempts) {
                this.attempts = savedAttempts;

                for (const [index, attempt] of this.attempts.entries()) {
                    if (attempt !== '') {
                        this.cards[index + 1].blocked = false;
                        this.selectCard(index + 1);
                    }
                }
            }
        },
        showAnswer() {
            this.headerData.author.canShow = true;
            this.headerData.title.canShow = true;
            this.showAdditionalHeaderInfo();
        },
        showAdditionalHeaderInfo() {
            this.headerData.year.canShow = true;
            this.headerData.translator.canShow = true;
        },
        addIdToPlayed() {
            if (!this.played) {
                this.played = [];
            }

            this.played.push(parseInt(this.task.weekNumber));
            saveInLocalStorage('played', this.played);
        }
    },
    watch: {
        'cards.1.blocked'() {
            this.showAdditionalHeaderInfo();
        },
        'cards.2.blocked'() {
            const cardIndex = this.getCardIndex('code', this.cards[2].additional_card);
            this.cards[cardIndex].blocked = false;
        },
        'cards.3.blocked'() {
            const cardIndex = this.getCardIndex('code', this.cards[3].additional_card);
            this.cards[cardIndex].blocked = false;
        },
        'cards.4.blocked'() {
            this.setAlternativeCards(true);
        },
        'cards.5.blocked'() {
            this.unblockLastCards();
        },
        status(newValue) {
            if (newValue === STATUS_WON) {
                const achieves = getValueFromLocalStorage('achieves');
                const genreCode = this.task.classificatory.genre_code;

                if (achieves[genreCode]) {
                    achieves[genreCode].count++;
                    if (achieves[genreCode].count > MAX_ACHIEVE_COUNT) {
                        achieves[genreCode].date = getToday();
                    }
                } else {
                    achieves[genreCode] = {
                        'count': 1,
                        'date': getToday()
                    };
                }

                saveInLocalStorage('achieves', achieves);
            }
        }
    }
}).mount('#app');
