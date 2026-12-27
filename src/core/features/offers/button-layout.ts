export const tradeButtonDefinitions = {
  locate: { icon: '📍', label: 'offers.checkPlayer' },
  'reply-auto': { icon: '🌐', label: 'tradeButtons.autoLanguage', language: 'auto' },
  'reply-ru': { icon: '🇷🇺', label: 'offers.reply.ru', language: 'ru' },
  'reply-en': { icon: 'EN', label: 'offers.reply.en', language: 'en' },
  repeat: { icon: '🔁', label: 'offers.repeatRequest' },
  visit: { icon: '🏠', label: 'offers.visitPlayer' },
  trade: { icon: '🤝', label: 'offers.action.trade' },
  invite: { icon: '👥', label: 'offers.action.invite' },
  thanks: { icon: '💬', label: 'offers.action.thanks' },
  wait: { icon: '⏳', label: 'offers.action.wait' },
  no: { icon: '❌', label: 'offers.action.no' },
  leave: { icon: '🚪', label: 'offers.leaveParty' },
  ignore: { icon: '🚫', label: 'offers.ignorePlayer' },
  remove: { icon: '🗑️', label: 'offers.removeRequest' },
  'confirm-sale': { icon: '🧾', label: 'sales.confirm' },
  sold: { icon: '✅', label: 'offers.action.sold' },
  fixed: { icon: '🔒', label: 'offers.action.fixed' },
  kick: { icon: '🚪', label: 'offers.action.kick' },
  dismiss: { icon: '🗑️', label: 'offers.action.dismiss' },
} as const;

export type TradeButtonId = keyof typeof tradeButtonDefinitions;
export type TradeDirection = 'incoming' | 'outgoing';
export type TradeButtonLayout = { rows: TradeButtonId[][] };
export type TradeButtonLayouts = Record<TradeDirection, TradeButtonLayout>;

export const tradeButtonsByDirection: Record<TradeDirection, readonly TradeButtonId[]> = {
  incoming: [
    'reply-auto', 'reply-ru', 'reply-en', 'locate', 'confirm-sale',
    'invite', 'trade', 'wait', 'thanks', 'sold', 'no', 'fixed',
    'kick', 'dismiss', 'ignore', 'remove',
  ],
  outgoing: [
    'locate', 'reply-auto', 'reply-ru', 'reply-en', 'repeat',
    'visit', 'trade', 'invite', 'thanks', 'wait', 'no', 'leave',
    'ignore', 'remove',
  ],
};

export function defaultTradeButtons(): TradeButtonLayouts {
  return {
    incoming: {
      rows: [
        ['reply-auto', 'reply-ru', 'reply-en', 'locate', 'confirm-sale', 'invite', 'trade', 'wait'],
        ['thanks', 'sold', 'no', 'fixed', 'kick', 'dismiss', 'ignore', 'remove'],
      ],
    },
    outgoing: {
      rows: [
        ['locate', 'reply-auto', 'reply-ru', 'reply-en', 'repeat', 'visit', 'trade', 'invite'],
        ['thanks', 'wait', 'no', 'leave', 'ignore', 'remove'],
      ],
    },
  };
}

export function validTradeButtonLayout(raw: unknown, direction: TradeDirection): raw is TradeButtonLayout {
  if (!raw || typeof raw !== 'object' || !('rows' in raw) || !Array.isArray(raw.rows)) return false;
  if (raw.rows.length < 1 || raw.rows.length > 2 || !raw.rows.every(Array.isArray)) return false;
  const buttons: unknown[] = raw.rows.flat();
  const allowed: readonly unknown[] = tradeButtonsByDirection[direction];
  return buttons.length <= allowed.length
    && new Set(buttons).size === buttons.length
    && buttons.every(button => allowed.includes(button));
}

export function validTradeButtonLayouts(raw: unknown): raw is TradeButtonLayouts {
  return !!raw && typeof raw === 'object'
    && 'incoming' in raw && validTradeButtonLayout(raw.incoming, 'incoming')
    && 'outgoing' in raw && validTradeButtonLayout(raw.outgoing, 'outgoing');
}

/** Old and partially damaged profiles retain working controls for each direction. */
export function readTradeButtonLayouts(raw: unknown): TradeButtonLayouts {
  const result = defaultTradeButtons();
  if (!raw || typeof raw !== 'object') return result;
  for (const direction of ['incoming', 'outgoing'] as const) {
    const candidate = (raw as Record<string, unknown>)[direction];
    if (validTradeButtonLayout(candidate, direction)) {
      result[direction] = { rows: candidate.rows.map(row => [...row]) };
    }
  }
  return result;
}

export function tradeButtonLabel(id: TradeButtonId, direction: TradeDirection): string {
  return id === 'wait' && direction === 'outgoing' ? 'offers.sellerWait' : tradeButtonDefinitions[id].label;
}
