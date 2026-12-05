export type AutomatonMode = 'DFA' | 'NFA';

export interface AutomatonState {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface TransitionMap {
  /** Key format: `${fromStateId}::${symbol}` -> array of target state IDs */
  [key: string]: string[];
}

export interface Automaton {
  mode: AutomatonMode;
  states: AutomatonState[];
  alphabet: string[];
  transitions: TransitionMap;
  startState: string;
  acceptStates: string[];
}

export type SimulationStatus = 'idle' | 'running' | 'accepted' | 'rejected';

export interface SimulationState {
  input: string;
  index: number;
  activeStates: string[];
  status: SimulationStatus;
  history: {
    symbol: string;
    from: string[];
    to: string[];
  }[];
}
