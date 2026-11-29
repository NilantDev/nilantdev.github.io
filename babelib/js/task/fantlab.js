async function getFantlabData(workId, endpoint, signal) {
    const response = await fetch('https://api.fantlab.ru/work/' + workId + '/' + endpoint, { signal });

    if (!response.ok) {
        throw new Error('FantLab request failed');
    }

    return response.json();
}

async function getFantlabWork(workId, signal) {
    const data = await getFantlabData(workId, 'extended', signal);

    if (!data || typeof data !== 'object' || Array.isArray(data) || !data.work_name) {
        throw new Error('Invalid FantLab work data');
    }

    return data;
}

async function getFantlabSimilars(workId, signal) {
    const data = await getFantlabData(workId, 'similars', signal);

    if (!Array.isArray(data)) {
        throw new Error('Invalid FantLab similar works data');
    }

    return data;
}

function getFantlabCovers(work) {
    const covers = [];
    const seen = new Set();
    const addCover = image => {
        if (typeof image !== 'string' || !image) {
            return;
        }
        try {
            const url = new URL(image, 'https://fantlab.ru/');
            const key = url.origin + url.pathname;
            if ((url.protocol === 'https:' || url.protocol === 'http:') && !seen.has(key)) {
                seen.add(key);
                covers.push(url.href);
            }
        } catch (error) {
            return;
        }
    };

    addCover(work.image);
    const blocks = work.editions_blocks;
    if (blocks && typeof blocks === 'object') {
        Object.values(blocks).forEach(block => {
            if (block && Array.isArray(block.list)) {
                block.list.forEach(edition => {
                    if (edition && Number(edition.pic_num) > 0 && /^\d+$/.test(String(edition.edition_id))) {
                        addCover('https://fantlab.ru/images/editions/big/' + edition.edition_id);
                    }
                });
            }
        });
    }
    return covers;
}

function maskFantlabTitle(title) {
    return title.replace(/\p{L}\p{M}*/gu, letter => {
        return letter === letter.toUpperCase() && letter !== letter.toLowerCase() ? 'X' : 'x';
    });
}

function getFantlabTitlePattern(title) {
    const trimmed = title.trim();
    if (!trimmed) {
        return null;
    }

    const characters = Array.from(trimmed);
    const start = /[\p{L}\p{N}]/u.test(characters[0]) ? '(?<![\\p{L}\\p{N}])' : '';
    const end = /[\p{L}\p{N}]/u.test(characters[characters.length - 1]) ? '(?![\\p{L}\\p{N}])' : '';
    const pattern = trimmed.split(/\s+/u)
        .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('\\s+');

    return new RegExp(start + pattern + end, 'giu');
}

function createFantlabRecord(work, workId, cover, author, films, similars) {
    const classifications = {
        genre: '',
        genre_code: '',
        general: '',
        place: '',
        time: '',
        plot: '',
        line: '',
        age: ''
    };
    const classificationKeys = {
        'Жанры/поджанры': 'genre',
        'Общие характеристики': 'general',
        'Место действия': 'place',
        'Время действия': 'time',
        'Сюжетные ходы': 'plot',
        'Линейность сюжета': 'line',
        'Возраст читателя': 'age'
    };
    const groups = work.classificatory?.genre_group;

    if (Array.isArray(groups)) {
        groups.forEach(group => {
            const key = group && classificationKeys[group.label];
            if (key && Array.isArray(group.genre)) {
                classifications[key] = group.genre.filter(genre => genre && genre.label)
                    .map(genre => genre.label).join('|');
            }
        });
    }

    return {
        id: '',
        fantlab_id: String(work.work_id ?? workId),
        cover: cover,
        author: author,
        title: work.work_name,
        year: String(work.work_year ?? ''),
        translator: '',
        quote_1: '',
        quote_2: '',
        quote_3: '',
        quote_4: '',
        quote_5: '',
        quote_6: '',
        line_first: '',
        line_last: '',
        classificatory: classifications,
        similars: similars.map(similar => similar.title),
        films: films.map(film => {
            const details = [film.year, film.country, film.director ? 'реж: ' + film.director : '']
                .filter(Boolean).join(', ');
            return '«' + (film.rusname || film.name) + '»' + (details ? ' ' + details : '');
        })
    };
}