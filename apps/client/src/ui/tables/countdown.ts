/** Counts the seconds between two draws. Stops by itself when the board leaves the page. */
export function countdown(on: HTMLElement, show: (left: number) => void) {
  let end = 0, timer = 0;
  const tick = () => {
    const left = Math.max(0, (end - performance.now()) / 1000);
    show(left);
    if (!left || !on.isConnected) { clearInterval(timer); timer = 0; }
  };
  return (left: number) => {
    end = performance.now() + left * 1000;
    if (!timer) timer = window.setInterval(tick, 250);
    tick();
  };
}
