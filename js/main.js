

window.onload = async () => {

    function getLayout (slots) {
        const rowCount = slots.filter(slot => slot.metricPosition === 1).length
        const columnCount = Math.max(...slots.map(slot => slot.metricPosition)) 
        return new GridLayout(rowCount, columnCount)
    }

    function resizeCard(card, dimensions){
        const {width, height} = dimensions

        card.main.style('position', 'relative')
            .style('width', width + 'px')
            .style('height', height + 'px')
            .style('padding', '50px')

        card.svg.attr('width', width)
            .attr('height', height)
            .style("background", "linear-gradient(135deg, #1f4068, #162447)")
    }

    function configureSvgDefs(svg){
        const defs = svg.append("defs");

        // Filter for Frosted Glass Backdrop Blur
        defs.append("filter")
            .attr("id", "glass-blur")
            .append("feGaussianBlur")
            .attr("stdDeviation", "8"); // Adjusts the "frostiness" level

        // Diagonal Linear Gradient for the Reflection Highlight
        const glassGrad = defs.append("linearGradient")
            .attr("id", "glass-reflection")
            .attr("x1", "0%").attr("y1", "0%")
            .attr("x2", "100%").attr("y2", "100%");

        glassGrad.append("stop")
            .attr("offset", "0%")
            .attr("stop-color", "#ffffff")
            .attr("stop-opacity", "0.25"); // Top-left bright reflection

        glassGrad.append("stop")
            .attr("offset", "40%")
            .attr("stop-color", "#ffffff")
            .attr("stop-opacity", "0.05");

        glassGrad.append("stop")
            .attr("offset", "100%")
            .attr("stop-color", "#ffffff")
            .attr("stop-opacity", "0.0"); // Fades out
    }

    const canvas = new MotifCanvas()
    const engine = new MotifEngine(canvas)
    
    const layout = getLayout(engine.canvasData)
    const card = new ArtCard(new Structure())
    resizeCard(card, {width: layout.gridWidth, height: layout.gridHeight})
    configureSvgDefs(card.svg)
    const dynamics = new GridDynamics(new GridSelections(layout), engine)
    const rendering = new MotifRendering(layout, dynamics)
    rendering.render(card.svg, engine.canvasData)
}

function loadMotifCanvas(){
    
}


class MotifEngine {

    #scale
    #pitches = []

    constructor(canvas){
        this.canvas = canvas
    }

    get notes(){

    }

    get scale(){
        if(this.#scale === undefined){
            const tonic = new Pitch ('A4')
            const mode = 'Major'
            this.#scale = new Scale(tonic, mode)
        }
        return this.#scale
    }

    getDiatonicDistance(pitch1, pitch2){
        const cBasedStep = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
        const absoluteDiatonicStep = (pitch) => {
            return cBasedStep[pitch.letter] + pitch.octave * 7
        }
        return absoluteDiatonicStep(pitch1) - absoluteDiatonicStep(pitch2)
    }


    getPitchDegree(pitch){
        const distance = this.getDiatonicDistance(pitch, this.scale.tonic)
        return distance < 0 ? distance % 8 + 8 : distance + 1
    }

    getNoteZone(note) {
        const pitchZone = this.#getPitchZone(note.pitch);
        const metricZone = this.#getMetricZone(note.metricPosition);
        
        if (pitchZone === 'exclusion') {
            return 'exclusion'
        }

        if (metricZone === 'exclusion') {
            return 'exclusion'
        }

        if (pitchZone === 'extension' || metricZone === 'extension') {
            return 'extension';
        }

        return 'inclusion';
    }

    #getPitchZone(pitch) {
        const index = this.#pitches.indexOf(pitch);
        if (index === -1) return 'exclusion';
        if (index === 0 || index === this.#pitches.length - 1) return 'extension';
        return 'inclusion';
    }

