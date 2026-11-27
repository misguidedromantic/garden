class DataModel {
    async loadSongsData(){
        const data = await d3.csv('./data/songs.csv')
        return Promise.resolve(data.map(d => new Song (d)))
    }
}


class Song {
    #motifs = []

    constructor(d){
        this.id = d.short_title
        this.title = d.title
        this.releaseId = d.release_id
        this.selected = false
    }

    get notes(){
        return this.#motifs.flatMap(motif => motif.melody_pitches.split(' '))
    }

    async loadMotifsData(){
        this.#motifs = await d3.csv('./data/motifs.csv')
    }
}


class Section {

    constructor(phrases){
        this.phrases = []
    }
}

class Phrase {

    motifs = []

    get pitchCounts(){
        
    }

    get pitches (){
        
    }

    get notes(){
        return this.motifs.flatMap(motif => motif.notes)
    }

    get uniquePitches(){
        
        return [...new Set(this.notes.map(note => note.pitch))];

    }

    get anchor(){
        return this.notes.find(d => d.constructor.name === 'Anchor')
    }

}




class MetricPosition {
    constructor(beat, subdivision, tick){

    }
}