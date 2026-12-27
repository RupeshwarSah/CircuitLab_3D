import { Guide } from './gallery/Guide'
import { projects as galleryProjects } from './gallery/projects'
import { Gallery } from './gallery'
import { Scope } from './instruments/Scope'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { Shell } from './ui/shell'
import { Palette, Inspector, type PartKind } from './ui/parts'
import { MeterPanel } from './instruments'
import { ExperimentPicker, LessonPanel, initialProgress } from './lessons/engine'
import { experiments } from './lessons/content'
import { useProjects } from './projects'
import { createLab, findPart, pinFor } from './lab/state'
import { diagnostics } from './lab/analysis'
import { counts, inspect } from './lab/inspector'
import { Readings } from './ui/Readings'
import { Stage, Help } from './ui/Stage'
import styles from './App.module.css'

export function App() {
  const [lab] = useState(() => createLab())
  const state = useStore(lab.store)
  const [popup, setPopup] = useState<'help' | 'gallery' | 'lessons' | null>(null)
  const { analysis, progress, tool, history, selection } = state
  const { document: circuit, simulation, measurement, meter } = analysis
  const alerts = diagnostics(simulation)
  const alert = alerts[0]
  const experiment = experiments.find((e) => e.id === progress?.experimentId)
  const selected = findPart(circuit, selection)
  const onError = useCallback((text: string) => lab.notify(text, true), [lab])
  const projects = useProjects({
    document: circuit,
    progress,
    onError,
    onNotice: lab.notify,
    onInsert: lab.insertProject,
    onLoad: (file) => lab.replace(file.document, file.experiment),
  })
  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return
      const key = event.key.toLowerCase()
      if (key === 'escape') {
        lab.cancel()
        return
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable]')
      )
        return
      if (event.metaKey || event.ctrlKey) {
        if (key === 'z') {
          event.preventDefault()
          if (event.shiftKey) lab.redo()
          else lab.undo()
        } else if (key === 's') {
          event.preventDefault()
          projects.onSave()
        }
        return
      }
      if (key === 'r') lab.rotate()
      if (key === 'w') lab.pick('wire')
      if (key === 'delete' || key === 'backspace') {
        event.preventDefault()
        lab.remove()
      }
      if (key === '?') setPopup('help')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [lab, projects])

  const active: PartKind | null =
    tool === 'select' || tool === 'move' || tool === 'series' || tool === 'probe' || tool === 'bend'
      ? null
      : tool
  const part = inspect(state)
  const aPin = selected && 'kind' in selected ? pinFor(selected) : null
  const left = (
    <Palette
      onGallery={() => setPopup('gallery')}
      onDevice={lab.pickDevice}
      device={state.preset}
      active={active}
      onPick={lab.pick}
      wireColor={state.wireColor}
      onWireColor={lab.wireColor}
    />
  )
  const right = (
    <>
      <MeterPanel
        meter={meter}
        solveId={simulation.solveId}
        measurement={measurement}
        activeProbe={state.probe}
        onMode={lab.changeMode}
        onProbe={lab.startProbe}
        onSwap={lab.swap}
        onClear={lab.clearMeter}
        onSeries={() => lab.insert()}
        seriesLabel={aPin ? aPin.componentId + ' · ' + aPin.pin : undefined}
      />
      {projects.guideId && !part && <Guide key={state.generation} id={projects.guideId} lab={lab} />}
      {experiment && progress && (
        <LessonPanel
          key={state.generation}
          experiment={experiment}
          context={analysis}
          progress={progress}
          onProgress={lab.setProgress}
          onExit={projects.exitExperiment}
          onReset={() => lab.replace(experiment.starter, initialProgress(experiment))}
        />
      )}
      {(!experiment || part) && (
        <Inspector
          onParams={lab.params}
          selection={part}
          counts={counts(state)}
          onValue={lab.value}
          onRotate={lab.rotate}
          onMove={lab.move}
          onToggle={() => lab.toggle()}
          onWireColor={lab.wireColor}
          onDelete={lab.remove}
        />
      )}
      {!experiment && !part && (
        <Readings
          analysis={analysis}
          onChoose={(id) => {
            lab.pick('select')
            lab.choose(id)
          }}
        />
      )}
      {selected && !('kind' in selected) && (
        <div className={styles.routing}>
          <button onClick={lab.bend}>Set bend</button>
          <button onClick={lab.straighten} disabled={!selected.bends.length}>
            Straighten
          </button>
        </div>
      )}
    </>
  )
  const status: ReactNode = alert
    ? alerts.map((d) => d.message).join(' · ')
    : circuit.components.length + ' components  ·  ' + circuit.wires.length + ' wires'
  return (
    <Shell
      projectName={projects.projectName}
      saveStatus={projects.saveStatus}
      simulationStatus={alert?.severity ?? 'ready'}
      status={status}
      left={left}
      right={right}
      canUndo={history.canUndo}
      canRedo={history.canRedo}
      revealRight={state.revealRight}
      onUndo={lab.undo}
      onRedo={lab.redo}
      onProject={projects.onProject}
      onExperiments={() => setPopup('lessons')}
      onSave={projects.onSave}
      onScope={lab.openScope}
      onHelp={() => setPopup('help')}
    >
      <Stage lab={lab} state={state} />
      <Scope key={state.generation + '-' + (state.scopeSetup?.id ?? 0)} lab={lab} state={state} />
      {projects.dialogs}
      {popup === 'gallery' && (
        <Gallery
          onClose={() => setPopup(null)}
          onOpen={(file) => {
            setPopup(null)
            projects.openGallery(file)
          }}
        />
      )}
      {popup === 'help' && <Help onClose={() => setPopup(null)} />}
      {popup === 'lessons' && (
        <ExperimentPicker
          onGallery={() => setPopup('gallery')}
          count={galleryProjects.length}
          onClose={() => setPopup(null)}
          onStart={(e) => {
            setPopup(null)
            projects.startExperiment(e)
          }}
        />
      )}
    </Shell>
  )
}