    #getMetricZone(position) {
        const index = this.subdivisions.indexOf(position);
        if (index === -1) return 'exclusion';
        if (index === 0) return 'anacrusis';
        if (index === this.subdivisions.length - 1) return 'extension';
        return 'inclusion';
    }


    get lowestPitch(){

    }
    
    get pitches(){

        if(this.#pitches.length === 0){
            const pitch = (signedDegree) => {
                const zeroBasedIndex = signedDegree > 0 ? signedDegree - 1 : signedDegree;
                const arrayIndex = ((zeroBasedIndex % 7) + 7) % 7;
                const octaveOffset = Math.floor(zeroBasedIndex / 7);
                const basePitch = this.scale.pitchesAscending[arrayIndex];
                const targetOctave = basePitch.octave + octaveOffset;
                return new Pitch(`${basePitch.name}${targetOctave}`);
            }

            for(let i = this.canvas.pitchSlotCount; i > 0; i--){
                this.#pitches.push(pitch(i))
            }

            this.#pitches.unshift(pitch(this.canvas.pitchSlotCount + 1))
            this.#pitches.push(pitch(-1))
        }

        return this.#pitches
    }

    get subdivisions(){
        const subdivisions = []
        for(let i = 0; i < this.canvas.metricSlotCount + 1; i++){
            subdivisions.push(i + 1)
        }
        return subdivisions
    }

    get canvasData(){
        const data = []
        this.pitches.forEach(pitch => {
            this.subdivisions.forEach(subdivision => {
                data.push(new Note(pitch, this, subdivision))
            })
        })
        return data
    }

    setPolytonicRange(polytonicCount = 7, degreesBelow = 0, degreesAbove = 7, ){
        
    }

}

class MotifCanvas {
    #card = {}
    #layout = {}
    #slots = []
    #motif = {}
    #scale = {}
    #pitchSlotCount
    #metricSlotCount


    constructor(){
        //this.#card = card
        //this.#layout = layout
    }

    

    get slots(){
        return this.#slots
    }

    get pitchSlotCount(){
        if(this.#pitchSlotCount === undefined){
            this.#pitchSlotCount = 7
        }
        return this.#pitchSlotCount
    }

    get metricSlotCount(){
        if(this.#metricSlotCount === undefined){
            this.#metricSlotCount = 8
        }
        return this.#metricSlotCount
    }
}

class Motif {

    #divisionScheme
    #pitchRange

    constructor(divisionScheme = new DivisionScheme()){
        this.#divisionScheme = divisionScheme
        this.notes = []
        this.setPitchRange()
    }

    setPitchRange(low = 1, high = 7){ 
        this.#pitchRange = {low: low, high: high}
    }

    get subdivisions(){
        return this.#divisionScheme.subdivisionCount
    }

    get pitchCount(){
        return this.#pitchRange.high - this.#pitchRange.low + 1
    }

    addNote(note){
        this.notes.push(note)
    }

}

class GridLayout {
    cellWidth = 30
    cellHeight = 30
    #gutterWidth = 4
    #maxWidth
    #maxHeight
    #cellsPerRow
    #cellsPerColumn
    
    constructor(rowCount, columnCount, maxDimensions = {maxWidth: 635, maxHeight: 889}){
        this.#cellsPerRow = columnCount
        this.#cellsPerColumn = rowCount
        this.#setMaxDimensions(maxDimensions)
    }

