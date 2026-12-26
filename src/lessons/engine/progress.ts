import type { ExperimentContext, ExperimentDefinition, ExperimentProgress } from '../contracts'

export function initialProgress(experiment: ExperimentDefinition): ExperimentProgress {
  return {
    experimentId: experiment.id,
    version: experiment.version,
    completedStepIds: [],
    activeStepId: experiment.steps[0]?.id ?? null,
  }
}

/** Saved milestones must form an ordered prefix of this exact lesson version. */
export function isProgressValid(experiment: ExperimentDefinition, progress: ExperimentProgress) {
  const { completedStepIds, activeStepId } = progress
  return progress.experimentId === experiment.id
    && progress.version === experiment.version
    && completedStepIds.length <= experiment.steps.length
    && completedStepIds.every((id, index) => experiment.steps[index]?.id === id)
    && activeStepId === (experiment.steps[completedStepIds.length]?.id ?? null)
}

/** Later steps may require different probe positions, so only recheck the live objective. */
export function evaluateProgress(
  experiment: ExperimentDefinition,
  progress: ExperimentProgress,
  context: ExperimentContext,
) {
  if (!isProgressValid(experiment, progress)) return { status: 'incompatible' } as const
  const index = progress.completedStepIds.length
  const step = experiment.steps[index]
  if (!step) return { status: 'finished' } as const

  const { measurement, simulation } = context
  const check = measurement && measurement.solveId !== simulation.solveId
    ? { complete: false, feedback: 'Take a fresh reading for this circuit.' }
    : step.check(context)

  const next: ExperimentProgress | null = check.complete ? {
    ...progress,
    completedStepIds: [...progress.completedStepIds, step.id],
    activeStepId: experiment.steps[index + 1]?.id ?? null,
  } : null
  return { status: 'active', step, feedback: check.feedback, next } as const
}
