# CircuitLab 3D

## Project

An interactive browser-based 3D electronics laboratory using React, TypeScript, Three.js and basic DC circuit simulation.

## Development Rules

- Keep electrical simulation independent of UI and rendering.
- Use strict TypeScript.
- Keep the code modular and maintainable.
- Verify electrical calculations using analytical examples.
- Run tests and production builds before declaring features complete.

## Multi-Agent Workflow

- The main agent is responsible for planning, delegation and integration.
- Use native subagents for parallel research, implementation, testing and reviews.
- Use custom specialists whenever their expertise is relevant.
- Target a team of 20 subagents across the development process.
- Maximize parallel execution where tasks are independent.
- Assign explicit file ownership to implementation agents.
- Avoid multiple agents editing the same files concurrently.
- Track assignments, actual agent IDs and verification results in docs/PROGRESS.md.

## Restrictions

- Do not modify files outside this project.
- Do not install system packages without approval.
- Do not push to GitHub without approval.
- Keep documentation simple and accurate.
- Do not claim that untested features work.