    #setMaxDimensions(dimensions){
        const {width, height} = dimensions
        this.#maxWidth = width
        this.#maxHeight = height
    }

    get cellOffset(){
        return this.#gutterWidth + this.cellWidth
    }

    get totalGutterWidth(){
        return (this.#cellsPerRow - 1) * this.#gutterWidth
    }

    get totalCellsWidth(){
        return this.#cellsPerRow * this.cellWidth
    }

    get totalGutterHeight(){
        return (this.#cellsPerColumn - 1) * this.#gutterWidth
    }

    get totalCellsHeight(){
        return this.#cellsPerColumn * this.cellHeight
    }

    get gridWidth(){
        return this.totalCellsWidth + this.totalGutterWidth + this.margin * 2
    }

    get gridHeight(){
        return this.totalCellsHeight + this.totalGutterHeight + this.margin * 2
    }

    get margin(){
        return Math.ceil(this.cellWidth / 2)
    }

    get cellCornerRadius(){
        return 2
    }

    cellIndex = (row, col) => {
        return (row * this.#cellsPerRow) + col
    }

    cellRow = (i) => {return Math.floor(i / this.#cellsPerRow)}
    
    cellCol = (i) => {return i % this.#cellsPerRow}

    adjacentCellIndices = (i) => {
        const indices = []

        const row = this.cellRow(i)
        const col = this.cellCol(i)

        const coordsToCheck = [
            [row - 1, col - 1],
            [row - 1, col],
            [row - 1, col + 1],
            [row, col - 1],
            [row, col + 1],
            [row + 1, col - 1],
            [row + 1, col],
            [row + 1, col + 1]
        ]

        coordsToCheck.forEach(coord => {
                const row = coord[0]
                const col = coord[1]

                const validCellReference = () => {
                    if(col < 0 || row < 0){
                        return false
                    }

                    if(col > this.#cellsPerRow - 1 || row > this.#cellsPerColumn - 1){
                        return false
                    }

                    return true

                }

                if(validCellReference()){
                    indices.push(this.cellIndex(row, col))
                }
                
            })

            return indices
        }
}

class GridSelections {
    constructor(layout){
        this.layout = layout
    }

    surroundingIndicies(cell){
        return this.layout.adjacentCellIndices(this.cellIndex(cell))
    }

    surroundingCells(cell){
        const surroundingIndicies = this.surroundingIndicies(cell)
        return this.allCells.filter((d, i) => {
            return surroundingIndicies.includes(i);
        });
    }

    cellIndex(cell){
        return this.allNodes.indexOf(cell)
    }

    cellsInColumn(metricPosition){
        return this.allCells.filter(d => d.metricPosition === metricPosition)
    }

    get allNodes(){
        return this.allCells.nodes()
    }

    get allCells(){
        return d3.selectAll('g.cell')
    }

    
}

class GridDynamics {
    constructor(selections, engine){
        this.selections = selections
        this.engine = engine
    }

    cellMouseover(hoveredCell){
        this.selections.surroundingCells(hoveredCell).classed('surrounding', true)
    }

    cellMouseout(){
        d3.selectAll('g.cell').classed('surrounding', false)
    }

    cellClick(clickedNode, d){

        const clickedCell = d3.select(clickedNode)

        const allCellsInColumn = () => {return this.selections.cellsInColumn(d.metricPosition)}
        const remainingCellsInColumn = (cell) => {
            return allCellsInColumn(d).filter(function(){
                return this !== clickedNode
            })
        }

        if(clickedCell.classed('is-active')){
            clickedCell.classed('is-active', false)
            const remainingInclusionCells = remainingCellsInColumn().filter(d => d.zone === 'inclusion')
            remainingInclusionCells.classed('extension', false)
        } else {
            clickedCell.classed('extension', d => d.zone === 'extension')
            clickedCell.classed('is-active', true)
            const remainingInclusionCells = remainingCellsInColumn().filter(d => d.zone === 'inclusion')
            remainingInclusionCells.classed('extension', true)
            remainingInclusionCells.classed('is-active', false)

        }
    }

}

class MotifRendering {
    constructor(layout, gridDynamics){
        this.layout = layout
        this.dynamics = gridDynamics
    }

    attachEventListeners(g, dynamics = this.dynamics){
        g.on('mouseover', (event, d) => {
            dynamics.cellMouseover(event.currentTarget)
        })
        .on('mouseout', (event, d) => {
            dynamics.cellMouseout()
        })
        .on('click', (event, d) => {
            dynamics.cellClick(event.currentTarget, d)

            //d.active = !d.active
            //GridDynamics.cellClick(event.currentTarget, d)
        })

        return g
    }

    render(svg, data){
        svg.selectAll('g.cell')
            .data(data)
            .join(
                enter => {
                    const g = this.enterGroups(enter)
                    this.enterRects(g)
                    this.enterText(g)
                    this.attachEventListeners(g)
                    //return g
                },
                update => {
                    //const g = this.updateGroups(update)

                    const activeColumn = (colToCheck) => {
                        const cellsInColumn = svg.selectAll('g.cell').filter(d => d.metricPosition === colToCheck)
                        console.log(cellsInColumn.filter(d => d.active))
                    }
                    
                    update.selectAll('text')
                        .attr('opacity', d => activeColumn(d.metricPosition) && !d.active ? 0 : 0.38)

                },
                exit => {}
            )
    }

    enterGroups(selection, grid = this.layout){

        const id = (d) => {
            return 'slot' + d.metricPosition + '.' + d.pitchDegree
        }

        const x = (i) => {return grid.margin + grid.cellCol(i) * grid.cellOffset}
        const y = (i) => {return grid.margin + grid.cellRow(i) * grid.cellOffset}
        const translateString = (x, y) => {return 'translate(' + x + ',' + y + ')'}

        return selection.append('g')
            .attr('class', 'cell')
            .classed('extension', d => d.zone === 'extension')
            .attr('transform', (d, i) => {
                return translateString(x(i), y(i));
        })
    }

    enterRects(g, grid = this.layout){
        g.append('rect')
            .attr('width', grid.cellWidth)
            .attr('height', grid.cellHeight)
            .attr("rx", grid.cellCornerRadius)
            .attr("filter", "url(#glass-blur)")
            .classed('baseLayer', true)
            
        // Layer 2: The Reflective Specular Face
        g.append("rect")
            .attr('width', grid.cellWidth)
            .attr('height', grid.cellHeight)
            .attr("rx", grid.cellCornerRadius)
            .style("fill", "url(#glass-reflection)")
            .classed('reflectiveFace', true)

        // Layer 3: The Crisp Glass Edge
        g.append("rect")
            .attr('width', grid.cellWidth)
            .attr('height', grid.cellHeight)
            .attr("rx", grid.cellCornerRadius)
            .classed("glass-edge", true)
  
    }

    enterText(g, grid = this.layout){
        g.append('text')
            .text(d => d.pitchDegree)
            .style('font-size', '13px')
            .attr('font-weight', '100')
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'middle')
            .attr('dx', grid.cellWidth / 2)
            .attr('dy', grid.cellHeight / 2)
    }

    updateGroups(selection, grid = this.layout){


        const x = (i) => {return grid.margin + grid.cellCol(i) * grid.cellOffset}
        const y = (d, i) => {
            const startingY = grid.margin + grid.cellRow(i) * grid.cellOffset
            const perceptionOffset = d.perceivedPitchDifference  
            return startingY - perceptionOffset
        }
        
        const translateString = (x, y) => {return 'translate(' + x + ',' + y + ')'}

        return selection.attr('transform', (d, i) => {
                return translateString(x(i), y(d, i));
            })

    }

    
}

    
class Note {
    active = false

    constructor(pitch, engine, metricPosition){
        this.pitch = pitch
        this.engine = engine
        this.metricPosition = metricPosition
    }

    get zone(){
        return this.engine.getNoteZone(this)
    }

    get pitchDegree(){
        return this.engine.getPitchDegree(this.pitch)
    }

    get perceivedPitchDifference(){
        return Math.ceil(this.pitch.mels) - this.pitch.herz
    }

}

class TimeSignature {
    constructor(beatsPerMeasure, beatUnit){
        this.beatsPerMeasure = beatsPerMeasure
        this.beatUnit = beatUnit
    }

    get meter(){
        if ([2, 3, 4].includes(this.beatsPerMeasure)) {
            return 'simple'
        } else if ([6, 9, 12].includes(this.beatsPerMeasure)) {
            return 'compound';
        } else {
            return "irregular";
        }
    }

    get effectiveBeatsPerMeasure (){
        return this.meter === 'compound'
            ? this.beatsPerMeasure / 3 
            : this.beatsPerMeasure
    }

}

class DivisionScheme {
    #measureCount
    #timeSignature
    #subdivisionLevel
    
    constructor(measureCount = 1, timeSignature = new TimeSignature(4, 4), subdivisionLevel = 1){
        this.#measureCount = measureCount
        this.#timeSignature = timeSignature
        this.#subdivisionLevel = subdivisionLevel 
    }

    get subdivisionsPerPulse(){
        return this.#subdivisionLevel * 2
    }

    get pulsesPerBeat(){
        return this.#timeSignature.meter === 'simple' ? 1 : 3
    }

    get pulsesPerMeasure(){
        return this.pulsesPerBeat * this.#timeSignature.effectiveBeatsPerMeasure
    }

    get pulseCount(){
        return this.#measureCount * this.pulsesPerMeasure
    }

    get subdivisionCount(){
        return this.pulseCount * this.subdivisionsPerPulse
    }

    get beatsPerMeasure(){
        return this.#timeSignature.beatsPerMeasure
    }

    calculateMetricPosition(positionDecimal){

        const pulseIndex = Math.floor(positionDecimal) - 1
        const decimalPart = positionDecimal - pulseIndex

        console.log(pulseIndex, decimalPart)
        
        const elapsedMeasures = Math.floor(pulseIndex / this.pulsesPerMeasure)
        const elapsedBeats = Math.floor(pulseIndex / this.pulsesPerBeat)
        const eplasedPulses = pulseIndex - 1


        const beatInMeasure = elapsedBeats % (this.pulsesPerMeasure / this.pulsesPerBeat)
        const pulseInBeat = pulseIndex % this.pulsesPerBeat


        const measure = () => {
            return elapsedMeasures + 1
        }

        const beat = () => {
            return elapsedBeats % (this.pulsesPerMeasure / this.pulsesPerBeat) + 1
        }

        const pulse = () => { 
            return eplasedPulses % this.pulsesPerBeat + 1
        }



        const subdivisionInPulse = () => {
            const fraction = decimalToFraction(pulseIndex)
            return fraction.denominator === 1 ? 1 : fraction.numerator
        }
        
        return {
            measure: measure(),
            beat: beat(),
            pulse: pulse(),
            subdivision: subdivisionInPulse()
        }
    }

}

function decimalToFraction(decimal) {
    // Handle whole numbers directly
    if (Number.isInteger(decimal)) {
        return { numerator: decimal, denominator: 1 };
    }

    // Determine the number of digits after the decimal point
    const decimalStr = decimal.toString();
    const decimalPlaces = decimalStr.split('.')[1].length;

    // Compute the initial numerator and denominator (base 10)
    const denominator = Math.pow(10, decimalPlaces);
    const numerator = Math.round(decimal * denominator);

    // Helper function to find the Greatest Common Divisor (Euclidean algorithm)
    const getGCD = (a, b) => {
        return b === 0 ? a : getGCD(b, a % b);
    };

    const gcd = Math.abs(getGCD(numerator, denominator));

    // Return the simplified numerator and denominator
    return {
        numerator: numerator / gcd,
        denominator: denominator / gcd
    };
}

class Pitch {
    constructor(spn){
        this.spn = spn
    }

    get letter(){
        return this.spn[0]
    }

    get octave(){
        return parseInt(this.#hasAccidental() ? this.spn[2] : this.spn[1])
    }

    get accidental(){
        return this.#hasAccidental() ? this.spn[1] : null
    }

    #hasAccidental(spn = this.spn){
        return spn[1] === '#' || spn[1] === 'b'
    }

    get degree(){
        return ScaleBuilder.chromaticDegreeFromName(this.name)
    }

    get name(){
        return this.#hasAccidental() ? this.letter + this.accidental : this.letter
    }

    get spnNumber(){
        return (this.octave + 1) * 12 + this.degree;
    }

    get midiNumber() {
        const raw = this.spnNumber;
        return raw < 128 ? raw : raw - Math.ceil((raw - 127) / 12) * 12;
    }

    get herz(){
        return 440 * Math.pow(2, (this.midiNumber - 69) / 12)
    }

    get mels(){
        return 2595 * Math.log10(1 + this.herz / 700)
    }
}

class Scale {

    #mode
    #pitches

    constructor(tonic = new Pitch('G4'), mode = 'Major'){
        this.#mode = mode.toLowerCase()
        this.#pitches = ScaleBuilder.buildPitches(tonic, this.#mode)
    }

    get type(){
        return this.#mode === 'major' ? 'diatonic' : 'chromatic'
    }

    get name(){
        return this.tonic.name + ' ' + this.#mode
    }

    get tonic(){
        return this.#pitches[0]
    }

    get pitchesAscending(){
        return this.#pitches
    }

    get pitchesDescending(){
        return this.#pitches.toReversed()
    }

    getPitchDegree(name){
        return this.#pitches.findIndex(pitch => pitch.name === name) + 1
    }

}

class ScaleBuilder {

    static #chromaticMap = [
        ['C', 0],
        ['C#', 1],['Db', 1],
        ['D', 2],
        ['D#', 3],['Eb', 3],
        ['E', 4],
        ['F', 5],
        ['F#', 6],['Gb', 6],
        ['G', 7],
        ['G#', 8],['Ab', 8],
        ['A', 9],
        ['A#', 10],['Bb', 10],
        ['B', 11]
    ].map(([name, degree]) => ({name, degree}))

    static accidentalPreferenceMap = {
        // Natural Keys
        'C':   { major: 'n', minor: 'f' }, // C Major (natural), C Minor (3 flats)
        'A':   { major: 's', minor: 'n' }, // A Major (3 sharps), A Minor (natural)
        
        // Sharp Keys
        'G':   { major: 's', minor: 'f' },
        'D':   { major: 's', minor: 'f' },
        'E':   { major: 's', minor: 'f' },
        'B':   { major: 's', minor: 'f' },
        'F#':  { major: 's', minor: 's' },
        'C#':  { major: 's', minor: 's' },
        
        // Flat Keys
        'F':   { major: 'f', minor: 'f' },
        'Bb':  { major: 'f', minor: 'f' },
        'Eb':  { major: 'f', minor: 'f' },
        'Ab':  { major: 'f', minor: 'f' },
        'Db':  { major: 'f', minor: 'f' },
        'Gb':  { major: 'f', minor: 'f' },
        'Cb':  { major: 'f', minor: 'f' },
        
        // Minor-only sharp keys (rarely used as Major root)
        'G#':  { major: 's', minor: 's' },
        'D#':  { major: 's', minor: 's' },
        'A#':  { major: 's', minor: 's' },
    };

    static #ionianSteps = [2, 2, 1, 2, 2, 2, 1]
    static #modeShifts = {major: 0, ionian: 0, minor: 5}


    static buildPitches(tonic, modeName){
        const stepPattern = this.buildStepPattern(modeName)
        const pitches = [tonic]
        const accidentalPreference = this.accidentalPreferenceMap[tonic.name][this.modeName]

        let degree = this.chromaticDegreeFromName(tonic.name)
        let currentOctave = tonic.octave
        

        for(let i = 0; i < stepPattern.length - 1; i++){
            const nextDegree = (degree + stepPattern[i]) % 12

            if(nextDegree < degree){
                currentOctave++;
            }

            degree = nextDegree
            const noteName = this.pitchFromDegree(degree, accidentalPreference)
            pitches.push(new Pitch(`${noteName}${currentOctave}`))
        }

        return pitches
    }

    static buildStepPattern(modeName){
        const shift = this.#modeShifts[modeName.toLowerCase()]
        return [
            ...this.#ionianSteps.slice(shift), ...this.#ionianSteps.slice(0, shift)
        ]
    }

    static chromaticDegreeFromName(name){
        return this.#chromaticMap.find(pitch => pitch.name === name).degree
    }

    static pitchFromDegree(degree, accidentalPreference){
        const enharmonicPitches = this.#chromaticMap.filter(pitch => pitch.degree === degree)
        return enharmonicPitches.length > 1 && 
            accidentalPreference === 'f' ? enharmonicPitches[1].name :
            enharmonicPitches[0].name
    }
}

 
class NoteFactory {

    static fromReferencePitch(semitonesFromReference = 30, referenceSpn = 'C4'){

        const octavesFromReference = () => {
            let octaveShift = Math.trunc(semitonesFromReference / 12) 

            if(semitonesFromReference < 0){
                octaveShift = octaveShift - 1
            }

            return octaveShift
        }

        const newPitchDegree = () => {
            if(semitonesFromReference < 0){
                return semitonesFromReference + 12
            } 

            return referenceDegree + semitonesFromReference
        }

        const referenceDegree = this.chromaticDegreeFromSpn(referenceSpn)
        const referenceOctave = this.octaveFromSpn(referenceSpn)
        const newOctave = referenceOctave + octavesFromReference()

        return this.spnFromChromaticDegree(newPitchDegree(), newOctave)
    }

    static getAccidental(noteString){

        const validAccidentals = ['#', 'b', '𝄪', 'flat', 'sharp']
        
        try{
            validAccidentals.some(accidental => noteString.includes(accidental))
            return validAccidentals.filter(accidental => noteString.includes(accidental))[0]
        } catch {
            return null
        }
    }
    
}




function getDenominatorFromDecimal(decimal, tolerance = 1e-9) {
    let numerator = decimal;
    let denominator = 1;

    // Multiply until the decimal becomes a whole number (or within tolerance)
    while (Math.abs(numerator - Math.round(numerator)) > tolerance) {
        numerator *= 10;
        denominator *= 10;
    }

    numerator = Math.round(numerator);

    // Find Greatest Common Divisor to simplify
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    const commonDivisor = gcd(Math.abs(numerator), denominator);

    return denominator / commonDivisor;
}

function shiftArray(arr, offset) {
  const len = arr.length;
  if (len === 0) return [...arr];
  // Calculate the effective right shift (handles negative offsets and large numbers)
  const shift = ((offset % len) + len) % len;
  return [...arr.slice(len - shift), ...arr.slice(0, len - shift)];
}

function musicNoteTests(){

    tests = [
        ['B','','9'], // above midi range
        ['B','#','5'] //converts to C5
    ]

    let note = undefined
    
    tests.forEach(test => {
        try {
            note = new MusicNote(...test) 
        }

        catch (error) {
            console.log(error.message)
            return    
        }

        console.log(note) // in midi range
    });

}

function timeSignatureTests(){
    const test1 = new TimeSignature(4, 4);   // 4/4
    console.log(test1.description);         // "simple quadruple"

    const test2 = new TimeSignature(6, 8);   // 6/8
    console.log(test2.description);         // "compound duple"

    const test3 = new TimeSignature(9, 8);   // 9/8
    console.log(test3.description);         // "compound triple"

    const test4 = new TimeSignature(5, 4);   // 5/4
    console.log(test4.description);         // "irregular 5-beat"
}


async function getSong(title){
    const model = new DataModel()
    const songs = await model.loadSongsData()
    const song = songs.find(song => song.title === title)
    await song.loadMotifsData()
    return Promise.resolve(song)
}

function renderSongOnCard(card, song){

    function renderPitchCounts(svg = card.svg, notes = song.notes){
        
        const pitchTally = (pkNum, i) => {
            return notes.slice(0, i).reduce((acc, current) => (current === pkNum ? acc + 1 : acc), 0)
        }

        const highestPitch = Math.max(...notes)

        svg.selectAll('rect.pitchCounter')
            .data(notes)
            .join('rect')
            .attr('class', 'pitchCounter')
            .attr('width', 10)
            .attr('height', 10)
            .attr('fill', Colours.main)
            .attr('x', (d, i) => pitchTally(d, i) * 11)
            .attr('y', d => (highestPitch - d) * 11)
    }

    renderPitchCounts()

}

class measure {
    #timeSignature = {}
    constructor(timeSignature = new TimeSignature(4, 4)){
        this.#timeSignature = timeSignature
    }

    get lengthInBeats(){
        return this.#timeSignature.beatsPerMeasure
    }
}

class ArtCard {
    #structure = null

    width = 0
    height = 0

    constructor(structure){
        this.#structure = structure
    }

    get svg(){
        return this.#structure.svg
    }

    get main(){
        return this.#structure.main
    }

    get aspectRatio(){
        return this.width / this.height
    }

    get artBoxDimensions(){
        return {
            width: 540,
            height: 340
        }
    }

    setDimensions(width, height){
        this.width = width
        this.height = height
    }
}


class Structure {
    #main = null
    #svg = null

    get main(){
        if(!this.#main){
            this.#main = d3.select('body').append('main')
        }
        return this.#main
    }

    get svg(){
        if(!this.#svg){
            this.#svg = this.main.append('svg')
        }
        return this.#svg
    }
}


class Colours {

    static #greens = [
        '#384D48'
    ]


    static green(darknessIndex) {
        return this.#greens[darknessIndex]
    }


    
    static get captionText(){
        return '#6E7271'
    }

    static get captionReverse(){
        return '#D8D4D5'
    }

    static get main(){
        return this.green(0)
    }

    static get mainReverse(){
        return '#F5F5F5'
    }

    static get backgroundRaised (){
        return '#E2E2E2'
    }
}
