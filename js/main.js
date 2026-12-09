

window.onload = async () => {
    MotifEngine.setup()
    MotifEngine.loadCanvas()
}

class MotifEngine {
    static #model
    static #canvas

    static setup(){
        this.#model = new MotifModel(new DivisionScheme(), new PitchDomain())
        this.#canvas = new MotifCanvas(new ArtCard(new Structure()))
    }

    static loadCanvas(){
        this.#model.createSlots()
        const slots = this.#model.slots()
        this.#canvas.setup(slots)
        this.#canvas.render(slots)
    }

    static updateCanvas(direction){
        this.#model.extendPitchDomain(direction)
        const slots = this.#model.slots()
        this.#canvas.update(slots)
        this.#canvas.render(slots)
    }
}

class MotifModel {
    #divisionScheme
    #pitchDomain
    #slots = []

    constructor(divisionScheme, pitchDomain){
        this.#divisionScheme = divisionScheme
        this.#pitchDomain = pitchDomain
    }

    update(){
        console.log(this.#slots)
    }

    createSlots(){
        this.#pitchDomain.setScale()
        this.#pitchDomain.setRange()
    }

    extendPitchDomain(direction){
        if(direction === 'up'){this.#pitchDomain.addPitchToRangeTop()}
        if(direction === 'down'){this.#pitchDomain.addPitchToRangeBottom()}
    }

    slots(){
        this.#slots = []

        const pitches = this.#pitchDomain.pitches
        const subdivisions = this.#divisionScheme.subdivisions

        pitches.forEach(pitch => {
            subdivisions.forEach(subdivision => {
                this.#slots.push(new Note(pitch, this, subdivision))
            })
        })

        return this.#slots
    }

    getNoteZone(note) {
        const pitchZone = this.#pitchDomain.zone(note.pitch);
        const metricZone = this.#divisionScheme.zone(note.metricPosition);
        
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

    getPitchDegree(pitch){
        return this.#pitchDomain.degree(pitch)
    }

}

class PitchDomain {

    #pitches
    #builder

    constructor(){
        this.#builder = new ScaleBuilder()
    }

    setScale(scaleName = 'C major'){
        const accidental = (char) => {
            return char === '#' || char === 'b' ? char : ''
        }

        const tonic = () => {
            const letter = scaleName[0]
            return new Pitch(letter + accidental(scaleName[1]) + 4)
        }
         
        const mode = () => {
            const modeNameIndex = accidental(scaleName[1]) === '' ? 2 : 3
            const modeNameRaw = scaleName.substring(modeNameIndex)
            return modeNameRaw.charAt(0).toUpperCase() + modeNameRaw.slice(1)
        }

        this.scale = new Scale(tonic(), mode())
    }

    setRange(lowerDegree = -1, upperDegree = 7){
        const inclusion = this.inclusionRange(lowerDegree, upperDegree)
        this.#pitches = this.expandedRange(inclusion, -1, 1)
    }

    inclusionRange(lowerDegree, upperDegree){
        
        const lowerOffset = lowerDegree < 0 ? lowerDegree : lowerDegree - 1

        const upperOffset = () => {
            if(this.scale.type === 'diatonic'){return upperDegree - 7}
            return upperDegree - 12
        }

        const basePitches = () => {
            return this.scale.type === 'diatonic' ? this.scale.pitchesDescending : null
        }

        const adjustedRange = (range, lowerOffset, upperOffset) => {
            const expanded = this.expandedRange(range, lowerOffset, upperOffset)
            return this.trimmedRange(expanded, lowerOffset, upperOffset)
        }

        return adjustedRange(basePitches(), lowerOffset, upperOffset())

    }

    trimmedRange(expanded, lowerOffset, upperOffset){

        const trimBottom = () => {return lowerOffset > 0 ? lowerOffset : -expanded.length}
        const trimTop = () => {return upperOffset < 0 ? Math.abs(upperOffset) : 0}

        const trim = () => {
            const trimmedLower = expanded.slice(0, -trimBottom())
            return trimmedLower.slice(trimTop())
        }

        return trim(expanded, trimBottom(), trimTop())
    }


    expandedRange(range, lowerOffset, upperOffset){
        
        const expansionArray = (length, refPitch, direction) => {
                
            const pitchReturner = (direction) => {
                const methodName = "nextPitch" + direction
                return this.#builder[methodName].bind(this.#builder)
            }

            const arr = []
            const returner = pitchReturner(direction)
            for(let i = 0; i < length; i++){
                const nextPitch = returner(refPitch, this.scale)
                direction === 'Down' ? arr.push(nextPitch) : arr.unshift(nextPitch)
                refPitch = nextPitch
            }
            return arr
        }

        const lowerExpansion = () => {
            if(lowerOffset < 0){
                return expansionArray(Math.abs(lowerOffset), range[range.length - 1], 'Down')
            }
            return []
        }

        const upperExpansion = () => {
            if(upperOffset > 0){
                return expansionArray(upperOffset, range[0], 'Up')
            }
            return []
        }
            
        return [...upperExpansion(), ...range, ...lowerExpansion()]

    }

    zone(pitch){
        const index = this.#pitches.indexOf(pitch);
        if (index === -1) return 'exclusion';
        if (index === 0 || index === this.#pitches.length - 1) return 'extension';
        return 'inclusion';
    }

    get highestPitchDegree(){
        return this.diatonicDistance(this.#pitches[0], this.scale.tonic)
    }

    get lowestPitchDegree(){
        return this.diatonicDistance(this.#pitches[this.#pitches.length - 1], this.scale.tonic)
    }

    get availableRange(){
        try{return this.#pitches.filter(d => d.zone === 'inclusion')}
        catch{return null}
    }

    get range(){
        
        return {
            low: this.#pitches[this.#pitches.length - 1],
            high: this.#pitches[0]
        }
    }

    get pitches(){
         if(this.#pitches === undefined){
            this.#pitches = this.scale.pitchesDescending
         }

        return this.#pitches
    }



    

    addPitchToRangeTop(){
        const highestPitch = this.#pitches[0]
        this.#pitches.unshift(this.#builder.nextPitchUp(highestPitch, this.scale))
    }

    addPitchToRangeBottom(){
        const lowestPitch = this.#pitches[this.#pitches.length - 1]
        this.#pitches.push(this.#builder.nextPitchDown(lowestPitch, this.scale))
    }

    diatonicDistance(pitch1, pitch2){
        const cBasedStep = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
        const absoluteDiatonicStep = (pitch) => {
            return cBasedStep[pitch.letter] + pitch.octave * 7
        }
        return absoluteDiatonicStep(pitch1) - absoluteDiatonicStep(pitch2)
    }

    degree(pitch){
        const distance = this.diatonicDistance(pitch, this.scale.tonic)
        return distance < 0 ? distance % 8 + 8 : distance + 1
    }

}

class Range {

    #lowestPitch
    #highestPitch

    constructor(lowestPitch, highestPitch){
        this.#lowestPitch = lowestPitch
        this.#highestPitch = highestPitch
    }


}



class MotifCanvas {
    #card
    #rendering 
    
    constructor(card){
        this.#card = card
    }

    setup(slots){
        const dimensions = (layout) => {
            return {width: layout.gridWidth, height: layout.gridHeight}
        }
        const layout = this.layout(slots)
        this.#resizeCard(dimensions(layout))
        this.#configureSvgDefs()
        this.#initialiseRenderer(layout)
    }

    update(slots){
        const dimensions = (layout) => {
            return {width: layout.gridWidth, height: layout.gridHeight}
        }
        const layout = this.layout(slots)
        this.#resizeCard(dimensions(layout))
    }

    #initialiseRenderer(layout){
        const dynamics = this.getDynamics(layout)
        this.#rendering = new MotifRendering(layout, dynamics)
    }

    getDynamics(layout){
        const selections = new GridSelections(layout)
        return new GridDynamics(selections)
    }

    render(slots){
        this.#rendering.render(this.#card.svg, slots)
    }

    layout(slots){
        const rowCount = slots.filter(slot => slot.metricPosition === 1).length
        const columnCount = Math.max(...slots.map(slot => slot.metricPosition))
        return new GridLayout(rowCount, columnCount)
    }

    #resizeCard(dimensions){
        const {width, height} = dimensions

        this.#card.main.style('position', 'relative')
            .style('width', width + 'px')
            .style('height', height + 'px')
            .style('padding', '50px')

        this.#card.svg.attr('width', width)
            .attr('height', height)
            .style("background", "linear-gradient(135deg, #1f4068, #162447)")
    }

    #configureSvgDefs(){
        const defs = this.#card.svg.append("defs");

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

    get bottomRow(){
        return this.#cellsPerColumn
    }

    cellIndex (row, col){
        return (row * this.#cellsPerRow) + col
    }

    cellRow (i){
        return Math.floor(i / this.#cellsPerRow)
    }
    
    cellCol (i) {return i % this.#cellsPerRow}

    adjacentCellIndices (i){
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

    cellsInRow(spn){
        return this.allCells.filter(d => d.pitch.spn === spn)
    }

    isTopRow(cell){
        return this.layout.cellRow(this.cellIndex(cell)) === 0
    }

    isBottomRow(cell){
        return this.layout.cellRow(this.cellIndex(cell)) === (this.layout.bottomRow - 1)
    }

    isLastColumn(cell){
        const thisColNum = this.layout.cellCol(this.cellIndex(cell)) + 1
        const lastColNum = d3.max(this.allCells.data(), d => d.metricPosition)
        return thisColNum === lastColNum
    }



    

    get allNodes(){
        return this.allCells.nodes()
    }

    get allCells(){
        return d3.selectAll('g.cell')
    }

    
}

class GridDynamics {
    constructor(selections){
        this.selections = selections
    }

    cellMouseover(hoveredNode, d){

        console.log(this.selections.isLastColumn(hoveredNode))

        const pulseSelection = () => {

            const isExtensionRow = this.selections.isTopRow(hoveredNode) || this.selections.isBottomRow(hoveredNode)
            const isExtensionCol = this.selections.isLastColumn(hoveredNode)

            const pulseRow = () => {
                const rowInclusive = this.selections.cellsInRow(d.pitch.spn)
                const rowExclusive = this.excludeFromSelection(hoveredNode, rowInclusive)
                rowExclusive.classed('surrounding', true)
                return rowInclusive
            }

            const pulseCol = () => {
                const columnInclusive = this.selections.cellsInColumn(d.metricPosition)
                const columnExclusive = this.excludeFromSelection(hoveredNode, columnInclusive)
                columnExclusive.classed('surrounding', true)
                return columnInclusive
            }

            if(isExtensionCol && isExtensionRow){
                return d3.selectAll([...pulseCol(), ...pulseRow()])
            } else if (isExtensionCol){
                return pulseCol()
            } else if (isExtensionRow){
                return pulseRow()
            }

            return []
        }


        function pulse(selection){
            selection.transition()
                .duration(380)
                .style("opacity", 0.2) // Fade out
                .transition()
                .duration(380)
                .style("opacity", 1)   // Fade in
                .on("end", function() {
                    pulse(d3.select(this)); // Repeat infinitely
            });
        }


        if(d.zone === 'extension'){
            console.log(pulseSelection())
            pulse(pulseSelection())
        } else {
            this.selections.surroundingCells(hoveredNode).classed('surrounding', true)
        }
    }

    excludeFromSelection(targetNode, cells){
        return cells.filter(function(){
            return this !== targetNode
        })
    }

    cellMouseout(){
        d3.selectAll('g.cell')
            .classed('surrounding', false)
            .interrupt()
    }


    toggleColumnLock(cell, d, isLocked){
        const columnInclusive = this.selections.cellsInColumn(d.metricPosition)
        const columnExclusive = this.excludeFromSelection(cell.node(), columnInclusive)
        columnExclusive.filter(d => d.zone === 'inclusion')
            .classed('extension', !isLocked)
            .classed('is-active', false)
    }


    otherCellsInColumn(cellNode, d){
        const allCellsInColumn = this.selections.cellsInColumn(d.metricPosition)
        
        return allCellsInColumn.filter(function(){
            return this !== cellNode
        })
    }

    deactivateCell(cell){
        cell.classed('is-active', false)
        this.toggleColumnLock(cell, d, true)
    }

    activateCell(cell){
        console.log(cell.attr('class'))

        cell.classed('is-active', true)
            .classed('extension', d => d.zone === 'extension')
        
        this.toggleColumnLock(cell, d, false)
    }

    cellClick(clickedNode, d){


        const direction = () => {
            return this.selections.isTopRow(clickedNode) ? 'up' : 'down'
        }

        const clickedCell = d3.select(clickedNode)


        if(clickedCell.classed('is-active')){
            this.deactivateCell(clickedCell)
        } else if (d.zone === 'extension'){
            MotifEngine.updateCanvas(direction())
        } else {
            this.activateCell(clickedCell)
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
            dynamics.cellMouseover(event.currentTarget, d)
        })
        .on('mouseout', (event, d) => {
            dynamics.cellMouseout()
        })
        .on('click', (event, d) => {
            dynamics.cellClick(event.currentTarget, d)
        })

        return g
    }

    render(svg, data){
        svg.selectAll('g.cell')
            .data(data,d => d.id)
            .join(
                enter => {
                    const g = this.enterGroups(enter)
                    this.enterRects(g)
                    this.enterText(g)
                    this.attachEventListeners(g)
                    return g
                },
                update => {
                    const g = this.updateGroups(update)

/*                     const activeColumn = (colToCheck) => {
                        const cellsInColumn = svg.selectAll('g.cell').filter(d => d.metricPosition === colToCheck)
                    }
                    
                    update.selectAll('text')
                        .attr('opacity', d => activeColumn(d.metricPosition) && !d.active ? 0 : 0.38) */
                    
                    return g

                },
                exit => {}
            )
    }

    enterGroups(selection, grid = this.layout){
        const x = (i) => {return grid.margin + grid.cellCol(i) * grid.cellOffset}
        const y = (i) => {return grid.margin + grid.cellRow(i) * grid.cellOffset}
        const translateString = (x, y) => {return 'translate(' + x + ',' + y + ')'}

        return selection.append('g')
            .attr('id', d => d.id)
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
        const y = (i) => {return grid.margin + grid.cellRow(i) * grid.cellOffset}
        const translateString = (x, y) => {return 'translate(' + x + ',' + y + ')'}

        return selection.attr('transform', (d, i) => {
            if(d.pitch.spn === 'B3'){console.log(grid.cellRow(i))}
            if(d.pitch.spn === 'C4'){console.log(grid.cellRow(i))}
            return translateString(x(i), y(i))
        }).classed('extension', d => d.zone === 'extension')

    }

    
}

    
class Note {
    active = false

    constructor(pitch, model, metricPosition){
        this.pitch = pitch
        this.model = model
        this.metricPosition = metricPosition
    }

    get id(){
        return this.pitch.spn + 'mp' + this.metricPosition
    }

    get zone(){
        return this.model.getNoteZone(this)
    }

    get pitchDegree(){
        return this.model.getPitchDegree(this.pitch)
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
    #subdivisions = []
    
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

    get subdivisions(){

        if(this.#subdivisions.length === 0){
            for(let i = 0; i < this.subdivisionCount + 1; i++){
                this.#subdivisions.push(i + 1)
            }
        }

        return this.#subdivisions
    }

    zone(position) {
        const index = this.#subdivisions.indexOf(position);
        if (index === -1) return 'exclusion';
        if (index === 0) return 'anacrusis';
        if (index === this.#subdivisions.length - 1) return 'extension';
        return 'inclusion';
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
    #builder

    constructor(spn){
        this.spn = spn
        this.#builder = new ScaleBuilder()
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

    get chromaticDegree(){
        return this.#builder.chromaticDegree(this.name)
    }

    get diatonicDegree(){
        
    }

    get name(){
        return this.#hasAccidental() ? this.letter + this.accidental : this.letter
    }

    get spnNumber(){
        return (this.octave + 1) * 12 + this.chromaticDegree;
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

    mode
    #pitches
    #builder

    constructor(tonic = new Pitch('C4'), mode = 'Major'){
        this.mode = mode.toLowerCase()
        this.#builder = new ScaleBuilder(tonic, this.mode)
        this.#pitches = this.#builder.buildPitches(tonic, this.mode)
    }

    get type(){
        return this.mode === 'major' ? 'diatonic' : 'chromatic'
    }

    get name(){
        return this.tonic.name + ' ' + this.mode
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


    #chromaticMap = [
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

    accidentalPreferenceMap = {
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

    #letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    #naturalDegrees = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    #ionianSteps = [2, 2, 1, 2, 2, 2, 1]
    #modeShifts = {major: 0, ionian: 0, minor: 5}

    spnFromMidi(midiNumber){
        if (midiNumber < 0 || midiNumber > 127 || !Number.isInteger(midiNumber)) {
            throw new RangeError("MIDI number must be an integer between 0 and 127.");
        }


    }

    buildPitches(tonic, modeName){
        const stepPattern = this.buildStepPattern(modeName)
        const pitches = [tonic]
        //const accidentalPreference = this.accidentalPreferenceMap[tonic.name][this.modeName]

        let degree = this.chromaticDegree(tonic)
        let currentOctave = tonic.octave
        let letterIndex = this.#letters.indexOf(tonic.name.toUpperCase())

        for(let i = 0; i < stepPattern.length - 1; i++){
            const nextDegree = this.nextDegree(degree, stepPattern[i])
            letterIndex++;

/*             if(nextDegree < degree){
                currentOctave++;
            } */

            if (letterIndex % 7 === 0) {
                currentOctave++;
            }

            degree = nextDegree
            //const noteName = this.pitchFromDegree(degree, accidentalPreference)
            const noteName = this.spellPitch(degree, letterIndex)
            pitches.push(new Pitch(`${noteName}${currentOctave}`))
        }

        return pitches
    }

    accidentalPreference(tonicName, modeName){
        return this.accidentalPreferenceMap[tonicName][modeName]
    }

    nextDegree(currentDegree, stepsToNext){
        return (currentDegree + stepsToNext) % 12
    }

    nextPitchUp(pitch, scale){
        return this.#stepPitch(pitch, scale, 1)
    }

    nextPitchDown(pitch, scale){
        return this.#stepPitch(pitch, scale, -1)
    }

    #stepPitch(pitch, scale, direction){
        const tonicDegree = this.chromaticDegree(scale.tonic);
        const pitchDegree = this.chromaticDegree(pitch);
        const relativeDegree = (pitchDegree - tonicDegree + 12) % 12;

        const stepPattern = this.buildStepPattern(scale.mode)
        const tonicLetterIndex = this.#letters.indexOf(scale.tonic.name.toUpperCase());

        let semitonesFromTonic = 0;

        for (let i = 0; i < stepPattern.length; i++) {
            if (semitonesFromTonic === relativeDegree) {
                // Going up uses stepPattern[i]; going down uses the step leading into index i
                const stepIndex = direction === 1 ? i : (i - 1 + 7) % 7;
                const semitoneDelta = stepPattern[stepIndex] * direction;

                const targetDegree = (pitchDegree + semitoneDelta + 12) % 12;
                const currentLetterIndex = (tonicLetterIndex + i) % 7;
                const targetLetterIndex = (currentLetterIndex + direction + 7) % 7;

                const nextName = this.spellPitch(targetDegree, targetLetterIndex);
                const nextOctave = pitch.octave + this.#octaveShift(currentLetterIndex, direction);

                return new Pitch(nextName + nextOctave);
            }
            semitonesFromTonic += stepPattern[i];
        }

        return null; // Input pitch is not in the scale
    }


    #octaveShift(currentLetterIndex, direction) {
        // Stepping up from B (6) to C (0) adds 1 octave
        if (direction === 1 && currentLetterIndex === 6) return 1;
        // Stepping down from C (0) to B (6) subtracts 1 octave
        if (direction === -1 && currentLetterIndex === 0) return -1;
        return 0;
    }


    buildStepPattern(modeName){
        const shift = this.#modeShifts[modeName.toLowerCase()];
        return [
            ...this.#ionianSteps.slice(shift),
            ...this.#ionianSteps.slice(0, shift)
        ];

        //const shift = this.#modeShifts[modeName.toLowerCase()]
        return [
            ...this.#ionianSteps.slice(shift), ...this.#ionianSteps.slice(0, shift)
        ]
    }

    chromaticDegree(pitch){
        let degree = this.#naturalDegrees[pitch.letter];
        if (pitch.accidental === '#') degree += 1;
        if (pitch.accidental === 'b') degree -= 1;
        return (degree + 12) % 12;

        return this.#chromaticMap.find(pitch => pitch.name === name).degree
    }

    pitchFromDegree(degree, accidentalPreference){
        const enharmonicPitches = this.#chromaticMap.filter(pitch => pitch.degree === degree)
        return enharmonicPitches.length > 1 && 
            accidentalPreference === 'f' ? enharmonicPitches[1].name :
            enharmonicPitches[0].name
    }

    spellPitch(targetDegree, letterIndex) {
        const letter = this.#letters[letterIndex % 7];
        const naturalDegree = this.#naturalDegrees[letter];

        let diff = (targetDegree - naturalDegree + 12) % 12;
        if (diff > 6) diff -= 12;

        if (diff === 0) return letter;
        if (diff > 0) return letter + '#'.repeat(diff);
        return letter + 'b'.repeat(Math.abs(diff));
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
