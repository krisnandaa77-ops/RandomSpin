// A round is everything that comes out of one spin: a single prize, or (drawMode 'session') all
// prizes of a session together. Each winner gets a slot; `record` is null until it is drawn.

export const quotaOf = (prize) => Math.max(1, Math.floor(Number(prize.quota)) || 1);

export const buildRounds = (prizes, winners, drawMode) => {
  const records = new Map();
  for (const winner of winners) {
    if (!records.has(winner.prizeId)) records.set(winner.prizeId, []);
    records.get(winner.prizeId).push(winner);
  }

  const groups = new Map();
  for (const prize of prizes) {
    const id = drawMode === 'session' ? `sesi:${prize.session}` : `hadiah:${prize.id}`;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(prize);
  }

  return [...groups].map(([id, members]) => {
    const slots = members.flatMap((prize) => {
      const drawn = records.get(prize.id) || [];
      const size = Math.max(quotaOf(prize), drawn.length);
      return Array.from({ length: size }, (_, i) => ({ prize, record: drawn[i] || null }));
    });
    const drawn = slots.filter((slot) => slot.record).length;
    return {
      id,
      session: members[0].session,
      prizes: members,
      title: members.map((p) => p.name).join(', '),
      slots,
      drawn,
      done: drawn === slots.length,
    };
  });
};

// `count` different entries in random order (partial Fisher-Yates, every entry equally likely).
export const pickRandom = (pool, count) => {
  const items = [...pool];
  const size = Math.min(count, items.length);
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(Math.random() * (items.length - i));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, size);
};
