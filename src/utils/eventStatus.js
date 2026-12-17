import { buildRounds } from './rounds';

// What an event still needs before (or during) the draw.
export const getEventStatus = ({ participants, prizes, winners, settings }) => {
  const rounds = buildRounds(prizes, winners, settings.drawMode);
  const slots = rounds.reduce((sum, r) => sum + r.slots.length, 0);
  const drawn = rounds.reduce((sum, r) => sum + r.drawn, 0);
  const present = participants.filter((p) => p.isPresent);

  let needed; // people who still have to be drawn
  let available; // people who can still be drawn
  if (settings.allowDuplicate) {
    needed = Math.max(0, ...rounds.map((r) => r.slots.length - r.drawn));
    available = present.length;
  } else {
    const won = new Set(winners.map((w) => w.participantId));
    needed = slots - drawn;
    available = present.filter((p) => !won.has(p.id)).length;
  }

  return {
    rounds,
    slots,
    drawn,
    present: present.length,
    needed,
    available,
    hasPeople: participants.length > 0,
    hasPrizes: prizes.length > 0,
    enoughPeople: available >= needed,
    finished: slots > 0 && drawn === slots,
  };
};
