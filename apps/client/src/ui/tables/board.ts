export interface Board {
  /** Builds the board in `root`. `send` is called with a move. */
  mount(root: HTMLElement, h: { send(move: unknown): void; beep(up: boolean): void }): void;
  /** After every change. seat null: watching. names[i] belongs to seat i. left: seconds of this turn. */
  draw(view: unknown, seat: number | null, names: string[], turns: number[], left: number): void;
  /** Rules in short sentences, for the "How to play" button. */
  rules: string[];
  title: string; icon: string;
}
