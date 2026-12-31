/** Players at once. Measured with tools/bots: more of them cost processor time and data, not memory. */
export const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 100;
/** ms. When the average step takes longer, nobody new comes in, so that the game stays good for those who play. */
export const TOO_BUSY = 30;
